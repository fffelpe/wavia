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
 process.env.STREAM_ORIGIN='https://example.org';process.env.SUPABASE_URL='https://fixture.supabase.co';process.env.TICKETMASTER_API_KEY='test';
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

const {discover,geohash}=require('../gateway/concerts.cjs');
const {area,distance,locate}=require('../src/streaming/area.js');
const {agendas}=require('../src/streaming/agendas.js');
const region=area(-23.55,-46.63,10);
test('reference CEP is optional and coordinates are rounded on device',async()=>{
 const result=await locate('01001-000',10,null,async(url,opts)=>{
  assert.equal(url,'https://brasilapi.com.br/api/cep/v2/01001000');
  assert.equal(opts.credentials,'omit');
  return Response.json({city:'São Paulo',location:{coordinates:{latitude:'-23.5511695',longitude:'-46.6340198'}}});
 });
 assert.deepEqual(result,{city:'São Paulo',origin:region});
 assert.equal(area(null,0,10),null);assert.equal(area(-23,-46,999),null);
 assert.equal(geohash({lat:42.6,lon:-5.6}).slice(0,5),'ezs42');
 assert.ok(Math.abs(distance(region,{...region,lat:-23.45})-11.12)<0.01);
 await assert.rejects(locate('01001000',10,null,async()=>Response.json({city:'SP'})),/cep/);
 await assert.rejects(locate('0100100x',10),/cep/);
});
const concert={id:1,category:'music',status:'scheduled',country:'BR',date:'2030-02-15',time:'20:30',
 title:'Show',city:'São Paulo',lat:-23.56,lon:-46.63,venue:'Teatro',artists:['Chic'],url:'https://www.eventim.com.br/event/a'};
const clock=new Date('2030-01-01T12:00Z');
test('nearby shows honor radius, provider domains, dates and partial outages',async()=>{
 const env={TICKETMASTER_API_KEY:'key',EVENTIM_FEED_URL:'https://catalog.invalid/eventim',INGRESSO_FEED_URL:'https://catalog.invalid/ingresso'};
 let tm,feed;
 const r=await discover(null,region,env,async(url,opts)=>{
  if(url.hostname==='app.ticketmaster.com'){tm=url;return Response.json({page:{totalElements:0}})}
  if(url.pathname==='/ingresso')throw Error();
  feed=[url.href,opts.headers];
  return Response.json({events:[concert,{...concert,lon:-47},{...concert,lat:null},{...concert,date:'2020-01-01'},
   {...concert,status:'cancelled'},{...concert,category:'sports'},{...concert,url:'https://eventim.com.br.fake.org'}]});
 },clock);
 assert.equal(tm.searchParams.get('geoPoint'),geohash(region));
 assert.equal(tm.searchParams.get('unit'),'km');assert.equal(tm.searchParams.has('city'),false);
 assert.deepEqual(feed,['https://catalog.invalid/eventim',{}]);
 assert.deepEqual(r.sources.map(x=>x.status),['ok','ok','error']);
 assert.equal(r.events.length,1);
 assert.equal(r.events[0].distanceKm,1.1);assert.equal(r.events[0].position,undefined);assert.deepEqual(r.events[0].venuePosition,{lat:-23.56,lon:-46.63});
});
test('two providers for one show keep both links, different performances stay separate',async()=>{
 const {events}=await discover('sao paulo',null,{EVENTIM_FEED_URL:'https://catalog.invalid/ev2',INGRESSO_FEED_URL:'https://catalog.invalid/ig2'},async url=>{
  return Response.json({events:url.pathname==='/ev2'?[concert,{...concert,id:2,time:'22:00'}]:
   [{...concert,url:'https://www.ingresso.com/eventos/a'},{...concert,url:'https://www.ingresso.com.fake.org/a'}]});
 },clock);
 const rows=eventList(events,'sao paulo','chic',[],[]);
 assert.equal(rows.length,2);assert.deepEqual(rows[0].offers.map(o=>o.name),['Eventim','Ingresso.com']);
 assert.equal(rows[1].offers.length,1);
});
test('official agendas work independently of partner credentials',async()=>{
 const data=await discover('Recife',null,{},()=>assert.fail());
 assert.ok(data.sources.every(s=>s.status==='disabled'));
 assert.match(agendas('SÃO PAULO')[1].url,/sao-paulo-943/);
 assert.equal(agendas('unknown')[1].url,'https://www.eventim.com.br/');
 assert.equal(agendas('unknown')[2].url,'https://www.ingresso.com/eventos');
});

test('gateway validates each area and never forwards the session to ticket providers',async()=>{
 const {handle}=require('../gateway/server.cjs');
 const original=global.fetch;
 const prev=process.env.TICKETMASTER_API_KEY;
 process.env.TICKETMASTER_API_KEY='ticket';
 let calls=0;
 global.fetch=async(url,opts)=>{
  if(String(url).includes('/auth/v1/user'))return Response.json({id:'member'});
  if(String(url).includes('/rest/v1/rpc/wavia_access_status'))return Response.json({age_status:'verified',plan:'free',radar_enabled:true});
  calls++;
  assert.equal(opts.headers?.Authorization,undefined);
  return Response.json({_embedded:{events:[{id:'1',name:'Concert',url:'https://www.ticketmaster.com.br/event/a',
   dates:{start:{localDate:'2099-01-01'}},_embedded:{venues:[{name:'Arena',city:{name:'São Paulo'},location:{latitude:'-23.56',longitude:'-46.63'}}]}}]}});
 };
 async function run(header){
  const res={setHeader(){},end(body){this.body=JSON.parse(body)}};
  await handle({url:'/events',method:'POST',headers:{authorization:'Bearer test','x-radar-area':header}},res);
  return res;
 }
 try{
  assert.equal((await run('-23,-46,1000')).statusCode,400);
  assert.equal((await run(',,10')).statusCode,400);
  const result=await run('-23.55,-46.63,5');
  assert.equal(result.statusCode,200);assert.equal(calls,1);
  assert.equal(result.body.events[0].distanceKm,1.1);
  assert.ok(!JSON.stringify(result.body).includes('-23.55'));
 }finally{
  global.fetch=original;
  if(prev===undefined)delete process.env.TICKETMASTER_API_KEY;else process.env.TICKETMASTER_API_KEY=prev;
 }
});

const {locateDevice,venuePins,pinRegion,directionsLink}=require('../src/streaming/geo-engine.js');
test('GPS is opt-in, foreground only and yields rounded coordinates',async()=>{
 const calls=[];
 const location={
  Accuracy:{Balanced:3},
  requestForegroundPermissionsAsync:async()=>{calls.push('permission');return {status:'granted'}},
  hasServicesEnabledAsync:async()=>{calls.push('services');return true},
  getCurrentPositionAsync:async opts=>{calls.push(opts);return {timestamp:Date.now(),coords:{latitude:-23.5511695,longitude:-46.6340198,accuracy:8}}}
 };
 assert.deepEqual(await locateDevice(location,10),{origin:region,city:''});
 assert.deepEqual(calls,['permission','services',{accuracy:3}]);
 const denied={...location,requestForegroundPermissionsAsync:async()=>({status:'denied'}),getCurrentPositionAsync:()=>assert.fail()};
 await assert.rejects(locateDevice(denied,10),/permission/);
 await assert.rejects(locateDevice({...location,hasServicesEnabledAsync:async()=>false,getCurrentPositionAsync:()=>assert.fail()},10),/services/);
 await assert.rejects(locateDevice({...location,getCurrentPositionAsync:async()=>({coords:{latitude:40,longitude:-70}})},10),/region/);
 const controller=new AbortController();
 await assert.rejects(locateDevice({...location,requestForegroundPermissionsAsync:async()=>{controller.abort();return {status:'granted'}},hasServicesEnabledAsync:()=>assert.fail()},10,controller.signal),/cancelled/);
});
test('public event map pins and directions never require a user location',()=>{
 const pin={...event,id:'show-1',venuePosition:{lat:-23.56,lon:-46.63}};
 const pins=venuePins([pin,{...event,id:'show-2',position:{lat:-22,lon:-43}},{...event,id:'show-3',venuePosition:{lat:null,lon:1}}]);
 assert.deepEqual(pins,[{id:'show-1',title:'Chic',venue:'Casa & Som',latitude:-23.56,longitude:-46.63}]);
 assert.deepEqual(pinRegion(pins),{latitude:-23.56,longitude:-46.63,latitudeDelta:0.025,longitudeDelta:0.025});
 assert.equal(pinRegion([]),null);
 const d=new URL(directionsLink(pin));
 assert.equal(d.pathname,'/maps/dir/');
 assert.equal(d.searchParams.get('destination'),'-23.56,-46.63');
 assert.equal(d.searchParams.has('origin'),false);
 assert.equal(new URL(directionsLink(event)).searchParams.get('destination'),'Casa & Som, São Paulo, Brasil');
 const merged=eventList([event,pin],'São Paulo','',[],[]);
 assert.equal(merged.length,1);assert.deepEqual(merged[0].venuePosition,pin.venuePosition);
});
test('native location configuration forbids background and motion access',()=>{
 const config=require('../app.json').expo;
 const plugin=config.plugins.find(p=>Array.isArray(p)&&p[0]==='expo-location')[1];
 assert.ok(config.android.blockedPermissions.includes('android.permission.ACCESS_BACKGROUND_LOCATION'));
 assert.ok(!config.android.blockedPermissions.includes('android.permission.ACCESS_COARSE_LOCATION'));
 assert.equal(plugin.isIosBackgroundLocationEnabled,false);
 assert.equal(plugin.isAndroidForegroundServiceEnabled,false);
 assert.equal(plugin.locationAlwaysAndWhenInUsePermission,false);
 assert.equal(plugin.motionUsagePermission,false);
});

test('Free and Premium rights require age verification; invalid data fails closed',()=>{
 const {validAccess,isVerified,isPremium,radiusAllowed}=require('../src/streaming/access.js');
 const free={age_status:'verified',plan:'free',radar_enabled:true};
 assert.equal(isVerified(free),true);
 assert.equal(isPremium(free),false);
 assert.equal(radiusAllowed(free,10),true);
 assert.equal(radiusAllowed(free,25),false);
 assert.equal(radiusAllowed({...free,plan:'premium'},50),true);
 assert.equal(radiusAllowed({...free,age_status:'pending',plan:'premium'},5),false);
 assert.equal(!!validAccess({...free,age_status:'pending'}),false);
 assert.equal(isVerified(null),false);
});
test('gateway denies unverified, disabled radar and unpaid extended radius before provider calls',async()=>{
 const {handle}=require('../gateway/server.cjs');
 const original=global.fetch;
 let state={age_status:'pending',plan:'free',radar_enabled:false},calls=0;
 global.fetch=async url=>{
  if(String(url).includes('/auth/v1/user'))return Response.json({id:'access-test'});
  if(String(url).includes('/rest/v1/rpc/wavia_access_status'))return Response.json(state);
  calls++;return Response.json({page:{totalElements:0}});
 };
 async function run(km){
  const res={setHeader(){},end(body){this.body=JSON.parse(body)}};
  await handle({url:'/events',method:'POST',headers:{authorization:'Bearer account','x-radar-area':'-23.55,-46.63,'+km}},res);
  return res;
 }
 const prev=process.env.TICKETMASTER_API_KEY;
 process.env.TICKETMASTER_API_KEY='test';
 try {
  assert.equal((await run(5)).statusCode,403);
  state={age_status:'verified',plan:'free',radar_enabled:false};
  assert.equal((await run(5)).statusCode,403);
  state.radar_enabled=true;
  assert.equal((await run(25)).body.code,'premium_required');
  assert.equal(calls,0);
  state.plan='premium';
  assert.equal((await run(25)).statusCode,200);
  assert.equal(calls,1);
 }finally{
  global.fetch=original;
  if(prev===undefined)delete process.env.TICKETMASTER_API_KEY;else process.env.TICKETMASTER_API_KEY=prev;
 }
});

test('person location is quantized into a fixed cell, without raw GPS data',async()=>{
 const {regionCell,locateRegion}=require('../src/streaming/geo-engine');
 assert.deepEqual(regionCell(-23.5511695,-46.6340198),{latCell:-95,lonCell:-187});
 assert.deepEqual(regionCell(-23.7,-46.7),{latCell:-95,lonCell:-187});
 assert.equal(regionCell(51,-1),null);
 const location={Accuracy:{Balanced:3},requestForegroundPermissionsAsync:async()=>({status:'granted'}),
  hasServicesEnabledAsync:async()=>true,getCurrentPositionAsync:async()=>({timestamp:Date.now(),coords:{accuracy:12,latitude:-23.5511695,longitude:-46.6340198}})};
 assert.deepEqual(await locateRegion(location),{latCell:-95,lonCell:-187});
 await assert.rejects(locateRegion({...location,requestForegroundPermissionsAsync:async()=>({status:'denied'}),getCurrentPositionAsync:()=>assert.fail()}),/permission/);
});

const {discoverPlaces}=require('../gateway/places.cjs');
const placeFixture={id:'place-1',displayName:{text:'Casa de shows'},formattedAddress:'São Paulo, SP, Brasil',
 addressComponents:[{types:['country'],shortText:'BR'},{types:['administrative_area_level_2'],longText:'São Paulo'}],
 location:{latitude:-23.56,longitude:-46.63},attributions:[{provider:'Fonte',providerUri:'https://example.org'}]};
test('Places searches public venues in Brazil and returns only required map fields, with attributions',async()=>{
 let calls=0;
 const fetcher=async(url,opts)=>{
  calls++;
  assert.equal(url,'https://places.googleapis.com/v1/places:searchText');
  assert.equal(opts.headers['X-Goog-Api-Key'],'restricted-server-key');
  assert.equal(opts.headers.Authorization,undefined);
  assert.ok(!opts.headers['X-Goog-FieldMask'].includes('photos'));
  const body=JSON.parse(opts.body);assert.equal(body.regionCode,'BR');assert.equal(body.includedType,'concert_hall');
  assert.equal(body.pageSize,10);assert.ok(body.textQuery.includes('São Paulo'));
  return Response.json({places:[placeFixture,placeFixture,{...placeFixture,id:'wrong-city',addressComponents:[{types:['country'],shortText:'BR'},{types:['locality'],longText:'Recife'}]},{...placeFixture,id:'foreign',addressComponents:[{types:['country'],shortText:'US'}]}]});
 };
 const query={city:'São Paulo',origin:null,category:'shows'};
 const {places}=await discoverPlaces(query,'restricted-server-key',fetcher);
 assert.equal(places.length,1);assert.equal(places[0].id,'place-1');assert.deepEqual(places[0].venuePosition,{lat:-23.56,lon:-46.63});
 assert.deepEqual(places[0].attributions,[{provider:'Fonte',url:'https://example.org/'}]);
 await discoverPlaces(query,'restricted-server-key',fetcher);assert.equal(calls,2); // No Places cache.
 await assert.rejects(discoverPlaces({...query,category:'constructor'},'key',()=>assert.fail()),/invalid/);
});
test('Places search by radius restricts to the approximate area and filters outside circle',async()=>{
 const {places}=await discoverPlaces({origin:{lat:-23.55,lon:-46.63,km:5},category:'shows'},'key',async(url,opts)=>{
  const b=JSON.parse(opts.body);assert.ok(b.locationRestriction?.rectangle);assert.equal(b.locationBias,undefined);
  assert.equal(b.textQuery,'casas de shows');
  return Response.json({places:[placeFixture,{...placeFixture,id:'far',location:{latitude:-23.2,longitude:-46.63}}]});
 });
 assert.equal(places.length,1);assert.equal(places[0].distanceKm,1.1);
 const {placeDirections}=require('../src/streaming/places');
 const link=new URL(placeDirections(places[0]));assert.equal(link.searchParams.get('destination_place_id'),'place-1');assert.equal(link.searchParams.has('origin'),false);
});
test('Places endpoint needs verified age, enabled Radar, allowed radius and explicit provider configuration',async()=>{
 const {handle}=require('../gateway/server.cjs');
 const orig=global.fetch;
 const oldFlag=process.env.WAVIA_GOOGLE_PLACES_ENABLED,oldKey=process.env.GOOGLE_PLACES_SERVER_KEY;
 let actual=0,access={age_status:'verified',plan:'free',radar_enabled:true};
 global.fetch=async(url,opts)=>{
  if(String(url).includes('/auth/v1/user'))return Response.json({id:'places-test'});
  if(String(url).includes('/rest/v1/rpc/wavia_access_status'))return Response.json(access);
  actual++;return Response.json({places:[placeFixture]});
 };
 async function run(header,category='shows'){
  const res={setHeader(){},end(body){this.body=JSON.parse(body)}};
  await handle({url:'/venues?city=S%C3%A3o+Paulo&category='+category,method:'POST',headers:{authorization:'Bearer account',...(header?{'x-radar-area':header}:{})}},res);
  return res;
 }
 try{
  process.env.WAVIA_GOOGLE_PLACES_ENABLED='0';process.env.GOOGLE_PLACES_SERVER_KEY='key';
  assert.equal((await run()).statusCode,503);assert.equal(actual,0);
  process.env.WAVIA_GOOGLE_PLACES_ENABLED='1';
  assert.equal((await run(null,'invalid')).statusCode,400);
  assert.equal((await run('-23.55,-46.63,25')).statusCode,403);
  access={age_status:'pending',plan:'free',radar_enabled:false};
  assert.equal((await run()).statusCode,403);assert.equal(actual,0);
  access={age_status:'verified',plan:'free',radar_enabled:true};
  assert.equal((await run()).statusCode,200);assert.equal(actual,1);
 }finally{
  global.fetch=orig;
  if(oldFlag===undefined)delete process.env.WAVIA_GOOGLE_PLACES_ENABLED;else process.env.WAVIA_GOOGLE_PLACES_ENABLED=oldFlag;
  if(oldKey===undefined)delete process.env.GOOGLE_PLACES_SERVER_KEY;else process.env.GOOGLE_PLACES_SERVER_KEY=oldKey;
 }
});

test('recommendations distinguish exact artists, genres, related styles and unrelated metadata',()=>{
 const base={...event,artists:[],genres:[]};
 const rows=eventList([
  {...base,id:'1',title:'Artista',artists:['CHÍC'],distanceKm:30},
  {...base,id:'2',title:'Gênero',genres:['deep HOUSE'],distanceKm:1},
  {...base,id:'3',title:'Estilo',genres:['soulful house'],distanceKm:0.5},
  {...base,id:'4',title:'Não relacionado',artists:['Chic Tribute'],genres:['rock']},
  {...base,id:'5',title:'Metadado de tipo diferente',genres:['Chic'],artists:['Deep House']},
 ],'','',[{kind:'artist',label:'Chic'}],['Deep House']);
 assert.deepEqual(rows.slice(0,3).map(r=>r.id),['1','2','3']);
 assert.deepEqual(rows[0].reasons,['Artista favorito: CHÍC']);
 assert.deepEqual(rows[1].reasons,['Gênero favorito: deep HOUSE']);
 assert.deepEqual(rows[2].reasons,['Estilo relacionado: House']);
 assert.ok(rows.slice(3).every(r=>r.rank===0 && r.reasons.length===0));
});
test('no preferences means chronological order by default when distance is absent',()=>{
 const rows=eventList([{...event,id:'later',starts_at:'2031-04-01'},{...event,id:'earlier',starts_at:'2030-04-01'}],'','',[],[]);
 assert.deepEqual(rows.map(x=>x.id),['earlier','later']);
 assert.ok(rows.every(r=>r.rank===0));
});
test('manual order by distance or upcoming date overrides affinity without hiding unknown distance',()=>{
 const items=[{...event,id:'fav',distanceKm:30,starts_at:'2030-06-01'},
 {...event,id:'near',title:'Jazz',artists:[],distanceKm:2,starts_at:'2030-05-01'},
 {...event,id:'soon',title:'Jazz cedo',artists:[],distanceKm:null,starts_at:'2030-01-01'}];
 const fav=[{kind:'artist',label:'Chic'}];
 assert.deepEqual(eventList(items,'','',fav,[]).map(x=>x.id),['fav','near','soon']);
 assert.deepEqual(eventList(items,'','',fav,[],'nearby').map(x=>x.id),['near','fav','soon']);
 assert.deepEqual(eventList(items,'','',fav,[],'upcoming').map(x=>x.id),['soon','near','fav']);
});
test('duplicate provider metadata cannot inflate score and preserves richer typed evidence and offers',()=>{
 const rows=eventList([{...event,artists:[],provider:'A',genres:['deep house'],source_url:'https://example.org/a'},
 {...event,artists:['Chic','CHIC'],provider:'B',genres:['deep house','DEEP HOUSE'],source_url:'https://example.org/b'}],'','',[{kind:'artist',label:'Chic'}],['deep house']);
 assert.equal(rows.length,1);assert.equal(rows[0].artists.length,1);assert.equal(rows[0].genres.length,1);
 assert.equal(rows[0].offers.length,2);assert.equal(rows[0].reasons.length,2);
 const again=eventList(rows,'','',[{kind:'artist',label:'Chic'}],['deep house']);
 assert.equal(again[0].rank,rows[0].rank);assert.equal(again[0].offers.length,2);
});
test('untyped community reasons are weaker than typed evidence and never create a family match',()=>{
 const r=eventList([{...event,artists:[],genres:[],reasons:['Chic','Soulful House']}],'','',[{kind:'artist',label:'Chic'}],['deep house'])[0];
 assert.equal(r.rank,5);assert.deepEqual(r.reasons,['Gosto em comum: Chic']);
});
test('genre family taxonomy in the SQL migration stays aligned with event recommendations',()=>{
 const fs=require('node:fs'),path=require('node:path');
 const {families}=require('../src/streaming/recommendations');
 const dir=path.join(__dirname,'../supabase/migrations');
 const migration=fs.readdirSync(dir).find(n=>n.endsWith('wavia_explainable_recommendations.sql'));
 const sql=fs.readFileSync(path.join(dir,migration),'utf8');
 for(const [family,genres] of Object.entries(families))for(const genre of genres)
  assert.ok(sql.includes("('"+genre+"','"+family+"')"),genre);
});

test('similar shows use only typed signals from the active search, without editing favorites',()=>{
 const seed={...event,id:'a',genres:['Deep House']};
 const other=(id,artists,genres,distanceKm)=>({...event,id,title:id,source_url:'https://example.org/'+id,artists,genres,distanceKm});
 const items=[seed,other('band',['Chíc'],[],12),other('genre',[],['deep house'],9),
  other('related',[],['Soulful House'],1),{...other('weak',[],[],0),reasons:['Chic']},
  other('wrong type',['Deep House'],['Chic'],0),{...other('far',['Chic'],[],0),city:'Recife'}];
 const fav=Object.freeze([{kind:'artist',label:'Deep House'}]);
 const run=(sort,ref)=>eventList(items,'São Paulo','',fav,[],sort,ref);
 const ref=run().find(x=>x.id==='a');
 const matches=run('recommended',ref);
 assert.deepEqual(matches.map(x=>x.id),['band','genre','related']);
 assert.deepEqual(matches.map(x=>x.reasons[0]),['Mesmo artista: Chíc','Mesmo gênero: deep house','Estilo relacionado: House']);
 assert.deepEqual(run('nearby',ref).map(x=>x.id),['related','genre','band']);
 assert.deepEqual(run().map(x=>x.id).sort(),['a','band','genre','related','weak','wrong type']);
 assert.deepEqual(run('recommended',{}),[]);
});

test('area headers admit only rounded decimal coordinates and supported radii',()=>{
 const {parseArea}=require('../src/streaming/area');
 assert.deepEqual(parseArea('-23.55,-46.63,10'),region);
 for(const header of ['-23.552,-46.63,10','-23,-46.1234,5','-23,-46,1e1','0x0,-46,5','-23,-46,0','-23,-46,5,10',null,[]])
  assert.equal(parseArea(header),null);
});

test('stale or inaccurate GPS fixes cannot silently move the search or the social region',async()=>{
 const {locateRegion}=require('../src/streaming/geo-engine');
 const gps=(accuracy,timestamp=Date.now())=>({Accuracy:{Balanced:3},requestForegroundPermissionsAsync:async()=>({status:'granted'}),
  hasServicesEnabledAsync:async()=>true,getCurrentPositionAsync:async()=>({timestamp,coords:{latitude:-23.55,longitude:-46.63,accuracy}})});
 await assert.rejects(locateDevice(gps(2501),5),/accuracy/);
 await assert.rejects(locateDevice(gps(5,Date.now()-121000),5),/stale/);
 await assert.rejects(locateRegion(gps(5001)),/accuracy/);
 await assert.rejects(locateRegion(gps(10,Date.now()+60000)),/stale/);
 assert.deepEqual(await locateDevice(gps(2501),10),{origin:region,city:''});
 await assert.rejects(locateDevice({},999),/region/);
});

test('invalid or cancelled CEP lookups never start a request',async()=>{
 const controller=new AbortController();controller.abort();
 await assert.rejects(locate('01001000',10,controller.signal,()=>assert.fail()),/cancelled/);
 await assert.rejects(locate('01001000',999,null,()=>assert.fail()),/cep/);
});

test('Ticketmaster proximity searches do not retain a location key in the shared cache',async()=>{
 let calls=0;
 const request=async()=>{calls++;return Response.json({page:{totalElements:0}})};
 for(let i=0;i<2;i++)await concerts(null,'test',request,region);
 assert.equal(calls,2);
});

test('missing time does not merge into a confirmed midnight show',()=>{
 const midnight={...event,starts_at:'2031-01-01T00:00:00'};
 assert.equal(eventList([midnight,{...midnight,dateOnly:true}],'','',[],[]).length,2);
});

test('public pins and Maps links never include private coordinates or a start point',()=>{
 const row={...event,id:'venue-1',venuePosition:{lat:-23.56,lon:-46.63},origin:{lat:-23.51234,lon:-46.65432}};
 const pin=venuePins([row],true)[0];
 assert.equal(pin.placeId,'venue-1');
 assert.equal(venuePins([row])[0].placeId,undefined);
 assert.equal(new URL(mapsLink(row)).searchParams.get('query'),'-23.56,-46.63');
 assert.ok(!directionsLink(row).includes('origin='));
 assert.ok(!JSON.stringify(pin).includes('-23.51234'));
});
test('GPS needs both timestamp and accuracy',async()=>{
 const gps=(accuracy,timestamp)=>({Accuracy:{Balanced:3},requestForegroundPermissionsAsync:async()=>({status:'granted'}),
  hasServicesEnabledAsync:async()=>true,getCurrentPositionAsync:async()=>({timestamp,coords:{latitude:-23.55,longitude:-46.63,accuracy}})});
 await assert.rejects(locateDevice(gps(null,Date.now()),5),/accuracy/);
 await assert.rejects(locateDevice(gps(10,null),5),/stale/);
});
test('related genres break exact ties and equivalent UTC times merge across offers',()=>{
 const a={...event,title:'A',starts_at:'2030-03-01T20:00:00-03:00',genres:['rock']};
 const b={...a,title:'B',genres:['rock','soulful house','Soulful House']};
 const rows=eventList([a,b,{...b,starts_at:'2030-03-01T23:00:00Z',source_url:'https://example.org/2'}],'','',[],['rock','deep house']);
 assert.equal(rows.length,2);assert.equal(rows[0].title,'B');
 assert.equal(rows[0].offers.length,2);assert.equal(rows[0].reasons.length,2);
 assert.deepEqual(eventList([{...a,source_url:'https://user@example.org'}],'','',[],[]),[]);
});
test('web Radar trusts one configured site and rejects ambiguous or invalid locations',async t=>{
 const {handle}=require('../gateway/server.cjs');
 const site='https://app.example.org',old=process.env.WAVIA_WEB_ORIGIN;
 process.env.WAVIA_WEB_ORIGIN=site;
 t.after(()=>{if(old===undefined)delete process.env.WAVIA_WEB_ORIGIN;else process.env.WAVIA_WEB_ORIGIN=old});
 t.mock.method(globalThis,'fetch',async url=>{
  if(String(url).includes('/auth/v1/user'))return Response.json({id:'web-test'});
  if(String(url).includes('/rest/v1/rpc/wavia_access_status'))return Response.json({age_status:'verified',plan:'free',radar_enabled:true});
  throw Error('unexpected provider');
 });
 async function call(origin,headers={},url='/venues?category=shows',method='OPTIONS'){
  const res={setHeader(k,v){this[k]=v},end(){}};
  await handle({url,method,headers:{origin,authorization:'Bearer fixture','access-control-request-method':'POST',...headers}},res);
  return res;
 }
 const allowed=await call(site);assert.equal(allowed.statusCode,204);
 assert.equal(allowed['Access-Control-Allow-Origin'],site);
 assert.equal((await call(site+'.invalid')).statusCode,403);
 assert.equal((await call('null')).statusCode,403);
 const city={'x-radar-city':encodeURIComponent('São Paulo')};
 assert.equal((await call(site,city,undefined,'POST')).statusCode,503);
 assert.equal((await call(site,city,'/events?city=Rio','POST')).statusCode,400);
 assert.equal((await call(site,{...city,'x-radar-area':'-23.55,-46.63,5'},undefined,'POST')).statusCode,400);
 assert.equal((await call(site,{'x-radar-city':'%XX'},undefined,'POST')).statusCode,400);
});
test('catalog rejects malformed rows without losing valid ones; separates credential caches',async()=>{
 let calls=0;
 const request=async()=>{calls++;return Response.json({events:[{...concert,id:{bogus:true}},{...concert,time:1234},{...concert,artists:['Chic','CHIC','Unknown'],genres:['Jazz','undefined','Jazz']}]})};
 const config={EVENTIM_FEED_URL:'https://catalog.invalid/quality',EVENTIM_FEED_TOKEN:'first'};
 const a=await discover('São Paulo',null,config,request,clock);
 assert.equal(a.events.length,1);
 assert.deepEqual(a.events[0].artists,['Chic']);
 assert.deepEqual(a.events[0].genres,['Jazz']);
 await discover('São Paulo',null,config,request,clock);
 assert.equal(calls,1);
 await discover('São Paulo',null,{...config,EVENTIM_FEED_TOKEN:'second'},request,clock);
 assert.equal(calls,2);
});
test('events with missing venues from different providers are not falsely merged',()=>{
 const a={...event,venue:'',provider:'Eventim',id:'a'};
 const b={...a,provider:'Ticketmaster',id:'b',source_url:'https://ticketmaster.com.br/'};
 assert.equal(eventList([a,a,b],'','',[],[]).length,2);
});
test('gateway does not return a result after Radar access is revoked mid-fetch',async t=>{
 const {handle}=require('../gateway/server.cjs');
 let enabled=true;
 const old=process.env.TICKETMASTER_API_KEY;process.env.TICKETMASTER_API_KEY='revocation-radar';
 t.after(()=>{if(old===undefined)delete process.env.TICKETMASTER_API_KEY;else process.env.TICKETMASTER_API_KEY=old});
 t.mock.method(globalThis,'fetch',async url=>{
  if(String(url).includes('/auth/v1/user'))return Response.json({id:'revocation-radar'});
  if(String(url).includes('/rest/v1/rpc/wavia_access_status'))return Response.json({age_status:'verified',plan:'free',radar_enabled:enabled});
  enabled=false;return Response.json({page:{totalElements:0}});
 });
 const res={setHeader(){},end(body){this.body=JSON.parse(body)}};
 await handle({url:'/events',method:'POST',headers:{authorization:'Bearer fixture','x-radar-city':'Recife'}},res);
 assert.equal(res.statusCode,403);assert.equal(res.body.events,undefined);
});
