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
 Object.assign(process.env,{STREAM_ORIGIN:'https://example.org',YOUTUBE_CLIENT_ID:'id',YOUTUBE_CLIENT_SECRET:'secret'});
 const {handle}=require('../gateway/server.cjs');
 const original=global.fetch;
 global.fetch=async url=>String(url).includes('supabase.co')?ok({id:'user'}):String(url).includes('oauth2')?ok({access_token:'token'}):ok({items:[]});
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
  assert.equal((await call(path,'POST',ticket)).statusCode,200);
  assert.equal((await call(path,'POST',ticket)).statusCode,410);
 }finally{global.fetch=original}
});
