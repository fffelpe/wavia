// Bundle only the WAVIA modules used by this isolated Edge Function.
// Do not read .env files or embed Google credentials in the output.
const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname, '..');
const read = file => fs.readFileSync(path.join(root, file), 'utf8');

function bundle() {
  const modules = [
    ['area', 'src/streaming/area.js'],
    ['places', 'src/streaming/places.js'],
    ['access', 'src/streaming/access.js'],
    ['provider', 'gateway/places.cjs'],
  ];
  const code = modules.map(([name, file]) =>
    'const ' + name + ' = (() => { const module = { exports: {} };\n' +
    read(file) + '\nreturn module.exports; })();').join('\n');
  return [
    'function require(name) {',
    " if (name === '../src/streaming/area') return area;",
    " if (name === '../src/streaming/places') return places;",
    " if (name === './concerts.cjs') return { validCity };",
    " throw Error('Unknown Radar dependency');",
    '}',
    code,
    read('supabase/functions/radar-demo/handler.mjs'),
    'Deno.serve(createHandler({area, places, access, provider}, Deno.env, fetch));',
  ].join('\n');
}

if (require.main === module) {
  const out = path.join(root, 'dist/radar-demo');
  fs.mkdirSync(out, { recursive: true });
  fs.writeFileSync(path.join(out, 'index.js'), bundle());
}
module.exports = { bundle };
