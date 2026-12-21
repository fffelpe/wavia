const test=require('node:test');
const assert=require('node:assert/strict');
const {concerts}=require('../gateway/concerts.cjs');
const {eventList,mapsLink,layout,palette}=require('../src/streaming/mobile.js');
const event={city:'São Paulo',title:'Chic',artists:['Chic'],venue:'Casa & Som',starts_at:'2030-03-01',source_url:'https://example.org'};
test('layout adapts to screen and accessibility text',()=>{
 assert.equal(layout(320).padding,12);
 assert.equal(layout(410,1.6).padding,12);
 assert.equal(layout(1024).maxWidth,840);
});
test('session theme uses explicit genres only',()=>{
 assert.deepEqual(palette(['Deep House']),palette(['house']));
 assert.notDeepEqual(palette(['jazz']),palette([]));
 assert.deepEqual(palette(['other']),palette([]));
});
test('ranking prioritizes favorites, matches accents and discards duplicates',()=>{
 const other={...event,title:'MPB',artists:[],starts_at:'2029-01-01'};
 const rows=eventList([other,event,event,{...event,city:'Rio'}],'sao paulo','',[{kind:'artist',label:'CHIC'}],[]);
 assert.equal(rows.length,2);assert.equal(rows[0].title,'Chic');
 assert.equal(eventList(rows,'','mpb',[],[]).length,1);
 assert.equal(eventList([{...event,source_url:'javascript:void(0)'}],'','',[],[]).length,0);
});
test('maps link escapes place and does not carry coordinates',()=>{
 const url=new URL(mapsLink(event));
 assert.equal(url.searchParams.get('query'),'Casa & Som, São Paulo, Brasil');
 assert.equal(url.hostname,'www.google.com');
});
test('Ticketmaster filters cancelled and unrelated URLs and caches by city',async()=>{
 const item={name:'Chic',id:'1',url:'https://www.ticketmaster.com.br/chic',dates:{start:{localDate:'2030-03-01'}},_embedded:{venues:[{city:{name:'São Paulo'}}]}};
 let calls=0;
 const request=async url=>{
  calls++;
  assert.equal(url.searchParams.get('countryCode'),'BR');
  assert.equal(url.searchParams.get('classificationName'),'music');
  return Response.json({_embedded:{events:[item,{...item,url:'https://notticketmaster.com'},{...item,dates:{...item.dates,status:{code:'cancelled'}}}]}});
 };
 const rows=await concerts('São Paulo','test',request);
 assert.equal(rows.length,1);assert.ok(rows[0].dateOnly);
 await concerts('São Paulo','test',request);assert.equal(calls,1);
 await assert.rejects(concerts('','test',request));
 await assert.rejects(concerts('Recife','test',async()=>new Response(null,{status:429})));
});
test('gateway requires authentication before querying concerts',async()=>{
 process.env.STREAM_ORIGIN='https://example.org';process.env.TICKETMASTER_API_KEY='test';
 const {handle}=require('../gateway/server.cjs');
 const res={setHeader(){},end(){}};
 await handle({url:'/events?city=Recife',method:'POST',headers:{}},res);
 assert.equal(res.statusCode,401);
});
test('recording match respects credited aliases and deduplicates MBIDs',()=>{
 const {resolveRecording}=require('../src/streaming/resolve.js');
 const t={title:'Faixa',artist:'DJ'};
 const x={id:'1',title:'Faixa','artist-credit':[{name:'DJ',artist:{name:'Nome'}}]};
 assert.equal(resolveRecording(t,[x,x]),x);
 assert.equal(resolveRecording(t,[x,{...x,id:'2'}]),null);
 assert.equal(resolveRecording({},[]),null);
});
test('staging refuses production fallback',()=>{
 const fs=require('node:fs'),vm=require('node:vm');
 const source=fs.readFileSync('src/components/Wavia.js','utf8').replace(/^import .*;$/gm,'').replace('export default function','function');
 assert.throws(()=>vm.runInNewContext(source,{process:{env:{EXPO_PUBLIC_STAGE:'staging'}}}),/separado/);
});
