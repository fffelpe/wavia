const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const {stripTypeScriptTypes}=require('node:module');
const source=stripTypeScriptTypes(fs.readFileSync('supabase/functions/musicbrainz/index.ts','utf8')).replace(/^import .*\n/m,'');
const id='00000000-0000-0000-0000-000000001001';
function fixture(){
 let handler,age='pending',remote=0,wrong=false,slot=true;
 const writes=[],cache=new Map();
 let key;
 const db={from:()=>({select:()=>({eq:(_,value)=>{key=value;return {gt:()=>({maybeSingle:async()=>({data:cache.has(key)?{response:cache.get(key)}:null})})}}})}),
 rpc:async(name,args)=>{
  if(name==='mb_claim')return {data:slot};
  writes.push({name,args});cache.set(args.k,name==='mb_store_details'?[args.item]:args.items);return {};
 }};
 const createClient=(_url,key)=>key==='service'?db:{rpc:async()=>({data:{age_status:age}})};
 const fetch=async target=>{
  remote++;
  const u=new URL(target);
  assert.equal(u.origin,'https://musicbrainz.org');
  if(u.pathname.endsWith('/'+id)){
   const kind=u.pathname.includes('/artist/')?'artist':'release';
   assert.equal(u.searchParams.get('inc'),kind==='artist'?'genres':'recordings+artist-credits+release-groups');
   return Response.json({id:wrong?'wrong':id,name:'Fixture',title:'Fixture'});
  }
  assert.equal(u.pathname,'/ws/2/recording');assert.match(u.searchParams.get('query'),/artist:/);
  return Response.json({recordings:[{id,title:'Fixture'}]});
 };
 vm.runInNewContext(source,{Deno:{env:{get:key=>key==='SUPABASE_SERVICE_ROLE_KEY'?'service':'public'},serve:fn=>{handler=fn}},createClient,URL,URLSearchParams,Response,AbortSignal,fetch,console,setTimeout});
 return {writes,remote:()=>remote,age:v=>{age=v},wrong:v=>{wrong=v},slot:v=>{slot=v},run:(body,auth='Bearer fixture')=>handler(new Request('https://fixture.example',{method:'POST',headers:auth?{Authorization:auth}:{},body:JSON.stringify(body)}))};
}
test('catalog calls require a verified session and reject mixed or invalid lookup arguments',async()=>{
 const f=fixture();
 assert.equal((await f.run({kind:'artist',id},'')).status,401);
 assert.equal((await f.run({kind:'artist',id})).status,403);
 f.age('verified');
 for(const input of [{kind:'artist',id:'wrong'},{kind:'recording',id},{kind:'release',id,q:'other'}])
  assert.equal((await f.run(input)).status,400);
 assert.equal(f.remote(),0);
});
test('canonical lookups save explicit details, share the cache, and reject wrong provider ids',async()=>{
 const f=fixture();f.age('verified');
 assert.equal((await f.run({kind:'artist',id})).status,200);
 assert.equal(f.writes[0].name,'mb_store_details');
 assert.equal((await (await f.run({kind:'artist',id})).json()).cache,'hit');
 assert.equal(f.remote(),1);
 f.wrong(true);assert.equal((await f.run({kind:'release',id})).status,502);
 assert.equal(f.writes.length,1);
 f.wrong(false);assert.equal((await f.run({kind:'release',id})).status,200);
 assert.equal(f.writes[1].args.kind,'release');
});
test('existing targeted recording searches remain compatible',async()=>{
 const f=fixture();f.age('verified');
 const r=await f.run({kind:'recording',q:'Song',artist:'Artist'});
 assert.equal(r.status,200);assert.equal(f.writes[0].name,'mb_store');
});
