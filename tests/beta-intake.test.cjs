const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const { DatabaseSync } = require('node:sqlite');

const origin = 'https://teste.joinwavia.social';
const cfg = {
  WAVIA_ENV: 'beta', WAVIA_BETA_SIGNUP_ENABLED: 'true',
  WAVIA_BETA_ORIGIN: origin, TURSO_DATABASE_URL: 'libsql://fixture.turso.io',
  TURSO_AUTH_TOKEN: 'fixture', WAVIA_EMAIL_PEPPER: 'fixture',
  WAVIA_EMAIL_AES_KEY: Buffer.alloc(32, 1).toString('base64'), TURNSTILE_SECRET_KEY: 'fixture'
};
const data = { email: 'Tester@example.invalid', turnstileToken: 'fixture-token', privacyConsent: true };
function makeRequest({base = origin, path = '/beta/apply', method = 'POST', input = data, headers = {}} = {}) {
  return new Request(base + path, { method, headers: { origin, 'content-type':'application/json', ...headers }, body: method === 'POST' ? JSON.stringify(input) : undefined });
}
function dbFixture() {
  const db = new DatabaseSync(':memory:');
  for (const path of ['schema.sql','002_beta_signup.sql','003_beta_signup_atomic.sql']) {
    db.exec(fs.readFileSync('turso/' + path,'utf8'));
  }
  return db;
}
async function setup(t) {
  const { default: worker } = await import('../cloudflare/worker.js');
  const db = dbFixture();
  t.after(() => db.close());
  let siteverify = { success: true, hostname: 'teste.joinwavia.social', action: 'beta_signup' };
  let dbReply = null;
  let calls = [];
  t.mock.method(globalThis,'fetch',async (url, options) => {
    const host = new URL(url).hostname;
    calls.push(host);
    assert.equal(options.redirect,'error');
    if (host === 'challenges.cloudflare.com') {
      if (siteverify === null) throw new Error('offline');
      return Response.json(siteverify);
    }
    assert.equal(host,'fixture.turso.io');
    if (dbReply !== null) return Response.json(dbReply);
    return Response.json({results: JSON.parse(options.body).requests.map(r => {
      if (r.type === 'close') return {type:'ok'};
      try {
        db.prepare(r.stmt.sql).run(...r.stmt.args.map(x=>x.value));
        return {type:'ok'};
      } catch { return {type:'error'}; }
    })});
  });
  return { send: (opts, env) => worker.fetch(makeRequest(opts), { ...cfg, ...env }),
    db, calls, setVerify: v => siteverify = v, setDb: v => dbReply = v };
}
test('signup is closed by default and does not expose social routes',async t => {
  const x = await setup(t);
  assert.equal((await x.send({}, { WAVIA_BETA_SIGNUP_ENABLED: undefined })).status, 404);
  assert.equal((await x.send({}, { WAVIA_ENV: 'production' })).status, 404);
  assert.equal((await x.send({path:'/beta/members',method:'GET'})).status, 404);
  assert.equal((await x.send({path:'/health',method:'GET'})).status, 200);
  assert.deepEqual(x.calls, []);
});
test('signup availability reads no personal data and defaults to closed',async t => {
  const x=await setup(t);
  for (const [env,open] of [[{},true],[{WAVIA_BETA_SIGNUP_ENABLED:'false'},false],[{WAVIA_ENV:'production'},false],[{WAVIA_EMAIL_AES_KEY:''},false]]) {
    const res=await x.send({method:'GET'},env);
    assert.equal(res.status,200);
    assert.deepEqual(await res.json(),{open});
    assert.match(res.headers.get('cache-control'),/no-store/);
  }
  assert.equal((await x.send({path:'/beta/apply?extra=1'})).status,403);
  assert.deepEqual(x.calls,[]);
});
test('origin, method, consent and request-size gates reject before provider calls',async t => {
  const x = await setup(t);
  for (const [options,status] of [
    [{base:'https://joinwavia.social'},403],
    [{headers:{origin:'https://joinwavia.social'}},403],
    [{method:'PUT'},405],
    [{input:{...data,privacyConsent:false}},400],
    [{headers:{'content-type':'application/jsonp'}},415],
    [{input:{...data,extra:'é'.repeat(2500)}},413]
  ]) assert.equal((await x.send(options)).status,status);
  assert.deepEqual(x.calls, []);
});
test('rejects failed and mismatched Turnstile decisions without writing',async t => {
  const x = await setup(t);
  for (const verify of [
    {success:false},
    {success:true,hostname:'joinwavia.social',action:'beta_signup'},
    {success:true,hostname:'teste.joinwavia.social',action:'other'}
  ]) {
    x.setVerify(verify); assert.equal((await x.send()).status,403);
  }
  x.setVerify(null); assert.equal((await x.send()).status,503);
  assert.deepEqual(x.calls, Array(4).fill('challenges.cloudflare.com'));
});
test('stores one pending application and encrypted contact without leaking duplicates',async t => {
  const x = await setup(t);
  const first = await x.send();
  const second = await x.send({input:{...data,email:' tester@EXAMPLE.invalid '}});
  assert.equal(first.status,202); assert.equal(second.status,202);
  assert.deepEqual(await first.json(),await second.json());
  const rows=x.db.prepare('SELECT * FROM beta_applicants JOIN beta_applicant_contacts ON applicant_id = id').all();
  assert.equal(rows.length,1); assert.equal(rows[0].status,'pending');
  assert.doesNotMatch(JSON.stringify(rows),/tester@example\.invalid/i);
  assert.equal(x.db.prepare('SELECT COUNT(*) n FROM beta_members').get().n,0);
});
test('rolls back applicant if contact write fails and rejects malformed DB replies',async t => {
  const x = await setup(t);
  x.db.exec("CREATE TRIGGER fail_contact BEFORE INSERT ON beta_applicant_contacts BEGIN SELECT RAISE(ABORT,'fixture'); END;");
  assert.equal((await x.send()).status,503);
  assert.equal(x.db.prepare('SELECT COUNT(*) n FROM beta_applicants').get().n,0);
  x.setDb({}); assert.equal((await x.send()).status,503);
});
test('queue cap leaves no applicant or orphaned contact',async t => {
  const x = await setup(t);
  const insert=x.db.prepare('INSERT INTO beta_application_intake VALUES (?,?,?,?)');
  for (let i=0;i<200;i++) insert.run('id-'+i,'hash-'+i,'synthetic','synthetic');
  assert.equal((await x.send()).status,202);
  assert.equal(x.db.prepare('SELECT COUNT(*) n FROM beta_applicants').get().n,200);
  assert.equal(x.db.prepare('SELECT COUNT(*) n FROM beta_applicant_contacts').get().n,200);
});

test('page hides contact fields until the API opens and accepts only a verified 202',async t=>{
 const {default:page}=await import('../beta-site/worker.js');
 const {runInNewContext}=require('node:vm');
 const res=await page.fetch(new Request(origin+'/'));
 const html=await res.text();
 assert.match(res.headers.get('content-security-policy'),/frame-ancestors 'none'/);
 assert.ok(html.includes('<form id="signup" hidden'));
 const js=html.match(/<script nonce="[^"]+">([\s\S]+?)<\/script>/)[1];
 const x=await setup(t);
 for(const open of [false,true]){
  const elements={};
  const element=id=>elements[id]??={hidden:id==='signup',validity:{valid:true},addEventListener(k,fn){this[k]=fn},reset(){this.done=true}};
  const document={getElementById:element,createElement:()=>({}),head:{appendChild:s=>s.onload()}};
  const turnstile={render(id,config){assert.equal(config.action,'beta_signup');config.callback('test-response');return 0},reset(){}};
  const fetch=async(path,opts)=>{
   assert.equal(path,'/beta/apply');
   assert.equal(opts.credentials,'omit');
   return x.send({method:opts.method||'GET',input:opts.body?JSON.parse(opts.body):undefined},{WAVIA_BETA_SIGNUP_ENABLED:String(open)});
  };
  await runInNewContext(js,{document,turnstile,AbortSignal,fetch});
  assert.equal(elements.signup.hidden,!open);
  assert.equal(x.calls.length,0);
  if(!open)continue;
  assert.equal(elements.send.disabled,true);
  elements.email.value='fixture@example.invalid';elements.consent.checked=true;
  await elements.signup.submit({preventDefault(){}});
  assert.equal(elements.title.textContent,'Pedido recebido');
  assert.equal(elements.signup.hidden,true);
  assert.equal(elements.signup.done,true);
  assert.equal(x.db.prepare('SELECT COUNT(*) n FROM beta_applicant_contacts').get().n,1);
 }
});

test('landing only answers the beta origin, with an empty HEAD body',async ()=>{
 const {default:page}=await import('../beta-site/worker.js');
 for(const url of ['https://preview.example.invalid/','https://joinwavia.social/',origin+'/beta/apply']){
  assert.equal((await page.fetch(new Request(url))).status,404);
 }
 assert.equal((await page.fetch(new Request(origin+'/',{method:'POST'}))).status,405);
 const head=await page.fetch(new Request(origin+'/index.html',{method:'HEAD'}));
 assert.equal(head.status,200);
 assert.equal(await head.text(),'');
 assert.match(head.headers.get('cache-control'),/no-store/);
});

test('landing keeps signup disabled and explains asynchronous verification setup failure',async ()=>{
 const {default:page}=await import('../beta-site/worker.js');
 const {runInNewContext}=require('node:vm');
 const html=await (await page.fetch(new Request(origin+'/'))).text();
 const js=html.match(/<script nonce="[^"]+">([\s\S]+?)<\/script>/)[1];
 for(const turnstile of [undefined,{render(){throw Error('provider unavailable')}}]){
  const elements={};
  let script;
  const element=id=>elements[id]??={hidden:id==='signup',validity:{valid:true},addEventListener(k,fn){this[k]=fn}};
  const document={getElementById:element,createElement:()=>({}),head:{appendChild:s=>{script=s}}};
  await runInNewContext(js,{document,turnstile,AbortSignal,fetch:async()=>Response.json({open:true})});
  assert.ok(script);
  assert.doesNotThrow(()=>script.onload());
  assert.equal(elements.send.disabled,true);
  assert.match(elements.status.textContent,/A verificação falhou/);
 }
});
