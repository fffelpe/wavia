'use strict';
// Fail-closed release gates for the 18+ WAVIA beta.
// These checks are structural; they do not replace end-to-end authorization tests.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const read = file => fs.readFileSync(path.join(__dirname, '..', file), 'utf8');
const access = read('supabase/migrations/20261221212811_wavia_access_and_entitlements.sql');
const gateway = read('gateway/server.cjs');
const social = read('supabase/migrations/20261221220807_wavia_private_region_matching.sql');
const workflow = read('.github/workflows/security.yml');

assert.match(access, /status\s*=\s*'verified'/i, 'Age gate must require verified status');
assert.match(access, /valid_until\s*>\s*now\(\)/i, 'Age verification must expire');
assert.match(access, /wavia_private\.is_adult_verified\(u\)/, 'Social RPC must enforce age gate');
assert.match(access, /revoke all on function public\.wavia\(/i, 'Social RPC must revoke PUBLIC execution');
assert.match(gateway, /if\(!isVerified\(access\)\|\|!access\.radar_enabled\)/, 'Radar must be opt-in and age-gated');
assert.match(gateway, /if\(!isVerified\(await accountAccess\(req\)\)\)/, 'Streaming connections must be age-gated');
assert.match(gateway, /if\(!user\)return reply\(401\)/, 'Gateway must reject unauthenticated requests');
assert.match(social, /wavia_private/, 'Private-region migration must exist');
assert.match(workflow, /npm audit --omit=dev --audit-level=high/, 'Dependency audit must not be bypassed');
assert.match(workflow, /uses:\s+gitleaks\/gitleaks-action@[0-9a-f]{40}\b/, 'Secret scanning must remain enabled and pinned');
for (const file of fs.readdirSync(path.join(__dirname, '../.github/workflows')).filter(name => /\.ya?ml$/.test(name))) {
  for (const [, action] of read('.github/workflows/' + file).matchAll(/^\s*(?:-\s+)?uses:\s+['"]?([^\s'"]+)/gm)) {
    if (!action.startsWith('./')) assert.match(action, /@[0-9a-f]{40}$/, 'Pin non-local actions: ' + file);
  }
}
const ignores = read('.gitignore').split(/\r?\n/);
for (const rule of ['.dev.vars', '.dev.vars.*', '.wrangler/']) assert.ok(ignores.includes(rule), 'Keep Worker development secrets out of Git');
assert.match(read('cloudflare/wrangler.toml'), /^WAVIA_BETA_SIGNUP_ENABLED\s*=\s*"false"\s*$/m, 'Keep beta signup disabled by default');
assert.match(read('cloudflare/worker.js'), /redirect:\s*'error'/, 'Never follow redirects from the diagnostic database endpoint');
const headers = read('site/_headers');
for (const control of ["default-src 'none'", "frame-ancestors 'none'", "connect-src 'none'", 'geolocation=()', 'camera=()', 'microphone=()']) {
  assert.ok(headers.includes(control), 'Keep static public-site control: ' + control);
}
assert.match(read('cloudflare/wrangler.toml'), /^WAVIA_BETA_AGE_ENABLED\s*=\s*"false"\s*$/m, 'Keep hosted verification off until configured');
console.log('WAVIA beta security invariants: PASS (structural checks only)');
