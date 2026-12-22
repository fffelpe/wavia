import { handleBetaApplication } from './beta-signup.js';
// Cloudflare Worker: WAVIA beta Turso connectivity only.
// No social data endpoints are exposed until authentication and age gates exist.
const json = (data, status = 200) => new Response(JSON.stringify(data), {
  status,
  headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', 'x-content-type-options': 'nosniff' },
});
const safeEqual = (a, b) => {
  const x = new TextEncoder().encode(a);
  const y = new TextEncoder().encode(b);
  if (x.length !== y.length) return false;
  let diff = 0;
  for (let i = 0; i < x.length; i++) diff |= x[i] ^ y[i];
  return diff === 0;
};
export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.pathname === '/health' && request.method === 'GET') {
      return json({ service: 'wavia-beta-api', status: 'running' });
    }
    if (url.pathname === '/beta/apply') {
      const origin = request.headers.get('origin');
      if (!env.WAVIA_BETA_ORIGIN || origin !== env.WAVIA_BETA_ORIGIN) return json({ error: 'forbidden' }, 403);
      const cors = {
        'access-control-allow-origin': env.WAVIA_BETA_ORIGIN,
        'access-control-allow-methods': 'POST, OPTIONS',
        'access-control-allow-headers': 'content-type',
        'vary': 'Origin',
      };
      if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors });
      const result = await handleBetaApplication(request, env);
      const headers = new Headers(result.headers);
      for (const [key, value] of Object.entries(cors)) headers.set(key, value);
      return new Response(result.body, { status: result.status, headers });
    }
    if (url.pathname !== '/internal/db-check') return json({ error: 'not_found' }, 404);
    if (request.method !== 'GET') return json({ error: 'method_not_allowed' }, 405);
    const expected = env.WAVIA_HEALTHCHECK_TOKEN;
    const supplied = request.headers.get('authorization')?.replace(/^Bearer /i, '') || '';
    if (!expected || !supplied || !safeEqual(supplied, expected)) return json({ error: 'unauthorized' }, 401);
    if (env.WAVIA_ENV !== 'beta' || !env.TURSO_DATABASE_URL || !env.TURSO_AUTH_TOKEN) {
      return json({ status: 'not_configured' }, 503);
    }
    try {
      const endpoint = new URL(env.TURSO_DATABASE_URL.replace(/^libsql:/, 'https:'));
      if (endpoint.protocol !== 'https:' || !endpoint.hostname.endsWith('.turso.io') || endpoint.username || endpoint.password || endpoint.port || endpoint.pathname !== '/' || endpoint.search || endpoint.hash) {
        return json({ status: 'invalid_database_url' }, 503);
      }
      endpoint.pathname = '/v2/pipeline';
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 6000);
      let response;
      try {
        response = await fetch(endpoint.toString(), {
          method: 'POST',
          headers: { authorization: `Bearer ${env.TURSO_AUTH_TOKEN}`, 'content-type': 'application/json' },
          body: JSON.stringify({ requests: [{ type: 'execute', stmt: { sql: 'SELECT 1 AS ok' } }, { type: 'close' }] }),
          signal: controller.signal,
        });
      } finally { clearTimeout(timeout); }
      if (!response.ok) return json({ status: 'database_unavailable' }, 503);
      const body = await response.json();
      const result = body?.results?.[0];
      if (result?.type !== 'ok') return json({ status: 'database_unavailable' }, 503);
      return json({ status: 'connected' });
    } catch {
      return json({ status: 'database_unavailable' }, 503);
    }
  },
};
