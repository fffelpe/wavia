const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),vm=require('node:vm');
const {createSandbox}=require('../src/demo/session');
const mode=(mode='dating',opts={})=>({mode,enabled:true,low:18,high:120,min_score:0,...opts});
function connect(s,channel='dating'){
 s.rpc('mode',mode(channel));
 const p=s.rpc('discover',{mode:channel})[0];
 assert.equal(p.peer,'lia');
 return s.rpc('vote',{target:p.peer,mode:channel,like:true}).match;
}
test('opt-in defaults and manual community personalization',()=>{
 const s=createSandbox();
 assert.equal(s.rpc('me').settings.community,true);
 assert.deepEqual(s.radar('São Paulo'),[]);
 assert.deepEqual(s.rpc('discover',{mode:'dating'}),[]);
 assert.ok(s.rpc('events').length);
 s.rpc('save',{display_name:'Alex',genres:['Rock']});
 s.rpc('favorite',{...s.library[0],on:false});
 assert.deepEqual(s.rpc('events').map(e=>e.title),['Guitarras da Serra']);
 s.rpc('settings',{community:false});
 assert.deepEqual(s.rpc('events'),[]);
});
test('radar keeps providers separate within each event and expands with radius',()=>{
 const s=createSandbox();
 s.rpc('settings',{radar:true});
 assert.equal(s.radar('sao paulo').length,3);
 assert.equal(s.radar('São Paulo',null,'submersa')[0].offers.length,2);
 assert.deepEqual([5,10,25,50].map(k=>s.radar('',k).length),[1,2,4,5]);
 assert.deepEqual(s.radar('Recife'),[]);
 s.rpc('settings',{radar:false});assert.deepEqual(s.radar('',50),[]);
});
test('age limits, minimum affinity, pass and unilateral like',()=>{
 const s=createSandbox();
 assert.throws(()=>s.rpc('mode',mode('dating',{low:17})));
 assert.throws(()=>s.rpc('mode',mode('dating',{min_score:'no'})));
 s.rpc('mode',mode('dating',{min_score:99}));assert.deepEqual(s.rpc('discover',{mode:'dating'}),[]);
 s.rpc('mode',mode('dating',{low:30,high:32}));
 const vote={mode:'dating',target:'caio'};
 s.rpc('vote',vote);assert.deepEqual(s.rpc('discover',vote),[]);
 s.rpc('reset',vote);assert.equal(s.rpc('discover',vote)[0].peer,'caio');
 assert.deepEqual(s.rpc('vote',{...vote,like:true}),{});
 assert.deepEqual(s.rpc('pairs'),[]);
});
test('mutual interest, pause, separate rooms, blocking and reset',()=>{
 const s=createSandbox(),pair=connect(s);
 const other=connect(s,'friends');
 s.rpc('send',{pair,body:'Teste'});assert.equal(s.rpc('history',{pair}).length,2);
 assert.equal(s.rpc('history',{pair:other}).length,1);
 s.rpc('mode',mode('dating',{enabled:false}));
 assert.throws(()=>s.rpc('history',{pair}));
 assert.throws(()=>s.rpc('send',{pair,body:'x'}));
 assert.equal(s.rpc('pairs').length,1);
 s.rpc('mode',mode());assert.equal(s.rpc('pairs').length,2);
 s.rpc('report',{target:'lia'});assert.equal(s.rpc('pairs').length,0);
 assert.throws(()=>s.rpc('history',{pair:other}));
 s.rpc('unblock',{target:'lia'});
 assert.equal(s.rpc('pairs').length,0);
 s.reset();assert.deepEqual(s.rpc('me'),createSandbox().rpc('me'));
 assert.throws(()=>s.rpc('send',{pair,body:'x'}));
});
test('demo requires dev build and explicit flag, never creates a production client in demo',async()=>{
 const source=fs.readFileSync('src/components/Wavia.js','utf8').replace(/^import .*;$/gm,'').replace('export default function','function');
 for(const [dev,flag,enabled] of [[true,'1',true],[true,'0',false],[false,'1',false]]){
  let calls=0;
  const ctx={__DEV__:dev,process:{env:{EXPO_PUBLIC_WAVIA_DEMO:flag}},createSandbox,
   h:component=>component.name,createClient:()=>{calls++;return {}},fetch:()=>assert.fail()};
  vm.runInNewContext(source,ctx);
  assert.equal(ctx.Wavia(),enabled?'Sandbox':'Account');
  assert.equal(calls,enabled?0:1);
  if(enabled)assert.equal((await ctx.rpc('me')).profile.display_name,'Alex');
 }
});

test('standalone preview completes its five scenarios with mocked DOM controls and no network',()=>{
 const html=fs.readFileSync('docs/WAVIA-Teste.html','utf8');
 const js=html.split('<script>')[1].split('</script>')[0];
 assert.match(html,/connect-src 'none'/);
 const elements={};
 const document={
   getElementById(id){
    return elements[id]??={innerHTML:'',showModal(){this.open=true},close(){this.open=false},focus(){}};
   },addEventListener(){}
 };
 const ctx={document,window:{scrollTo(){}},setTimeout:()=>0,clearTimeout(){},fetch:()=>assert.fail()};
 vm.runInNewContext(js,ctx);
 function step(a,expected,id='main'){
  ctx.act(a);
  if(expected)assert.ok(elements[id].innerHTML.includes(expected),a);
 }
 step('event:0','Bilheterias','modal');step('close');
 step('go:radar','Ativar Radar');step('toggle:radar','2 eventos');step('km:50','5 eventos');
 step('go:match','Namoro');step('activate','Lia');step('like:lia','Deu match','modal');
 step('open:dating-lia','Mensagem');
 document.getElementById('draft').value='<tag>';
 step('send','&lt;tag&gt;');step('go:music','Sua biblioteca');step('fav:1');
 step('go:profile','Privacidade');step('mode:friends');step('activate');
 step('like:lia','Deu match','modal');step('open:friends-lia');
 step('block:lia');step('ban:lia','Sem conversas');step('go:profile','Desbloquear');
 step('unblock:lia');
 assert.equal(elements.steps.textContent,'Roteiro 5/5');
 step('clear','Noite Submersa');
 assert.equal(elements.steps.textContent,'Roteiro 0/5');
});
