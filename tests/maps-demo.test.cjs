const test = require('node:test');
const assert = require('node:assert/strict');
const vm = require('node:vm');
const {bundle} = require('../scripts/build-maps-demo.cjs');
const stage = 'https://fuqdyywigufdvxoxaead.supabase.co';
const web = 'https://teste.joinwavia.social';
function fixture(){
 const env = {SUPABASE_URL:stage,SUPABASE_ANON_KEY:'public',WAVIA_MAPS_DEMO_KEY:'demo-fixture'};
 const access = {age_status:'verified',radar_enabled:true,plan:'free'};
 let handle;
 const calls = [];
 const fetch = async (url,opts)=>{
  calls.push({url,opts});
  if(url===stage+'/rest/v1/rpc/wavia_access_status')return Response.json(access);
  if(url!=='https://places.googleapis.com/v1/places:searchText')throw Error('unexpected request');
  return Response.json({places:[{id:'test',displayName:{text:'Teatro'},formattedAddress:'SP',
   location:{latitude:-23.55,longitude:-46.63},addressComponents:[
    {types:['country'],shortText:'BR'},{types:['locality'],longText:'São Paulo'}]}]});
 };
 vm.runInNewContext(bundle(),{Deno:{env:{get:k=>env[k]},serve:h=>{handle=h}},fetch,URL,Response,AbortSignal});
 const base = {origin:web,authorization:'Bearer user','x-radar-category':'shows'};
 const city = {'x-radar-city':encodeURIComponent('São Paulo')};
 const run = (extra=city,method='POST')=>handle(new Request(stage+'/functions/v1/radar-demo',{method,headers:{...base,...extra}}));
 return {env,access,run,calls,city};
}
test('Google demo has an isolated host, origin, category and no fallback to paid keys',async()=>{
 const {env,run,city,calls}=fixture();
 assert.equal((await run({},'OPTIONS')).status,204);
 assert.equal((await run({...city,origin:'https://example.com'})).status,403);
 assert.equal((await run({...city,'x-radar-category':'arbitrary'})).status,400);
 assert.equal((await run({...city,'x-radar-area':'-23.55,-46.63,5'})).status,400);
 assert.equal((await run({'x-radar-area':'-23.5515,-46.63,5'})).status,400);
 assert.equal((await run({...city,authorization:''})).status,401);
 assert.equal(calls.length,0);
 delete env.WAVIA_MAPS_DEMO_KEY;env.GOOGLE_PLACES_SERVER_KEY='other-fixture';
 assert.equal((await run()).status,503);
 env.SUPABASE_URL='https://other.supabase.co';
 assert.equal((await run()).status,404);
 assert.equal(calls.length,1);
});
test('no provider call without consent, age and appropriate plan',async()=>{
 const {run,calls,access}=fixture();
 access.radar_enabled=false;assert.equal((await run()).status,403);
 access.age_status='pending';assert.equal((await run()).status,403);
 access.age_status='verified';access.radar_enabled=true;
 assert.equal((await run({'x-radar-area':'-23.55,-46.63,25'})).status,403);
 assert.equal(calls.length,3);
 assert.ok(calls.every(c=>c.url.startsWith(stage+'/rest/')));
});
test('authorized queries use only the demo credential and keep account data private',async()=>{
 for(const location of [undefined,{'x-radar-area':'-23.55,-46.63,5'}]){
  const {run,calls}=fixture();
  const res=await run(location);
  assert.equal(res.status,200);
  assert.match(res.headers.get('cache-control'),/no-store/);
  const result=await res.json();
  assert.equal(result.places[0].name,'Teatro');
  assert.ok(!JSON.stringify(result).includes('demo-fixture'));
  const {opts}=calls[1];
  assert.equal(opts.headers['X-Goog-Api-Key'],'demo-fixture');
  assert.equal(opts.redirect,'error');
  assert.ok(!JSON.stringify(opts).includes('Bearer user'));
  assert.equal(Boolean(JSON.parse(opts.body).locationRestriction),!!location);
  assert.equal((await run(location)).status,429);
  assert.equal(calls.length,3);
 }
});