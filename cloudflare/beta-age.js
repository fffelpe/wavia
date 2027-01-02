import {music,returnPage} from './beta-music.js';
import {radar} from './beta-radar.js';
// No documents, birth date, webhook payload or client-provided decision.
import { sha256, turso } from './beta-signup.js';

const host = 'https://teste.joinwavia.social';
const base = 'https://age.yoti.com';
const idPattern = /^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/i;
const secretPattern = /^[a-f0-9]{64}$/;
const cookie = '__Host-wavia-beta';
const headers = { 'cache-control':'private, no-store', 'referrer-policy':'no-referrer',
  'x-content-type-options':'nosniff', 'content-security-policy':"default-src 'none'; frame-ancestors 'none'" };
const reply = (status, code=200, fields={}, extra={}) =>
  Response.json({ status, ...fields }, { status:code, headers:{ ...headers, ...extra } });
const setCookie = (value, ttl) => ({ 'set-cookie':cookie+'='+value+'; HttpOnly; Secure; SameSite=Strict; Path=/; Max-Age='+ttl });
const deny = () => reply('blocked',403);
const unavailable = () => reply('unavailable',503);

async function query(env, sql, ...values) {
  const args = values.map(value=>({ type:'text', value }));
  const data = await turso(env,[{ type:'execute',stmt:{ sql,args } }]);
  const result = data.results[0]?.response?.result;
  if (!Array.isArray(result?.rows) || result.rows.length>1) throw Error('Invalid database response');
  return result.rows[0]?.map(cell=>cell.value??null);
}
async function yoti(env,path,body) {
  const res=await fetch(base+'/api/v1/sessions'+path,{
    method:body?'POST':'GET', redirect:'error', signal:AbortSignal.timeout(8000),
    headers:{ Authorization:'Bearer '+env.YOTI_API_KEY,'Yoti-SDK-Id':env.YOTI_SDK_ID,'Content-Type':'application/json' },
    body:body?JSON.stringify(body):undefined
  });
  if(!res.ok)throw Error('Unavailable');
  return res.json();
}

const approved = "age_status='verified' AND provider='yoti' AND unixepoch(age_expiry)>unixepoch() AND EXISTS (SELECT 1 FROM age_checks c WHERE c.member_id=beta_eligible.member_id AND unixepoch(c.verified_at)<=unixepoch() AND unixepoch(c.expires_at)<=unixepoch(c.verified_at)+604800 AND length(trim(c.provider_reference))>0)";
// Recheck current membership on every protected server request. Never trust UI state.
export async function verifiedMember(env,hash) {
  const row=await query(env,'SELECT member_id FROM beta_eligible WHERE session_hash=? AND '+approved,hash);
  return row?.[0] || null;
}

async function start(env,hash) {
  const attempt=crypto.randomUUID();
  // Reserve before calling the paid provider. Concurrency and provider failures cannot
  // trigger a second session during the 15 minute hold.
  const reserved=await query(env,`UPDATE beta_access SET attempt=?,pending_until=unixepoch()+900,yoti_id=NULL
    WHERE session_hash=? AND (pending_until IS NULL OR pending_until<=unixepoch())
    AND member_id IN (SELECT member_id FROM beta_eligible WHERE age_status IS NULL OR age_status='pending')
    RETURNING member_id`,attempt,hash);
  if(!reserved)return reply('wait',409);
  const callback=host+'/beta/age/return';
  const s=await yoti(env,'',{type:'OVER',ttl:900,reference_id:attempt,
    doc_scan:{allowed:true,threshold:18,authenticity:'AUTO',level:'PASSIVE'},
    callback:{auto:true,url:callback},cancel_url:callback,
    retry_enabled:false,resume_enabled:false,synchronous_checks:true});
  if(!idPattern.test(s?.id)||s.status!=='PENDING'||!(Date.parse(s.expires_at)>Date.now())||
    (s.sdk_id!==undefined&&s.sdk_id!==env.YOTI_SDK_ID)||(s.reference_id!==undefined&&s.reference_id!==attempt))return unavailable();
  const bound=await query(env,`UPDATE beta_access SET yoti_id=?, pending_until=min(pending_until,unixepoch(?))
    WHERE session_hash=? AND attempt=? AND pending_until>unixepoch() AND member_id IN
    (SELECT member_id FROM beta_eligible WHERE age_status IS NULL OR age_status='pending') RETURNING member_id`,
    s.id,s.expires_at,hash,attempt);
  if(!bound)return deny();
  return reply('pending',200,{url:base+'/?'+new URLSearchParams({sessionId:s.id,sdkId:env.YOTI_SDK_ID})});
}

async function check(env,hash) {
  if(await verifiedMember(env,hash))return reply('verified');
  const row=await query(env,`SELECT attempt,yoti_id,pending_until>unixepoch() FROM beta_eligible
    WHERE session_hash=? AND (age_status IS NULL OR age_status='pending')`,hash);
  if(!row)return deny();
  const [attempt,id,open]=row;
  if(String(open)!=='1')return reply('required');
  if(!idPattern.test(id)||!idPattern.test(attempt))return reply('wait',409);
  const result=await yoti(env,'/'+id+'/result');
  if(result?.sdk_id!==env.YOTI_SDK_ID||result.id!==id||result.reference_id!==attempt||result.type!=='OVER')return unavailable();
  if(['PENDING','IN_PROGRESS'].includes(result.status))return reply('pending');
  const ok=result.status==='COMPLETE' && result.method==='DOC_SCAN' && result.age===18 &&
    result.doc_scan?.allowed===true && result.doc_scan.threshold===18 &&
    result.doc_scan.level==='PASSIVE' && result.doc_scan.authenticity==='AUTO' &&
    Date.parse(result.expires_at)>Date.now();
  if(!ok && result.status!=='FAIL')return reply('wait',409);
  // Atomic conditional write: ignore expired/replaced sessions and manual revocation.
  const saved=await query(env,`INSERT INTO age_checks(member_id,status,provider,provider_reference,verified_at,expires_at)
    SELECT member_id,?,'yoti',?,CASE WHEN ?='verified' THEN CURRENT_TIMESTAMP END,datetime(expires_at,'unixepoch')
    FROM beta_eligible WHERE session_hash=? AND attempt=? AND yoti_id=? AND pending_until>unixepoch()
    ON CONFLICT(member_id) DO UPDATE SET status=excluded.status, provider=excluded.provider,
    provider_reference=excluded.provider_reference,verified_at=excluded.verified_at,expires_at=excluded.expires_at
    WHERE age_checks.status='pending' RETURNING member_id`,
    ok?'verified':'rejected',attempt,ok?'verified':'rejected',hash,attempt,id);
  if(!saved)return deny();
  await query(env,'UPDATE beta_access SET attempt=NULL,yoti_id=NULL,pending_until=NULL WHERE session_hash=? AND attempt=? RETURNING member_id',hash,attempt);
  return ok && await verifiedMember(env,hash)?reply('verified'):deny();
}

// Only the authenticated member can submit a single editable evaluation.
async function handlePayload(request,env,hash,action) {
  if(request.headers.get('content-type')?.split(';')[0].trim().toLowerCase()!=='application/json')
    return reply('invalid_request',415);
  const limit=action==='music'?9216:action==='radar'?256:4096;
  if(!request.body||Number(request.headers.get('content-length')||0)>limit)
    return reply('invalid_request',400);
  let payload;
  try {
    const reader=request.body.getReader(), bytes=new Uint8Array(limit);
    let size=0;
    try {
      for(;;){
        const {done,value}=await reader.read();
        if(done)break;
        if(size+value.byteLength>bytes.length){
          void reader.cancel().catch(()=>{});
          return reply('invalid_request',413);
        }
        bytes.set(value,size);size+=value.byteLength;
      }
    } finally {reader.releaseLock();}
    payload=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(bytes.subarray(0,size)));
  }catch{return reply('invalid_request',400);}
  if(action==='music')return music(payload,env,hash,{query,verifiedMember,reply,approved});
  if(action==='radar')return radar(payload,env,hash,{query,verifiedMember,reply,approved});
  if(!payload||Array.isArray(payload)||typeof payload!=='object'||
    Object.keys(payload).some(k=>!['rating','comment'].includes(k))||
    !Number.isInteger(payload.rating)||payload.rating<1||payload.rating>5||
    (payload.comment!==undefined&&(typeof payload.comment!=='string'||payload.comment.length>1000)))
    return reply('invalid_request',400);
  // Authorization and write are a single statement, including expiry and revocation.
  // No client member ID is accepted and no report or profile is returned.
  const saved=await query(env,`INSERT INTO beta_feedback(member_id,rating,comment)
    SELECT member_id,CAST(? AS INTEGER),? FROM beta_eligible WHERE session_hash=? AND `+approved+`
    ON CONFLICT(member_id) DO UPDATE SET rating=excluded.rating,comment=excluded.comment,
    updated_at=CURRENT_TIMESTAMP RETURNING member_id`,
    String(payload.rating),(payload.comment||'').trim(),hash);
  return saved?reply('saved'):deny();
}

function sessionToken(request){
  return (request.headers.get('cookie')||'').split(/;\s*/).find(s=>s.startsWith(cookie+'='))?.slice(cookie.length+1);
}

export async function handleAge(request,env) {
  const url=new URL(request.url), action=url.pathname.slice('/beta/age/'.length);
  if(env.WAVIA_ENV!=='beta'||(action!=='logout'&&env.WAVIA_BETA_AGE_ENABLED!=='true')||url.origin!==host||env.WAVIA_BETA_ORIGIN!==host)
    return reply('not_found',404);
  // The redirect is untrusted. It never writes a verdict or echoes a session ID.
  if(action==='return' && request.method==='GET')
    return new Response(null,{status:303,headers:{...headers,location:host+'/'}});
  if(action==='music-return'&&request.method==='GET'&&env.WAVIA_WEB_MUSIC_ENABLED==='true')return returnPage();
  if(!['claim','start','status','logout','feedback','music','radar'].includes(action))return reply('not_found',404);
  if(request.method!=='POST'||request.headers.get('origin')!==host||url.search||(!['feedback','music','radar'].includes(action)&&request.body!==null))return deny();
  // Logout must remain possible during provider maintenance and beta shutdown.
  if(action==='logout'){
    const clear=setCookie('',0);
    const token=sessionToken(request);
    if(secretPattern.test(token)){
      try {
        if(!env.TURSO_AUTH_TOKEN||!env.TURSO_DATABASE_URL)throw Error('Database unavailable');
        await query(env,'UPDATE beta_access SET session_hash=NULL,yoti_id=NULL,attempt=NULL WHERE session_hash=? RETURNING member_id',await sha256(token));
      }catch{
        return reply('logout_unconfirmed',503,{},clear);
      }
    }
    return reply('invite',200,{},clear);
  }
  if(!env.YOTI_API_KEY||!idPattern.test(env.YOTI_SDK_ID)||!env.TURSO_AUTH_TOKEN||!env.TURSO_DATABASE_URL)return unavailable();
  try {
    if(action==='claim'){
      const code=request.headers.get('authorization')?.match(/^Bearer ([0-9a-f]{64})$/)?.[1];
      if(!code)return deny();
      const token=Array.from(crypto.getRandomValues(new Uint8Array(32)),v=>v.toString(16).padStart(2,'0')).join('');
      const seat=await query(env,`UPDATE beta_access SET invite_hash=NULL,session_hash=? WHERE invite_hash=?
        AND member_id IN (SELECT member_id FROM beta_eligible WHERE age_status IS NULL OR age_status='pending')
        RETURNING member_id`,await sha256(token),await sha256(code));
      return seat?reply('required',200,{},setCookie(token,604800)):deny();
    }
    const token=sessionToken(request);
    if(!secretPattern.test(token))return reply('invite',401);
    const hash=await sha256(token);
    if(['feedback','music','radar'].includes(action))return await handlePayload(request,env,hash,action);
    return await (action==='start'?start(env,hash):check(env,hash));
  } catch { return unavailable(); }
}
