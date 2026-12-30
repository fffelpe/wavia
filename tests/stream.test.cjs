const test=require('node:test');
const assert=require('node:assert/strict');
const {readLibrary}=require('../gateway/providers.cjs');
const {resolveRecording}=require('../src/streaming/resolve.js');
const ok=data=>Response.json(data);
test('YouTube filters category, ignores repeats and follows page tokens',async()=>{
 const video={id:'x',snippet:{title:'A - B (Official Video)',categoryId:'10'}};
 const result=await readLibrary('youtube','token',null,async(url,{headers})=>{
  assert.equal(headers.Authorization,'Bearer token');
  assert.equal(url.searchParams.get('myRating'),'like');
  return url.searchParams.has('pageToken')?ok({items:[video]}):ok({items:[video,{snippet:{categoryId:'20'}}],nextPageToken:'2'});
 });
 assert.deepEqual(result.tracks,[{title:'B',artist:'A',id:'x'}]);
});
test('Spotify excludes unavailable and local tracks',async()=>{
 const data=await readLibrary('spotify','x',null,async()=>ok({items:[{track:null},{track:{is_local:true}},{track:{id:'1',type:'track',name:'B',artists:[{name:'A'}]}}]}));
 assert.equal(data.tracks.length,1);
});
test('Apple sends both headers',async()=>{
 const data=await readLibrary('apple','user','developer',async(u,{headers})=>{
  assert.equal(headers['Music-User-Token'],'user');assert.equal(headers.Authorization,'Bearer developer');
  return ok({data:[{id:'a',attributes:{artistName:'A',name:'B'}}]});
 });
 assert.equal(data.tracks[0].title,'B');
});
test('Deezer bounds pagination and ignores foreign next URL',async()=>{
 let count=0;
 const data=await readLibrary('deezer','x',null,async url=>{
  assert.equal(url.host,'api.deezer.com');count++;
  return ok({data:[{id:1,artist:{name:'A'},title:'B'}],next:'https://example.org'});
 });
 assert.equal(count,4);assert.equal(data.tracks.length,1);assert.ok(data.limited);
});
test('provider errors do not become empty libraries',async()=>{
 await assert.rejects(readLibrary('spotify','x',null,async()=>new Response(null,{status:401})));
 await assert.rejects(readLibrary('deezer','x',null,async()=>ok({error:{}})));
});
test('MusicBrainz requires exact title, artist and unambiguous recording',()=>{
 const t={title:'Road to Nowhere',artist:'Delano Smith'};
 const item={id:'a',title:'ROAD TO NOWHERE','artist-credit':[{name:t.artist}]};
 assert.equal(resolveRecording(t,[item]),item);
 assert.equal(resolveRecording({...t,artist:'Other'},[item]),null);
 const alt={...item,id:'b',releases:[{title:'Record'}]};
 assert.equal(resolveRecording(t,[item,alt]),null);
 assert.equal(resolveRecording({...t,album:'Record'},[item,alt]),alt);
});
test('gateway binds one-time collection to authenticated user and ticket',async()=>{
 Object.assign(process.env,{STREAM_ORIGIN:'https://example.org',SUPABASE_URL:'https://fixture.supabase.co',YOUTUBE_CLIENT_ID:'id',YOUTUBE_CLIENT_SECRET:'secret'});
 const {handle}=require('../gateway/server.cjs');
 const original=global.fetch;
 let exchanges=0;
 global.fetch=async (url,options)=>{
  if(String(url).includes('supabase.co'))assert.equal(options.redirect,'error');
  if(String(url).includes('oauth2'))exchanges++;
  return String(url).includes('/rest/v1/rpc/wavia_access_status')?ok({age_status:'verified',plan:'free',radar_enabled:true}):String(url).includes('supabase.co')?ok({id:'user'}):String(url).includes('oauth2')?ok({access_token:'token'}):ok({items:[]});
 };
 const call=async(url,method='POST',ticket)=>{
  const res={setHeader(){},writeHead(status,h){this.statusCode=status;this.location=h.Location},end(body){this.body=body&&JSON.parse(body)}};
  await handle({url,method,headers:{authorization:'Bearer user','x-ticket':ticket}},res);return res;
 };
 try{
  const {state,ticket,target}=(await call('/start?provider=youtube')).body;
  assert.ok(!target.includes('secret'));
  const done=await call('/callback?state='+state+'&code=abc','GET');
  assert.equal(done.location,'wavia://stream-done?state='+state);
  const path='/collect?state='+state;
  assert.equal((await call(path)).statusCode,403);
  const concurrent=await Promise.all([call(path,'POST',ticket),call(path,'POST',ticket)]);
  assert.deepEqual(concurrent.map(r=>r.statusCode).sort(),[200,410]);
  assert.equal(exchanges,1);
  assert.equal((await call(path,'POST',ticket)).statusCode,410);
 }finally{global.fetch=original}
});

const {identify}=require('../src/streaming/import.js');
const song={title:'Road to Nowhere',artist:'Delano Smith'};
const hit={id:'r',title:song.title,'artist-credit':[{name:song.artist}]};
test('YouTube ignores live streams, unrelated channels and malformed rows without erasing versions',async()=>{
 const item=(id,title,channelTitle,liveBroadcastContent)=>({id,snippet:{categoryId:'10',title,channelTitle,liveBroadcastContent}});
 const {tracks}=await readLibrary('youtube','token',null,async()=>ok({items:[
  item('1','Road to Nowhere (Official Audio)','Delano Smith - Topic'),
  item('2','Delano Smith — Road to Nowhere (Original Mix) [HD]','Label'),
  item('3','A - B','Label','live'),item('4',null),item('5','B','Unknown'),
  item('6','A - B','Label','upcoming'),item('7','Part I - Part II','A - Topic')
 ]}));
 assert.deepEqual(tracks,[{...song,id:'1'},{...song,title:'Road to Nowhere (Original Mix)',id:'2'},{title:'Part I - Part II',artist:'A',id:'7'}]);
});
test('no conflicting album, missing credit or ambiguous recording is accepted',()=>{
 assert.equal(resolveRecording({...song,album:'Other'},[{...hit,releases:[{title:'First'}]}]),null);
 assert.equal(resolveRecording(song,[{...hit,'artist-credit':[null]}]),null);
 const duo={...hit,'artist-credit':[{name:'A',joinphrase:' feat. '},{name:'B'}]};
 assert.equal(resolveRecording({...song,artist:'A feat. B'},[duo]),duo);
});
test('automatic pass covers 200 rows, shares equivalent queries and keeps credits private',async()=>{
 const rows=Array.from({length:199},(_,i)=>({...song,title:'Song '+i,id:i,provider:'youtube'}));
 rows.push({...rows[0],id:199});
 let calls=0,progress=0;
 const result=await identify(rows,{signal:new AbortController().signal,progress:()=>progress++,lookup:async body=>{
  assert.deepEqual(Object.keys(body).sort(),['artist','kind','q']);
  calls++;
  return ok({items:[{...hit,title:body.q,releases:[{title:'Album'},{title:'Album'}],tags:[{name:'Deep House',count:2},{name:'my party',count:9}]}]});
 }});
 assert.equal(result.length,200);assert.equal(calls,199);assert.equal(progress,198);
 assert.equal(result[199].album,'Album');assert.deepEqual(result[199].genres,['deep house']);
 assert.ok(result.every(r=>r.state==='matched'));assert.equal(rows[0].mbid,undefined);
});
test('partial outage preserves matches, retries only pending rows and stops on expired sessions',async()=>{
 const opts={signal:new AbortController().signal,progress:()=>{},pause:async()=>{}};
 let calls=0;
 const rows=await identify([song,{...song,title:'B'},{...song,title:'C'}],{...opts,lookup:async()=>{
  calls++;
  return calls===1?ok({items:[hit]}):new Response(null,{status:401});
 }});
 assert.equal(calls,2);assert.deepEqual(rows.map(t=>t.state),['matched','failed','failed']);
 const queried=[];
 const result=await identify(rows,{...opts,lookup:async({q})=>{
  queried.push(q);
  return queried.length===1?new Response(null,{status:429}):ok({items:[]});
 }});
 assert.deepEqual(queried,['B','B','C']);assert.equal(result[0].mbid,'r');assert.equal(result[1].state,'unmatched');
});
test('cancellation suppresses results and future lookups',async()=>{
 const controller=new AbortController();
 let calls=0;
 const result=await identify([song,{...song,title:'B'}],{signal:controller.signal,progress:()=>assert.fail(),lookup:async()=>{
  calls++;controller.abort();return ok({items:[hit]});
 }});
 assert.equal(result,undefined);assert.equal(calls,1);
});

test('MusicBrainz function scopes searches and cache by artist, preserving manual search',async()=>{
 const vm=require('node:vm'),fs=require('node:fs');
 const {stripTypeScriptTypes}=require('node:module');
 const source=fs.readFileSync('supabase/functions/musicbrainz/index.ts','utf8').replace(/^import .*$/m,'');
 const cache=new Map(),queries=[];
 let handler;
 const db={
  from(){return {select(){return this},eq(k,v){this.id=v;return this},gt(){return this},
   maybeSingle(){return {data:cache.has(this.id)?{response:cache.get(this.id)}:null}}}},
  rpc(name,args){if(name==='wavia_access_status')return {data:{age_status:'verified'}};if(name==='mb_store')cache.set(args.k,args.items);return {data:true}}
 };
 vm.runInNewContext(stripTypeScriptTypes(source),{
  Deno:{env:{get:()=>''},serve:fn=>{handler=fn}},createClient:()=>db,Response,URL,URLSearchParams,AbortSignal,console,
  fetch:async url=>{queries.push(url.searchParams.get('query'));return ok({recordings:[hit]})}
 });
 async function run(body){
  return handler(new Request('https://test.invalid',{method:'POST',headers:{Authorization:'Bearer fixture'},body:JSON.stringify({kind:'recording',...body})}));
 }
 assert.equal((await run({q:'X',artist:'A'})).status,200);
 assert.equal((await (await run({q:'X',artist:'a'})).json()).cache,'hit');
 await run({q:'X',artist:'B'});
 await run({q:'XX'});
 assert.equal((await run({q:'X',artist:' '})).status,400);
 assert.equal(queries.length,3);
 assert.match(queries[0],/recording:"X" AND .*artistname:"A"/);
 assert.equal(queries[2],'recording:"XX"');
});

const {lastfmLibrary}=require('../gateway/lastfm.cjs');
const {suggestedStyles,sessionTaste}=require('../src/streaming/session-taste');
test('Last.fm reads only the authorized top tracks, no counts or session keys in the app',async()=>{
 const result=await lastfmLibrary({client:'client',secret:'private',code:'authorizedToken'},async(url,opts)=>{
  assert.equal(opts.redirect,'error');
  if(opts.method==='POST'){
   assert.equal(opts.body.get('method'),'auth.getSession');
   assert.equal(opts.body.get('token'),'authorizedToken');
   assert.match(opts.body.get('api_sig'),/^[a-f0-9]{32}$/);
   return ok({session:{name:'fixture-user',key:'never-share'}});
  }
  assert.equal(url.origin,'https://ws.audioscrobbler.com');
  assert.equal(url.searchParams.get('method'),'user.getTopTracks');
  assert.equal(url.searchParams.get('user'),'fixture-user');
  assert.equal(url.searchParams.get('period'),'3month');
  assert.doesNotMatch(url.href,/never-share|authorizedToken|private/);
  return ok({toptracks:{track:[{artist:{name:'Band'},name:'Song',playcount:21},null,{artist:{name:'Band'},name:'Song'}]}});
 });
 assert.deepEqual(result.tracks,[{id:'1',artist:'Band',title:'Song'}]);
 await assert.rejects(lastfmLibrary({client:'a',secret:'b',code:'bad'}));
});
test('only confirmed catalog matches from eligible sources suggest styles',()=>{
 const hit={state:'matched',provider:'lastfm',mbid:'r1',genres:['deep house','deep house']};
 assert.deepEqual(suggestedStyles([hit,hit,{...hit,provider:'apple',mbid:'r2',genres:['jazz','soul']},
  {...hit,provider:'spotify',mbid:'r3',genres:['rock']},{...hit,provider:'youtube',mbid:'r4',genres:['rock']},
  {...hit,state:'failed',mbid:'r5',genres:['pop']}]),['deep house','jazz','soul']);
});
test('confirmed styles change the event order only for this session',()=>{
 const {eventList}=require('../src/streaming/mobile');
 const me={profile:{genres:['mpb']},favorites:[]};
 const local=sessionTaste(me,{lastfm:['Deep house'],manual:['deep house']});
 assert.deepEqual(local.profile.genres,['mpb','deep house']);
 const shows=['jazz','deep house'].map((genre,i)=>({title:genre,genres:[genre],artists:[],city:'São Paulo',venue:'Sala',source_url:'https://example.org/',starts_at:'2027-01-0'+(i+1)+'T22:00:00Z'}));
 const first=u=>eventList(shows,'','',u.favorites,u.profile.genres)[0].title;
 assert.equal(first(local),'deep house');
 assert.equal(first(sessionTaste(me,{})),'jazz');
 assert.deepEqual(me.profile.genres,['mpb']);
});
test('Last.fm callback cannot be claimed twice or with a fake user parameter',async t=>{
 const {handle}=require('../gateway/server.cjs');
 process.env.LASTFM_CLIENT_ID='app';process.env.LASTFM_CLIENT_SECRET='only-on-server';
 t.after(()=>{delete process.env.LASTFM_CLIENT_ID;delete process.env.LASTFM_CLIENT_SECRET});
 t.mock.method(globalThis,'fetch',async (url,opts)=>{
  if(String(url).includes('/auth/v1/user'))return ok({id:'user'});
  if(String(url).includes('wavia_access_status'))return ok({age_status:'verified',plan:'free',radar_enabled:false});
  if(opts.method==='POST')return ok({session:{name:'actual',key:'test'}});
  assert.equal(url.searchParams.get('user'),'actual');
  return ok({toptracks:{track:[]}});
 });
 async function call(url,method='POST',ticket){
  const res={setHeader(){},writeHead(s){this.statusCode=s},end(body){if(body)this.body=JSON.parse(body)}};
  await handle({url,method,headers:{authorization:'Bearer user','x-ticket':ticket}},res);return res;
 }
 const {state,ticket,target}=(await call('/start?provider=lastfm')).body;
 assert.equal(new URL(target).hostname,'www.last.fm');
 assert.ok(new URL(target).searchParams.get('cb').endsWith('/callback?state='+state));
 assert.doesNotMatch(target,/only-on-server/);
 const cb='/callback?state='+state+'&token=authorized123&user=fake';
 assert.equal((await call(cb,'GET')).statusCode,302);
 assert.notEqual((await call(cb,'GET')).statusCode,302);
 assert.equal((await call('/collect?state='+state,'POST',ticket)).statusCode,200);
 assert.equal((await call('/collect?state='+state,'POST',ticket)).statusCode,410);
});

test('library discards malformed provider metadata and stops repeated YouTube page tokens',async()=>{
 let calls=0;
 const response=await readLibrary('youtube','fixture',null,async()=>{
  calls++;
  return ok({items:[{id:'ok',snippet:{title:'A - B',categoryId:'10'}},{id:{private:'no'},snippet:{title:'A - C',categoryId:'10'}}],nextPageToken:'same'});
 });
 assert.equal(calls,2);
 assert.equal(response.limited,true);
 assert.deepEqual(response.tracks,[{id:'ok',artist:'A',title:'B'}]);
 const spotify=await readLibrary('spotify','fixture',null,async()=>ok({items:[
  {track:{id:'bad',type:'track',name:{private:'no'},artists:[{name:'A'}]}},
  {track:{id:'valid',type:'track',name:' B ',artists:[{name:' A '}],album:{name:{private:'no'}}}}
 ]}));
 assert.deepEqual(spotify.tracks,[{id:'valid',artist:'A',title:'B'}]);
});

test('native gateway discards the library when access is revoked during provider retrieval',async t=>{
 const {handle}=require('../gateway/server.cjs');
 let verified=true;
 t.mock.method(globalThis,'fetch',async(url)=>{
  const u=String(url);
  if(u.includes('/auth/v1/user'))return ok({id:'user'});
  if(u.includes('wavia_access_status'))return ok({age_status:verified?'verified':'revoked',plan:'free',radar_enabled:false});
  if(u.includes('oauth2'))return ok({access_token:'fixture'});
  verified=false;
  return ok({items:[{id:'private-track',snippet:{categoryId:'10',title:'A - B'}}]});
 });
 async function call(url,method='POST',ticket){
  const res={setHeader(){},writeHead(status){this.statusCode=status},end(body){if(body)this.body=JSON.parse(body)}};
  await handle({url,method,headers:{authorization:'Bearer user','x-ticket':ticket}},res);return res;
 }
 const {state,ticket}=(await call('/start?provider=youtube')).body;
 assert.equal((await call('/callback?state='+state+'&code=abc','GET')).statusCode,302);
 const result=await call('/collect?state='+state,'POST',ticket);
 assert.equal(result.statusCode,403);
 assert.deepEqual(result.body,{code:'age_verification_required'});
 assert.equal((await call('/collect?state='+state,'POST',ticket)).statusCode,410);
});

test('duplicate recordings merge genre evidence without multiplying votes or depending on order',()=>{
 const duplicate={mbid:'R1',state:'matched',provider:'lastfm',genres:[]};
 const tracks=[duplicate,{...duplicate,provider:'apple',genres:['Forró','forro']},{...duplicate,mbid:'r2',genres:['jazz']}];
 assert.deepEqual(suggestedStyles(tracks),suggestedStyles([...tracks].reverse()));
 assert.equal(suggestedStyles(tracks).length,2);
 const me={profile:{genres:['Forró']}};
 assert.deepEqual(sessionTaste(me,{manual:['forro','Jazz',null]}).profile.genres,['Forró','jazz']);
 assert.deepEqual(me.profile.genres,['Forró']);
});

test('event sorting handles unknown distances and invalid ranks deterministically without mutating source',()=>{
 const {orderEvents}=require('../src/streaming/recommendations');
 const rows=[{id:'a',title:'A',starts_at:'2027-01-01',rank:NaN},{id:'b',title:'B',starts_at:'2027-01-02',rank:50,distanceKm:10},{id:'c',title:'C',starts_at:'2027-01-03',rank:10,distanceKm:2}];
 assert.deepEqual(orderEvents(rows).map(x=>x.id),['b','c','a']);
 assert.deepEqual(orderEvents(rows,'nearby').map(x=>x.id),['c','b','a']);
 assert.deepEqual(orderEvents(rows,'upcoming').map(x=>x.id),['a','b','c']);
 assert.deepEqual(rows.map(x=>x.id),['a','b','c']);
});
