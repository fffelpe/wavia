// Single-process HTTPS gateway behind a trusted reverse proxy. Never log URLs or bodies.
const http = require('node:http');
const { randomBytes, createHash } = require('node:crypto');
const { readLibrary } = require('./providers.cjs');
const {discover,validCity}=require('./concerts.cjs');
const {discoverPlaces}=require('./places.cjs');
const {venueCategory}=require('../src/streaming/places');
const {parseArea}=require('../src/streaming/area.js');
const {validAccess,isVerified,radiusAllowed}=require('../src/streaming/access.js');
const env = process.env;
const origin = env.STREAM_ORIGIN;
const callback = origin + '/callback';
const {lastfmLibrary}=require('./lastfm.cjs');
const providers = {
 lastfm:['https://www.last.fm/api/auth/'],
 youtube:['https://accounts.google.com/o/oauth2/v2/auth','https://oauth2.googleapis.com/token','https://www.googleapis.com/auth/youtube.readonly'],
 spotify:['https://accounts.spotify.com/authorize','https://accounts.spotify.com/api/token','user-library-read'],
 deezer:['https://connect.deezer.com/oauth/auth.php','https://connect.deezer.com/oauth/access_token.php','basic_access'],
 apple:[]
};
const random = () => randomBytes(32).toString('base64url');
const sessions = new Map();
const radarRequests=new Map();
setInterval(()=>{radarRequests.clear()},60000).unref();
setInterval(()=>{for (const [id,s] of sessions) if (s.expires<Date.now()) sessions.delete(id)},15000).unref();
async function member(req) {
 const bearer = req.headers.authorization;
 if (!bearer?.startsWith('Bearer ')) return;
 const response = await fetch(env.SUPABASE_URL+'/auth/v1/user',{
  headers:{apikey:env.SUPABASE_PUBLISHABLE_KEY,Authorization:bearer},redirect:'error',signal:AbortSignal.timeout(6000)
 });
 if(response.ok) return (await response.json()).id;
}
async function accountAccess(req){
 const r=await fetch(env.SUPABASE_URL+'/rest/v1/rpc/wavia_access_status',{
  method:'POST',headers:{apikey:env.SUPABASE_PUBLISHABLE_KEY,Authorization:req.headers.authorization,'Content-Type':'application/json'},
  body:'{}',redirect:'error',signal:AbortSignal.timeout(6000)
 });
 if(!r.ok)throw Error('access status unavailable');
 const data=await r.json();
 if(!validAccess(data))throw Error('invalid access status');
 return data;
}
async function exchange(s,code) {
 const form = new URLSearchParams({code,redirect_uri:callback,grant_type:'authorization_code',
  client_id:s.client,client_secret:s.secret,code_verifier:s.verifier});
 let endpoint = providers[s.provider][1];
 let options = {method:'POST',body:form};
 if (s.provider==='deezer') {
  endpoint += '?' + new URLSearchParams({app_id:s.client,secret:s.secret,code,output:'json'});
  options = {};
 }
 const r=await fetch(endpoint,{...options,redirect:'error',signal:AbortSignal.timeout(9000)});
 if (!r.ok) throw Error('exchange');
 return (await r.json()).access_token;
}
function trustedSite(site){
 try{return (site===env.WAVIA_WEB_ORIGIN||site===origin)&&site.startsWith('https://')&&new URL(site).origin===site}
 catch{return false}
}
async function handle(req,res) {
 res.setHeader('Cache-Control','no-store');
 res.setHeader('Referrer-Policy','no-referrer');
 res.setHeader('Content-Type','application/json');
 const reply=(status,data={})=>{res.statusCode=status;res.end(JSON.stringify(data))};
 const url=new URL(req.url,origin);
 const get=k=>url.searchParams.get(k);
 // Web clients must be explicitly allowed. Native apps still require a verified bearer.
 if(['/events','/venues','/start','/collect'].includes(url.pathname)){
  res.setHeader('Vary','Origin');
  const site=req.headers.origin;
  if(site!==undefined){
   if(!trustedSite(site))return reply(403);
   res.setHeader('Access-Control-Allow-Origin',site);
  }
  if(req.method==='OPTIONS'){
   if(!site||req.headers['access-control-request-method']!=='POST')return reply(403);
   res.setHeader('Access-Control-Allow-Methods','POST');
   res.setHeader('Access-Control-Allow-Headers','Authorization, Content-Type, X-Radar-Area, X-Radar-City, X-Ticket');
   res.statusCode=204;return res.end();
  }
 }
 if((url.pathname==='/events'||url.pathname==='/venues')&&req.method==='POST'){
  const user=await member(req);
  if(!user)return reply(401);
  const access=await accountAccess(req);
  if(!isVerified(access)||!access.radar_enabled)return reply(403,{code:'radar_access_required'});
  const count=radarRequests.get(user)||0;
  if(count>=12)return reply(429);
  radarRequests.set(user,count+1);
  const header=req.headers['x-radar-area'];
  const origin=parseArea(header);
  if(origin&&!radiusAllowed(access,origin.km))return reply(403,{code:'premium_required'});
  const encodedCity=req.headers['x-radar-city'];
  // Support older clients but never combine multiple search areas.
  if(url.searchParams.getAll('city').length>1||(encodedCity!==undefined&&get('city')!==null))return reply(400);
  let city=get('city');
  if(encodedCity!==undefined){
   try{city=decodeURIComponent(encodedCity)}catch{return reply(400)}
  }
  if(header!==undefined?(!origin||city!==null):!validCity(city))return reply(400);
  async function stillAllowed(){
   if(await member(req)!==user)return false;
   const current=await accountAccess(req);
   return isVerified(current)&&current.radar_enabled&&(!origin||radiusAllowed(current,origin.km));
  }
  if(url.pathname==='/venues'){
   const category=get('category');
   if(!venueCategory(category))return reply(400);
   if(env.WAVIA_GOOGLE_PLACES_ENABLED!=='1'||!env.GOOGLE_PLACES_SERVER_KEY)return reply(503,{code:'places_disabled'});
   try{const data=await discoverPlaces({city,origin,category},env.GOOGLE_PLACES_SERVER_KEY);
    return await stillAllowed()?reply(200,data):reply(403,{code:'radar_access_required'})}
   catch{return reply(502,{code:'places_unavailable'})}
  }
  const data=await discover(city,origin,env);
  return await stillAllowed()?reply(200,data):reply(403,{code:'radar_access_required'});
 }
 if (url.pathname==='/start' && req.method==='POST') {
  const provider=get('provider');
  if (!Object.hasOwn(providers,provider)) return reply(400);
  const client=env[provider.toUpperCase()+'_CLIENT_ID'];
  const secret=env[provider.toUpperCase()+'_CLIENT_SECRET'];
  if (provider==='apple'?!env.APPLE_DEVELOPER_TOKEN:(!client||!secret)) return reply(503);
  const user=await member(req);
  if (!user) return reply(401);
  if(!isVerified(await accountAccess(req)))return reply(403,{code:'age_verification_required'});
  if(sessions.size>=500 || [...sessions.values()].filter(x=>x.user===user).length>=4) return reply(429);
  const state=random(), ticket=random(), verifier=random();
  sessions.set(state,{provider,user,client,secret,ticket,verifier,expires:Date.now()+300000});
  const [authorize,,scope]=providers[provider];
  let target=origin+'/apple?state='+state;
  if(provider==='lastfm') target=authorize+'?'+new URLSearchParams({api_key:client,cb:callback+'?state='+state});
  else if(provider==='deezer') target=authorize+'?'+new URLSearchParams({app_id:client,redirect_uri:callback,state,perms:scope});
  else if(provider!=='apple') target=authorize+'?'+new URLSearchParams({client_id:client,redirect_uri:callback,state,scope,response_type:'code',
   code_challenge_method:'S256',code_challenge:createHash('sha256').update(verifier).digest('base64url')});
  return reply(200,{target,state,ticket});
 }
 const state=get('state'),s=sessions.get(state);
 const current=()=>s && sessions.get(state)===s && s.expires>Date.now();
 if (!current()) return reply(410);
 if (url.pathname==='/apple' && s.provider==='apple' && req.method==='GET') {
  res.setHeader('Content-Type','text/html; charset=utf-8');
  const token=env.APPLE_DEVELOPER_TOKEN;
  if(!/^[\w.-]+$/.test(token)) return reply(503);
  return res.end(`<!doctype html><html lang="pt-BR"><meta name="viewport" content="width=device-width"><title>WAVIA</title>
  <h1>WAVIA</h1><button id="connect" disabled>Conectar Apple Music</button>
  <script>document.addEventListener('musickitloaded',async()=>{
  const music=await MusicKit.configure({developerToken:'${token}',app:{name:'WAVIA',build:'1'}});
  const b=document.querySelector('button');b.disabled=false;b.onclick=async()=>{
   try{const key=await music.authorize();
   const r=await fetch('/callback?state=${state}',{method:'POST',body:key});
   if(!r.ok)throw Error();location.href='wavia://stream-done?state=${state}';
   }catch{b.textContent='Tentar novamente'}
  }});</script><script src="https://js-cdn.music.apple.com/musickit/v3/musickit.js"></script></html>`);
 }
 if(url.pathname==='/callback' && !s.used) {
  if(s.provider==='apple'){
   if(req.method!=='POST'||req.headers.origin!==origin)return reply(403);
   let token='';
   for await(const chunk of req){token+=chunk;if(token.length>8192)return reply(413)}
   if(!current())return reply(410);
   if(!token||s.used)return reply(400);
   s.used=true;s.token=token;
   return reply(200);
  }
  if(req.method!=='GET')return reply(405);
  s.used=true;s.code=get(s.provider==='lastfm'?'token':'code');
  res.writeHead(302,{Location:'wavia://stream-done?state='+state});return res.end();
 }
 if(url.pathname==='/collect' && req.method==='POST'){
  if(!s.used||req.headers['x-ticket']!==s.ticket||await member(req)!==s.user)return reply(403);
  if(!current())return reply(410);
  if(!isVerified(await accountAccess(req)))return reply(403,{code:'age_verification_required'});
  // Consume once after the last asynchronous check, even for concurrent requests.
  if(!current())return reply(410);
  sessions.delete(state);
  if(!s.token&&!s.code)return reply(403);
  const library=s.provider==='lastfm'?await lastfmLibrary(s):
   await readLibrary(s.provider,s.token||await exchange(s,s.code),env.APPLE_DEVELOPER_TOKEN);
  // Provider requests may take seconds; never return private library data after revocation.
  if(await member(req)!==s.user||!isVerified(await accountAccess(req)))return reply(403,{code:'age_verification_required'});
  return reply(200,library);
 }
 return reply(404);
}
if(require.main===module){
 if(!env.SUPABASE_URL || (!env.SUPABASE_URL.startsWith('https://') || new URL(env.SUPABASE_URL).origin!==env.SUPABASE_URL))throw Error('Use an HTTPS Supabase origin without path or credentials');
 if(env.STAGE==='staging'&&(!env.SUPABASE_URL||new URL(env.SUPABASE_URL).hostname==='kbysbzsikykaqcbzocsy.supabase.co'))throw Error('Use a separate Supabase project for staging');
 if(!origin || new URL(origin).origin!==origin || !origin.startsWith('https://') || !env.SUPABASE_PUBLISHABLE_KEY) throw Error('Configure HTTPS origin and Supabase key');
 http.createServer((req,res)=>handle(req,res).catch(()=>{res.statusCode=502;res.end('{}')})).listen(Number(env.PORT||8787),'127.0.0.1');
}
module.exports={handle};
