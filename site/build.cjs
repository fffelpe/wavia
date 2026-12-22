// Build a public, offline demo with the same scoring rules as the app.
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const { preferences, eventAffinity, orderEvents } = require('../src/streaming/recommendations');
const catalog = [
  ['Depois da meia-noite', 'Deep House'], ['Clube do vinil', 'Soulful House'],
  ['Quarteto da praça', 'Jazz'], ['Noite de improviso', 'Bebop'],
  ['Roda de domingo', 'Samba'], ['Quintal do som', 'Pagode'],
  ['Guitarras na garagem', 'Rock'], ['Festival independente', 'Indie Rock'],
];
const genres = ['Deep House', 'Jazz', 'Samba', 'Rock'];
const cards = genres.map(genre => {
  const prefs = preferences([], [genre]);
  const rows = catalog.map(([title, style], i) => ({
    title, style, starts_at: '2030-01-01', id: i,
    ...eventAffinity({ genres: [style] }, prefs),
  })).filter(e => e.rank);
  const matches = orderEvents(rows);
  assert.equal(matches.length, 2);
  assert.equal(matches[0].style, genre);
  return matches.map(e => ({title: e.title, style: e.style, reason: e.reasons[0]}));
});
const initial = cards[0].map(e => '<div class="show"><div class="cover" aria-hidden="true"></div><div><b>'+e.title+'</b><span>'+e.style+'</span><small>'+e.reason+'</small></div></div>').join('');
const wave = Array.from({ length: 31 }, (_, i) => {
  const y = i * 2;
  return '<path d="M0 130 Q85 '+(195-y)+' 150 120 T290 '+(80+y)+' S390 '+(260-y)+' 465 120 S550 '+(20+y*2)+' 640 100"/>';
}).join('');
const controls = genres.map((genre,i) => '<button type="button" aria-pressed="'+(i===0)+'">'+genre+'</button>').join('');
const out = path.join(__dirname, 'public');
fs.mkdirSync(out, { recursive: true });
const html = fs.readFileSync(path.join(__dirname, 'index.html'), 'utf8')
  .replace('<!--buttons-->', controls).replace('<!--shows-->', initial).replace('<!--wave-->', wave);
assert.ok(!html.includes('<!--'));
fs.writeFileSync(path.join(out,'index.html'), html);
for(const file of ['style.css','wave.svg','_headers','404.html']) {
  fs.copyFileSync(path.join(__dirname,file),path.join(out,file));
}
const script = fs.readFileSync(path.join(__dirname,'demo.js'),'utf8');
fs.writeFileSync(path.join(out,'demo.js'), 'const previews = '+JSON.stringify(cards)+';\n'+script);
console.log('WAVIA: 4 styles, 8 sample shows, no account or GPS.');
