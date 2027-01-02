const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const { DatabaseSync }=require('node:sqlite');
const origin='https://teste.joinwavia.social';
const env={WAVIA_ENV:'beta',WAVIA_BETA_ORIGIN:origin,WAVIA_BETA_AGE_ENABLED:'true',TURSO_DATABASE_URL:'libsql://fixture.turso.io',TURSO_AUTH_TOKEN:'fixture',YOTI_SDK_ID:crypto.randomUUID(),YOTI_API_KEY:'fixture'};
async function fixture(t){
 const {default:worker}=await import('../cloudflare/worker.js');
 const {sha256}=await import('../cloudflare/beta-signup.js');
 const db=new DatabaseSync(':memory:');
 t.after(()=>db.close());
 for(const file of ['schema','004_beta_age','005_beta_feedback','006_beta_radar'])db.exec(fs.readFileSync('turso/'+file+'.sql','utf8'));
 db.exec("INSERT INTO beta_applicants(id,email_hash,status) VALUES('a','hash','approved'); INSERT INTO beta_members(id,applicant_id) VALUES('m','a')");
 const code='a'.repeat(64);
 db.prepare("INSERT INTO beta_access(member_id,seat,invite_hash,expires_at) VALUES('m',1,?,unixepoch()+3600)").run(await sha256(code));
 let cookie='',session,created=0,providerCalls=0,radarCalls=0,beforeSql=()=>{},onRadar=()=>{};
 const result={status:'COMPLETE',method:'DOC_SCAN',age:18,sdk_id:env.YOTI_SDK_ID,type:'OVER',doc_scan:{allowed:true,threshold:18,level:'PASSIVE',authenticity:'AUTO'}};
 t.mock.method(globalThis,'fetch',async(url,opts)=>{
  const u=new URL(url);
  assert.equal(opts.redirect,'error');
  if(u.hostname==='fixture.turso.io'){
   const stmt=JSON.parse(opts.body).requests[0].stmt;
   beforeSql(stmt.sql);
   const rows=db.prepare(stmt.sql).all(...stmt.args.map(a=>a.value)).map(r=>Object.values(r).map(value=>({value})));
   return Response.json({results:[{type:'ok',response:{result:{rows}}},{type:'ok'}]});
  }
  if(u.hostname==='app.ticketmaster.com'){
   radarCalls++;assert.equal(u.searchParams.get('city'),'São Paulo');
   assert.match(u.searchParams.get('apikey'),/^server-only-key(?:-race)?$/);
   assert.equal(opts.headers?.Authorization,undefined);
   assert.equal(u.searchParams.has('geoPoint'),false);
   onRadar();
   return Response.json({_embedded:{events:[{id:'show-1',name:'Verified catalog fixture',url:'https://www.ticketmaster.com.br/event/show',dates:{start:{localDate:'2099-06-01',localTime:'20:00:00'}},_embedded:{venues:[{name:'Arena',city:{name:'São Paulo'},location:{latitude:'-23.56',longitude:'-46.63'}}]}}]}});
  }
  if(u.hostname==='accounts.spotify.com'){providerCalls++;return opts.body.get('code')==='accepted'?Response.json({access_token:'fake'}):new Response(null,{status:401});}
  if(u.hostname==='api.spotify.com')return Response.json({items:[{track:{id:'song',type:'track',artists:[{name:'Artist'}],name:'Sample'}}]});
  assert.equal(u.hostname,'age.yoti.com');
  assert.equal(opts.headers['Yoti-SDK-Id'],env.YOTI_SDK_ID);
  if(opts.method==='POST'){
   created++;
   const body=JSON.parse(opts.body);
   assert.equal(body.type,'OVER');assert.equal(body.doc_scan.threshold,18);
   assert.equal(body.callback.url,origin+'/beta/age/return');
   session={id:crypto.randomUUID(),reference_id:body.reference_id,expires_at:new Date(Date.now()+890000).toISOString()};
   return Response.json({...session,status:'PENDING'});
  }
  assert.equal(u.pathname,'/api/v1/sessions/'+session.id+'/result');
  return Response.json({...session,...result});
 });
 async function run(action,overrides={},options={}){
  const headers={origin,cookie,...(['feedback','music','radar'].includes(action)?{'content-type':'application/json'}:{}),...(action==='claim'?{authorization:'Bearer '+code}:{})};
  const res=await worker.fetch(new Request(origin+'/beta/age/'+action,{method:'POST',headers,...options}),{...env,...overrides});
  const set=res.headers.get('set-cookie');
  if(set){assert.match(set,/HttpOnly; Secure; SameSite=Strict/);cookie=set.split(';')[0]}
  assert.match(res.headers.get('cache-control'),/no-store/);
  return res;
 }
 const status=async(...args)=>(await (await run(...args)).json()).status;
 return {run,status,result,db,created:()=>created,providerCalls:()=>providerCalls,radarCalls:()=>radarCalls,onRadar:fn=>{onRadar=fn},beforeSql:fn=>{beforeSql=fn}};
}
test('age verification requires explicit beta configuration, same origin and a single-use invite',async t=>{
 const {run,status,db}=await fixture(t);
 assert.equal((await run('claim',{WAVIA_BETA_AGE_ENABLED:'false'})).status,404);
 assert.equal((await run('claim',{WAVIA_ENV:'production'})).status,404);
 assert.equal((await run('claim',{}, {headers:{origin:'https://example.com'}})).status,403);
 assert.equal((await run('claim',{}, {body:'{"verified":true}'})).status,403);
 assert.equal(await status('status'),'invite');
 assert.equal(await status('claim'),'required');
 assert.equal(await status('claim'),'blocked');
 assert.throws(()=>db.exec('UPDATE beta_access SET seat=13'));
 assert.equal(await status('status'),'required');
});
test('approved participant completes a server-bound check once, with revocation enforced',async t=>{
 const {run,status,db,created}=await fixture(t);
 await status('claim');
 const responses=await Promise.all([run('start'),run('start')]);
 assert.equal(created(),1);assert.deepEqual(responses.map(x=>x.status).sort(),[200,409]);
 const link=(await responses.find(x=>x.ok).json()).url;
 assert.equal(new URL(link).origin,'https://age.yoti.com');
 const callback=await run('return?sessionId=untrusted',{}, {method:'GET'});
 assert.equal(callback.status,303);assert.equal(callback.headers.get('location'),origin+'/');
 assert.equal(db.prepare('SELECT count(*) n FROM age_checks').get().n,0);
 assert.equal(await status('status'),'verified');
 assert.equal(await status('status'),'verified');
 assert.equal(db.prepare('SELECT yoti_id FROM beta_access').get().yoti_id,null);
 db.exec("UPDATE age_checks SET status='revoked'");
 assert.equal(await status('status'),'blocked');
 assert.equal(await status('start'),'wait');
});
test('no user-controlled success, unsupported method or result for another session can grant access',async t=>{
 const {status,result,db}=await fixture(t);
 await status('claim');await status('start');
 const baseline={...result};
 for(const change of [{status:'PENDING'},{status:'NEW'},{id:crypto.randomUUID()},{reference_id:'other'},{method:'AGE_ESTIMATION'},{type:'AGE'},{age:16},{sdk_id:'other'},{expires_at:'2020-01-01'},{doc_scan:{threshold:17}}]){
  Object.assign(result,change);
  assert.notEqual(await status('status'),'verified');
  for(const key in change)delete result[key];
  Object.assign(result,baseline);
 }
 result.status='FAIL';
 assert.equal(await status('status'),'blocked');
 assert.equal(db.prepare('SELECT status FROM age_checks').get().status,'rejected');
 result.status='COMPLETE';assert.equal(await status('status'),'blocked');
});
test('revoked, expired or disabled seats and logout stop access',async t=>{
 const {status,db}=await fixture(t);
 await status('claim');await status('start');
 db.exec("UPDATE beta_applicants SET status='revoked'");
 assert.equal(await status('status'),'blocked');
 db.exec("UPDATE beta_applicants SET status='approved';UPDATE beta_members SET disabled_at=CURRENT_TIMESTAMP");
 assert.equal(await status('status'),'blocked');
 db.exec("UPDATE beta_members SET disabled_at=NULL;UPDATE beta_access SET expires_at=unixepoch()-1");
 assert.equal(await status('status'),'blocked');
 assert.equal(await status('logout'),'invite');
 assert.equal(db.prepare('SELECT session_hash FROM beta_access').get().session_hash,null);
});

test('logout revokes the session even with age verification disabled or unconfigured',async t=>{
 const {run,status,db}=await fixture(t);
 await status('claim');await status('start');
 assert.equal(await status('status'),'verified');
 const res=await run('logout',{WAVIA_BETA_AGE_ENABLED:'false',YOTI_API_KEY:'',YOTI_SDK_ID:''});
 assert.equal(res.status,200);
 assert.match(res.headers.get('set-cookie'),/Max-Age=0/);
 assert.equal(db.prepare('SELECT session_hash FROM beta_access').get().session_hash,null);
 assert.equal(await status('status'),'invite');
});

test('logout clears the browser cookie and reports an unconfirmed database revocation',async t=>{
 const {run,status,db}=await fixture(t);
 await status('claim');
 const denied=await run('logout',{}, {headers:{origin:'https://other.example'}});
 assert.equal(denied.status,403);
 assert.equal(denied.headers.get('set-cookie'),null);
 const res=await run('logout',{TURSO_AUTH_TOKEN:''});
 assert.equal(res.status,503);
 assert.equal((await res.json()).status,'logout_unconfirmed');
 assert.match(res.headers.get('set-cookie'),/Max-Age=0/);
 assert.ok(db.prepare('SELECT session_hash FROM beta_access').get().session_hash);
 assert.equal(await status('status'),'invite');
});

test('feedback requires an active verified member and persists one editable evaluation',async t=>{
 const {run,status,db}=await fixture(t);
 const submit=(payload,options={})=>run('feedback',{}, {body:JSON.stringify(payload),...options});
 assert.equal((await submit({rating:5})).status,401);
 await status('claim');
 assert.equal((await submit({rating:5})).status,403);
 await status('start');
 assert.equal(await status('status'),'verified');
 assert.equal((await submit({rating:0})).status,400);
 assert.equal((await submit({rating:4.5})).status,400);
 assert.equal((await submit({rating:5,member_id:'other'})).status,400);
 assert.equal((await submit({rating:5,comment:'a'.repeat(1001)})).status,400);
 assert.equal((await submit({rating:5,comment:'😀'.repeat(1100)})).status,413);
 assert.equal((await submit({rating:5},{headers:{origin:'https://other.example','content-type':'application/json'}})).status,403);
 assert.equal((await submit({rating:5,comment:'  Ótimo teste  '})).status,200);
 assert.deepEqual({...db.prepare('SELECT member_id,rating,comment FROM beta_feedback').get()},
   {member_id:'m',rating:5,comment:'Ótimo teste'});
 assert.equal((await submit({rating:3})).status,200);
 assert.deepEqual({...db.prepare('SELECT member_id,rating,comment FROM beta_feedback').get()},
   {member_id:'m',rating:3,comment:''});
 db.exec("UPDATE age_checks SET status='revoked'");
 assert.equal((await submit({rating:1})).status,403);
 assert.equal(db.prepare('SELECT rating FROM beta_feedback').get().rating,3);
});

test('invalid verification times or references block status and feedback',async t=>{
 const {status,db}=await fixture(t);
 await status('claim');await status('start');
 assert.equal(await status('status'),'verified');
 for(const change of ["verified_at=datetime('now','+10 minutes')","expires_at=datetime('now','+8 days')","provider_reference=' '"]){
  db.exec('SAVEPOINT invalid; UPDATE age_checks SET '+change);
  assert.equal(await status('status'),'blocked');
  assert.equal(await status('feedback',{}, {body:'{"rating":4}'}),'blocked');
  db.exec('ROLLBACK TO invalid; RELEASE invalid');
 }
 assert.equal(await status('status'),'verified');
});
test('web music requires an approved active invitation, 18+ and explicit provider setup',async t=>{
 const {run,status,db}=await fixture(t);
 await status('claim');
 const send=(input,env={})=>run('music',env,{body:JSON.stringify(input)});
 assert.equal((await send({op:'list'})).status,403);
 await status('start');assert.equal(await status('status'),'verified');
 assert.deepEqual((await (await send({op:'list'})).json()).services,[]);
 const cfg={WAVIA_WEB_MUSIC_ENABLED:'true',SPOTIFY_CLIENT_ID:'fixture',SPOTIFY_CLIENT_SECRET:'private'};
 const start=await (await send({op:'start',provider:'spotify'},cfg)).json();
 assert.equal(new URL(start.target).hostname,'accounts.spotify.com');
 assert.equal(new URL(start.target).searchParams.get('redirect_uri'),origin+'/beta/age/music-return');
 assert.ok(!start.target.includes('private'));
 const input={op:'collect',provider:'spotify',state:start.state,code:'test-code'};
 assert.equal((await send({...input,state:'a'.repeat(64)},cfg)).status,403);
 assert.equal((await send(input,cfg)).status,503);
 assert.equal((await send(input,cfg)).status,403);
 const fresh=await (await send({op:'start',provider:'spotify'},cfg)).json();
 const success=await send({...input,state:fresh.state,code:'accepted'},cfg);
 const data=await success.json();
 assert.equal(data.tracks[0].title,'Sample');
 assert.equal(JSON.stringify(data).includes('fake'),false);
 db.exec("UPDATE age_checks SET status='revoked'");
 assert.equal((await send({op:'list'},cfg)).status,403);
});

test('web music fails closed when age or session is revoked during a database mutation',async t=>{
 const {run,status,db,beforeSql,providerCalls}=await fixture(t);
 await status('claim');await status('start');assert.equal(await status('status'),'verified');
 const cfg={WAVIA_WEB_MUSIC_ENABLED:'true',SPOTIFY_CLIENT_ID:'fixture',SPOTIFY_CLIENT_SECRET:'private'};
 const send=input=>run('music',cfg,{body:JSON.stringify(input)});
 beforeSql(sql=>{
  if(sql.startsWith('INSERT INTO beta_music_requests'))db.exec("UPDATE age_checks SET status='revoked'");
 });
 assert.equal((await send({op:'start',provider:'spotify'})).status,403);
 assert.equal(db.prepare('SELECT count(*) n FROM beta_music_requests').get().n,0);
 beforeSql(()=>{});
 db.exec("UPDATE age_checks SET status='verified'");
 const start=await (await send({op:'start',provider:'spotify'})).json();
 assert.equal(start.status,'authorize');
 beforeSql(sql=>{
  if(sql.startsWith('DELETE FROM beta_music_requests'))db.exec("UPDATE beta_access SET session_hash=NULL");
 });
 const collect=await send({op:'collect',provider:'spotify',state:start.state,code:'accepted'});
 assert.equal(collect.status,403);
 assert.equal(providerCalls(),0);
 assert.equal(db.prepare('SELECT count(*) n FROM beta_music_requests').get().n,1);
});

test('internal diagnostic rejects a bare token and never contacts Turso without Bearer authorization',async t=>{
 const {default:worker}=await import('../cloudflare/worker.js');
 const token='fixture-health-token';
 const check=value=>worker.fetch(new Request('https://api.example.test/internal/db-check',
  {headers:{authorization:value}}),{WAVIA_HEALTHCHECK_TOKEN:token});
 t.mock.method(globalThis,'fetch',()=>assert.fail('Unauthorized request must not contact Turso'));
 assert.equal((await check(token)).status,401);
 assert.equal((await check('Bearer wrong')).status,401);
 assert.equal((await check('Bearer '+token)).status,503);
});

test('live beta radar requires 18+ session, opt-in feature and fixed city; rate limit is atomic',async t=>{
 const {run,status,db,radarCalls}=await fixture(t);
 const cfg={WAVIA_BETA_RADAR_ENABLED:'true',TICKETMASTER_API_KEY:'server-only-key'};
 const body={body:JSON.stringify({city:'São Paulo'})};
 assert.equal((await run('radar',cfg,body)).status,401);
 await status('claim');
 assert.equal((await run('radar',cfg,body)).status,403);
 await status('start');assert.equal(await status('status'),'verified');
 assert.equal((await run('radar',{},body)).status,503);
 assert.equal((await run('radar',cfg,{body:JSON.stringify({city:'São Paulo',gps:[1,2]})})).status,400);
 assert.equal((await run('radar',cfg,{body:JSON.stringify({city:'Invalid'})})).status,400);
 assert.equal((await run('radar',cfg,{...body,headers:{origin:'https://untrusted.invalid'}})).status,403);
 const responses=await Promise.all([run('radar',cfg,body),run('radar',cfg,body)]);
 assert.deepEqual(responses.map(r=>r.status).sort(),[200,429]);
 const data=await responses.find(r=>r.ok).json();
 assert.equal(data.events[0].provider,'Ticketmaster');
 assert.deepEqual(data.events[0].venuePosition,{lat:-23.56,lon:-46.63});
 assert.equal(radarCalls(),1);
 assert.equal(db.prepare('SELECT count(*) AS n FROM beta_radar_quota').get().n,1);
 assert.ok(!JSON.stringify(data).includes('server-only-key'));
 assert.deepEqual(db.prepare('PRAGMA table_info(beta_radar_quota)').all().map(r=>r.name),['member_id','next_allowed_at']);
 db.exec("UPDATE age_checks SET status='revoked'");
 assert.equal((await run('radar',cfg,body)).status,403);
});
test('live beta radar discards a result when age is revoked during a supplier response',async t=>{
 const {run,status,db,onRadar}=await fixture(t);
 await status('claim');await status('start');await status('status');
 onRadar(()=>db.exec("UPDATE age_checks SET status='revoked'"));
 // Force a distinct cache key for the second fixture, without a credential reaching the browser.
 const res=await run('radar',{WAVIA_BETA_RADAR_ENABLED:'true',TICKETMASTER_API_KEY:'server-only-key-race'}, {body:JSON.stringify({city:'São Paulo'})});
 assert.equal(res.status,403);
 assert.equal((await res.json()).events,undefined);
});
