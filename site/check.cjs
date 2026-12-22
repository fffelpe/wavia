const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const path = require('node:path');
require('./build.cjs');
const read = file => fs.readFileSync(path.join(__dirname,'public',file),'utf8');
const html = read('index.html');
for(const [,id] of html.matchAll(/href="#([^"]+)"/g))assert.ok(html.includes('id="'+id+'"'));
assert.doesNotMatch(html, /<form|<iframe|<script[^>]+src="https:|teste\.joinwavia/);
assert.ok(html.includes('name="twitter:site" content="@joinwavia"'));
assert.ok(html.includes('href="https://x.com/joinwavia"'));
assert.ok(html.includes('property="og:locale" content="pt_BR"'));
const stores=html.match(/<ul class="stores"[^>]*>([\s\S]*?)<\/ul>/)[1];
assert.doesNotMatch(stores, /<a\b|<button\b|href=|onclick=/);
assert.equal((stores.match(/<svg aria-hidden="true"/g)||[]).length,2);
for(const name of ['App Store','Google Play'])assert.ok(stores.includes('<small>Em breve</small><strong>'+name+'</strong>'));
const buttons = Array.from({length:4},()=>({
  addEventListener(key, fn){assert.equal(key,'click');this.click=fn},
  setAttribute(key,value){assert.equal(key,'aria-pressed');this.selected=value}
}));
const results = {replaceChildren(fragment){this.rows=fragment.children}};
const element = () => ({children:[],append(...nodes){this.children.push(...nodes)},setAttribute(){}});
const document = {querySelectorAll:()=>buttons,getElementById:()=>results,
  createElement:element,createDocumentFragment:element};
vm.runInNewContext(read('demo.js'),{document});
['Deep House','Jazz','Samba','Rock'].forEach((style,i)=>{
  buttons[i].click();
  assert.equal(buttons.filter(b=>b.selected==='true').length,1);
  assert.equal(results.rows.length,2);
  assert.equal(results.rows[0].children[1].children[2].textContent,'Gênero favorito: '+style);
  assert.match(results.rows[1].children[1].children[2].textContent,/^Estilo relacionado: /);
});
console.log('PASS: static links and all Radar styles');
