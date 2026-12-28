// Google Maps Demo Project: exclusively for evaluation on WAVIA staging.
const stage = 'https://fuqdyywigufdvxoxaead.supabase.co';
const allowedWeb = 'https://teste.joinwavia.social';
function validCity(s) {
  return typeof s === 'string' && /^\p{L}[\p{L}\p{M} .'-]{1,69}$/u.test(s);
}

function createHandler({area, places, access, provider}, env, request) {
  // Additional per-isolate throttle. Google's demo quota is the global limit.
  let nextRequest = 0;
  return async req => {
    const headers = {
      'Cache-Control': 'private, no-store',
      'Referrer-Policy': 'no-referrer',
      'Access-Control-Allow-Origin': allowedWeb,
      'Access-Control-Allow-Methods': 'POST, OPTIONS',
      'Access-Control-Allow-Headers': 'authorization, apikey, content-type, x-client-info, x-radar-area, x-radar-city, x-radar-category',
      'Vary': 'Origin',
    };
    const reply = (status, body = {}) => Response.json(body, {status, headers});
    if (env.get('SUPABASE_URL') !== stage) return reply(404);
    const site = req.headers.get('origin');
    if (site !== null && site !== allowedWeb) return reply(403);
    if (req.method === 'OPTIONS') return new Response(null, {status: 204, headers});
    if (req.method !== 'POST') return reply(405);
    if (new URL(req.url).search || Number(req.headers.get('content-length') || 0) !== 0 ||
        req.headers.has('transfer-encoding')) return reply(400);
    const auth = req.headers.get('authorization');
    if (!/^Bearer [^\s]+$/i.test(auth || '')) return reply(401);
    const category = req.headers.get('x-radar-category');
    const encoded = req.headers.get('x-radar-city');
    const raw = req.headers.get('x-radar-area');
    const origin = area.parseArea(raw);
    let city;
    try { city = encoded === null ? null : decodeURIComponent(encoded); }
    catch { return reply(400); }
    if (!places.venueCategory(category) || (raw !== null ? (!origin || encoded !== null) : !validCity(city))) return reply(400);
    try {
      const res = await request(stage + '/rest/v1/rpc/wavia_access_status', {
        method: 'POST', redirect: 'error', signal: AbortSignal.timeout(6000),
        headers: { apikey: env.get('SUPABASE_ANON_KEY'), Authorization: auth, 'Content-Type': 'application/json' },
        body: '{}',
      });
      if (!res.ok) return reply(403);
      const state = await res.json();
      if (!access.isVerified(state) || !state.radar_enabled ||
          (origin && !access.radiusAllowed(state, origin.km))) return reply(403);
      const key = env.get('WAVIA_MAPS_DEMO_KEY')?.trim();
      if (!key) return reply(503);
      if (Date.now() < nextRequest) return reply(429);
      nextRequest = Date.now() + 5000;
      return reply(200, await provider.discoverPlaces({city, origin, category}, key, request));
    } catch {
      return reply(502);
    }
  };
}
