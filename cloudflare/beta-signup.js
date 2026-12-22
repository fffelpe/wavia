// WAVIA beta: closed-by-default signup handler. Mount at POST /beta/apply.
// Requires a configured Cloudflare Turnstile widget and backend secrets.
const enc = new TextEncoder();
const response = (body, status = 200) => new Response(JSON.stringify(body), {
  status, headers: { 'content-type': 'application/json', 'cache-control': 'no-store', 'x-content-type-options': 'nosniff' }
});
const b64 = bytes => btoa(String.fromCharCode(...bytes));
async function sha256(input) {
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
async function turso(env, requests) {
  const url = new URL(env.TURSO_DATABASE_URL.replace(/^libsql:/, 'https:'));
  if (url.protocol !== 'https:' || !url.hostname.endsWith('.turso.io') || url.username || url.password || url.port || url.pathname !== '/' || url.search || url.hash) throw Error('Invalid Turso URL');
  url.pathname = '/v2/pipeline';
  const r = await fetch(url, {
    method: 'POST', headers: { authorization: `Bearer ${env.TURSO_AUTH_TOKEN}`, 'content-type': 'application/json' },
    body: JSON.stringify({ requests: [...requests, { type: 'close' }] }),
    signal: AbortSignal.timeout(7000)
  });
  if (!r.ok) throw Error('Turso unavailable');
  const data = await r.json();
  if (data.results?.some(x => x.type !== 'ok')) throw Error('Turso query failed');
  return data;
}
export async function handleBetaApplication(request, env) {
  if (request.method !== 'POST') return response({ error: 'method_not_allowed' }, 405);
  // Fail closed: a public form alone must never enable accepting personal data.
  if (env.WAVIA_SIGNUPS_OPEN !== 'true') return response({ error: 'signups_closed' }, 403);
  const required = ['WAVIA_ENV', 'TURSO_DATABASE_URL', 'TURSO_AUTH_TOKEN', 'WAVIA_EMAIL_PEPPER', 'WAVIA_EMAIL_AES_KEY', 'TURNSTILE_SECRET_KEY', 'WAVIA_BETA_ORIGIN'];
  if (required.some(k => !env[k]) || env.WAVIA_ENV !== 'beta') return response({ error: 'unavailable' }, 503);
  if (request.headers.get('origin') !== env.WAVIA_BETA_ORIGIN) return response({ error: 'forbidden' }, 403);
  if (!request.headers.get('content-type')?.toLowerCase().startsWith('application/json')) return response({ error: 'invalid_request' }, 415);
  if (Number(request.headers.get('content-length') || 0) > 4096) return response({ error: 'invalid_request' }, 413);
  let payload;
  try {
    const body = await request.text();
    if (body.length > 4096) return response({ error: 'invalid_request' }, 413);
    payload = JSON.parse(body);
  } catch { return response({ error: 'invalid_request' }, 400); }
  const email = typeof payload?.email === 'string' ? payload.email.trim().toLowerCase() : '';
  const token = typeof payload?.turnstileToken === 'string' ? payload.turnstileToken : '';
  const consent = payload?.privacyConsent === true;
  if (!/^[^\s@]{1,64}@[^\s@]{1,190}\.[^\s@]{2,}$/.test(email) || email.length > 254 || !token || token.length > 2048 || !consent) {
    return response({ error: 'invalid_request' }, 400);
  }
  const verify = await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', {
    method: 'POST', body: new URLSearchParams({ secret: env.TURNSTILE_SECRET_KEY, response: token }),
    signal: AbortSignal.timeout(7000)
  }).then(r => r.json()).catch(() => null);
  if (!verify?.success || verify.hostname !== new URL(env.WAVIA_BETA_ORIGIN).hostname) return response({ error: 'verification_failed' }, 403);
  try {
    const id = crypto.randomUUID();
    const hash = await sha256(env.WAVIA_EMAIL_PEPPER + ':' + email);
    const contact = await encryptEmail(email, env.WAVIA_EMAIL_AES_KEY);
    const stmt = (sql, args) => ({ type: 'execute', stmt: { sql, args: args.map(value => ({ type: 'text', value })) } });
    // A single atomic INSERT prevents duplicate applications and caps the queue.
    const inserted = await turso(env, [stmt(
      "INSERT OR IGNORE INTO beta_applicants(id,email_hash,status) SELECT ?,?,'pending' WHERE (SELECT COUNT(*) FROM beta_applicants WHERE status='pending') < 200",
      [id, hash]
    )]);
    const changed = Number(inserted.results?.[0]?.response?.result?.affected_row_count || 0);
    if (changed) {
      await turso(env, [stmt(
        'INSERT INTO beta_applicant_contacts(applicant_id,email_ciphertext,email_iv) VALUES (?,?,?)',
        [id, contact.email_ciphertext, contact.email_iv]
      )]);
    }
    // Deliberately do not reveal whether an email already exists.
    return response({ status: 'received', message: 'Se houver vaga, sua inscrição será analisada.' }, 202);
  } catch {
    return response({ error: 'temporarily_unavailable' }, 503);
  }
}
