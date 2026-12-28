// WAVIA beta signup. Collects applications, never approves access.
// Requires a configured Cloudflare Turnstile widget and backend secrets.
const enc = new TextEncoder();
const response = (body, status = 200) => new Response(JSON.stringify(body), {
  status, headers: { 'content-type': 'application/json', 'cache-control': 'no-store', 'x-content-type-options': 'nosniff' }
});
const b64 = bytes => btoa(String.fromCharCode(...bytes));
export async function sha256(input) {
  return Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', enc.encode(input))))
    .map(v => v.toString(16).padStart(2, '0')).join('');
}
async function encryptEmail(email, base64key) {
  const raw = Uint8Array.from(atob(base64key), c => c.charCodeAt(0));
  if (raw.length !== 32) throw Error('Invalid encryption key');
  const key = await crypto.subtle.importKey('raw', raw, 'AES-GCM', false, ['encrypt']);
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const ciphertext = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, enc.encode(email));
  return { email_ciphertext: b64(new Uint8Array(ciphertext)), email_iv: b64(iv) };
}
export async function turso(env, requests) {
  const url = new URL(env.TURSO_DATABASE_URL.replace(/^libsql:/, 'https:'));
  if (url.protocol !== 'https:' || !url.hostname.endsWith('.turso.io') || url.username || url.password || url.port || url.pathname !== '/' || url.search || url.hash) throw Error('Invalid Turso URL');
  url.pathname = '/v2/pipeline';
  const r = await fetch(url, {
    method: 'POST', headers: { authorization: `Bearer ${env.TURSO_AUTH_TOKEN}`, 'content-type': 'application/json' },
    body: JSON.stringify({ requests: [...requests, { type: 'close' }] }),
    signal: AbortSignal.timeout(7000), redirect: 'error'
  });
  if (!r.ok) throw Error('Turso unavailable');
  const data = await r.json();
  if (data.results?.length !== requests.length + 1 || data.results.some(x => x.type !== 'ok')) throw Error('Turso query failed');
  return data;
}
export async function handleBetaApplication(request, env) {
  const url = new URL(request.url);
  if (url.origin !== 'https://teste.joinwavia.social' || env.WAVIA_BETA_ORIGIN !== url.origin || url.search) {
    return response({ error: 'forbidden' }, 403);
  }
  const required = ['TURSO_DATABASE_URL', 'TURSO_AUTH_TOKEN', 'WAVIA_EMAIL_PEPPER', 'WAVIA_EMAIL_AES_KEY', 'TURNSTILE_SECRET_KEY'];
  const enabled = env.WAVIA_ENV === 'beta' && env.WAVIA_BETA_SIGNUP_ENABLED === 'true';
  const configured = required.every(k => !!env[k]);
  if (request.method === 'GET') return response({ open: enabled && configured });
  if (!enabled) return response({ error: 'not_found' }, 404);
  if (request.method !== 'POST') return response({ error: 'method_not_allowed' }, 405);
  if (!configured) return response({ error: 'unavailable' }, 503);
  if (request.headers.get('origin') !== url.origin) return response({ error: 'forbidden' }, 403);
  if (request.headers.get('content-type')?.split(';')[0].trim().toLowerCase() !== 'application/json') return response({ error: 'invalid_request' }, 415);
  if (Number(request.headers.get('content-length') || 0) > 4096) return response({ error: 'invalid_request' }, 413);
  let payload;
  try {
    if (!request.body) return response({ error: 'invalid_request' }, 400);
    const reader = request.body.getReader();
    const bytes = new Uint8Array(4096);
    let size = 0;
    try {
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        if (size + value.byteLength > bytes.length) {
          void reader.cancel().catch(() => {});
          return response({ error: 'invalid_request' }, 413);
        }
        bytes.set(value, size);
        size += value.byteLength;
      }
    } finally { reader.releaseLock(); }
    payload = JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(bytes.subarray(0, size)));
  } catch { return response({ error: 'invalid_request' }, 400); }
  const email = typeof payload?.email === 'string' ? payload.email.trim().toLowerCase() : '';
  const token = typeof payload?.turnstileToken === 'string' ? payload.turnstileToken : '';
  const consent = payload?.privacyConsent === true;
  if (!/^[^\s@]{1,64}@[^\s@]{1,190}\.[^\s@]{2,}$/.test(email) || email.length > 254 || !token || token.length > 2048 || !consent) {
    return response({ error: 'invalid_request' }, 400);
  }
  const verify = await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', {
    method: 'POST', body: new URLSearchParams({ secret: env.TURNSTILE_SECRET_KEY, response: token }),
    signal: AbortSignal.timeout(7000), redirect: 'error'
  }).then(r => r.ok ? r.json() : null).catch(() => null);
  if (!verify) return response({ error: 'temporarily_unavailable' }, 503);
  if (verify.success !== true || verify.hostname !== 'teste.joinwavia.social' || verify.action !== 'beta_signup') return response({ error: 'verification_failed' }, 403);
  try {
    const id = crypto.randomUUID();
    const hash = await sha256(env.WAVIA_EMAIL_PEPPER + ':' + email);
    const contact = await encryptEmail(email, env.WAVIA_EMAIL_AES_KEY);
    const stmt = (sql, args) => ({ type: 'execute', stmt: { sql, args: args.map(value => ({ type: 'text', value })) } });
    // The beta-only database trigger writes the application and contact atomically.
    await turso(env, [stmt(
      'INSERT INTO beta_application_intake(applicant_id,email_hash,email_ciphertext,email_iv) VALUES (?,?,?,?)',
      [id, hash, contact.email_ciphertext, contact.email_iv]
    )]);
    // Deliberately do not reveal whether an email already exists.
    return response({ status: 'received', message: 'Se houver vaga, sua inscrição será analisada.' }, 202);
  } catch {
    return response({ error: 'temporarily_unavailable' }, 503);
  }
}
