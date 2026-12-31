import {createHash,randomBytes} from 'node:crypto';
import {lastfmLibrary} from '../gateway/lastfm.cjs';
import {readLibrary} from '../gateway/providers.cjs';

const callback='https://teste.joinwavia.social/beta/age/music-return';
const specs={
 spotify:['https://accounts.spotify.com/authorize','https://accounts.spotify.com/api/token','user-library-read'],
 youtube:['https://accounts.google.com/o/oauth2/v2/auth','https://oauth2.googleapis.com/token','https://www.googleapis.com/auth/youtube.readonly'],
 lastfm:['https://www.last.fm/api/auth/'],apple:[]
};
const random=()=>randomBytes(32).toString('hex');
const enabled=(env,p)=>Object.hasOwn(specs,p)&&env.WAVIA_WEB_MUSIC_ENABLED==='true'&&
 !!(p==='apple'?env.APPLE_DEVELOPER_TOKEN:env[p.toUpperCase()+'_CLIENT_ID']&&env[p.toUpperCase()+'_CLIENT_SECRET']);
export function returnPage(){
 const nonce=random();
 return new Response(`<!doctype html><html lang="pt-BR"><meta charset="utf-8"><title>WAVIA</title>
 <p id="info">Volte à janela do WAVIA.</p><script nonce="${nonce}">
 const q=new URLSearchParams(location.search);
 history.replaceState(null,'',location.pathname);
 const state=q.get('state');
 if(/^[a-f0-9]{64}$/.test(state||'')){
  const ch=new BroadcastChannel('wavia-'+state);
  ch.postMessage({state,code:q.get('code')||q.get('token')});ch.close();window.close();
 }
 </script></html>`,{headers:{'content-type':'text/html; charset=utf-8','cache-control':'no-store','referrer-policy':'no-referrer','content-security-policy':"default-src 'none'; frame-ancestors 'none'; base-uri 'none'; script-src 'nonce-"+nonce+"'" }});
}

export async function music(input,env,hash,{query,verifiedMember,reply,approved}){
 const member=await verifiedMember(env,hash);
 if(!member)return reply('blocked',403);
 if(input?.op==='list')return reply('services',200,{services:Object.keys(specs).filter(p=>enabled(env,p))});
 const p=input?.provider;
 if(typeof p!=='string'||!enabled(env,p))return reply('unavailable',503);
 const client=env[p.toUpperCase()+'_CLIENT_ID'],secret=env[p.toUpperCase()+'_CLIENT_SECRET'];
 const [authorize,endpoint,scope]=specs[p];
 if(input.op==='start'){
  const state=random(),verifier=random();
  // One active request per member. No streaming tokens or listening history in Turso.
  await query(env,`CREATE TABLE IF NOT EXISTS beta_music_requests (
    member_id TEXT PRIMARY KEY REFERENCES beta_members(id) ON DELETE CASCADE,
    session_hash TEXT NOT NULL, provider TEXT NOT NULL, state TEXT UNIQUE NOT NULL,
    verifier TEXT NOT NULL, deadline INTEGER NOT NULL)`);
  // Recheck ownership and age in the same statement that creates/replaces the request.
  const saved=await query(env,`INSERT INTO beta_music_requests(member_id,session_hash,provider,state,verifier,deadline)
   SELECT member_id,?,?,?,?,unixepoch()+300 FROM beta_eligible
   WHERE member_id=? AND session_hash=? AND `+approved+`
   ON CONFLICT(member_id) DO UPDATE SET session_hash=excluded.session_hash,provider=excluded.provider,
   state=excluded.state,verifier=excluded.verifier,deadline=excluded.deadline RETURNING member_id`,
   hash,p,state,verifier,member,hash);
  if(!saved||await verifiedMember(env,hash)!==member)return reply('blocked',403);
  if(p==='apple')return reply('authorize',200,{state,developerToken:env.APPLE_DEVELOPER_TOKEN});
  const params=p==='lastfm'?{api_key:client,cb:callback+'?state='+state}:
   {client_id:client,redirect_uri:callback,response_type:'code',state,scope,code_challenge_method:'S256',
    code_challenge:createHash('sha256').update(verifier).digest('base64url')};
  return reply('authorize',200,{state,target:authorize+'?'+new URLSearchParams(params)});
 }
 if(input.op!=='collect'||typeof input.state!=='string'||!/^[a-f0-9]{64}$/.test(input.state)||
   typeof input.code!=='string'||!input.code||input.code.length>8000)return reply('invalid_request',400);
 const row=await query(env,`DELETE FROM beta_music_requests WHERE member_id=? AND session_hash=? AND
  provider=? AND state=? AND deadline>unixepoch() AND EXISTS (
   SELECT 1 FROM beta_eligible WHERE member_id=beta_music_requests.member_id
   AND session_hash=beta_music_requests.session_hash AND `+approved+`)
  RETURNING verifier`,member,hash,p,input.state);
 if(!row?.[0])return reply('expired',403);
 if(await verifiedMember(env,hash)!==member)return reply('blocked',403);
 let result;
 if(p==='lastfm')result=await lastfmLibrary({client,secret,code:input.code});
 else{
  let token=input.code;
  if(p!=='apple'){
   const res=await fetch(endpoint,{method:'POST',redirect:'error',signal:AbortSignal.timeout(8000),
    body:new URLSearchParams({client_id:client,client_secret:secret,code:input.code,
     code_verifier:row[0],grant_type:'authorization_code',redirect_uri:callback})});
   if(!res.ok)return reply('unavailable',503);
   token=(await res.json()).access_token;
  }
  result=await readLibrary(p,token,env.APPLE_DEVELOPER_TOKEN);
 }
 if(await verifiedMember(env,hash)!==member)return reply('blocked',403);
 return reply('library',200,result);
}
