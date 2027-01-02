const {venuePosition}=require('./geo-engine');
const {similarShows,key,uniqueLabels,preferences,eventAffinity,orderEvents}=require('./recommendations');
function layout(width,fontScale=1){
 const compact=width<380 || fontScale>1.25;
 return {padding:compact?12:width>=768?32:18,gap:compact?12:16,maxWidth:width>=900?840:680};
}
function eventList(events,city,query,favorites,genres,sort='recommended',reference=null){
 const prefs=preferences(favorites,genres);
 const cityKey=key(city),queryKey=key(query);
 const seen=new Map();
 const arr=v=>Array.isArray(v)?v:[];
 const safeLink=v=>{
  if(typeof v!=='string'||!/^https:\/\//i.test(v))return false;
  try{const u=new URL(v);return !!u.hostname&&!u.username&&!u.password&&!u.port}catch{return false}
 };
 const finiteKm=v=>typeof v==='number'&&Number.isFinite(v)&&v>=0;
 for(const e of arr(events)){
  if(!key(e?.title)||!safeLink(e.source_url)||!key(e.city)||typeof e.starts_at!=='string'||!Number.isFinite(Date.parse(e.starts_at)))continue;
  if(cityKey&&key(e.city)!==cityKey)continue;
  // Keep local venue times separate from UTC timestamps without a known time zone.
  const start=/(?:Z|[+-]\d\d:\d\d)$/i.test(e.starts_at)?new Date(e.starts_at).toISOString():e.starts_at;
  // Do not merge two venues if a supplier omitted the venue entirely.
  const venue=key(e.venue);
  const id=JSON.stringify([key(e.title),key(e.city),venue||[e.provider,e.id||e.source_url],start,!!e.dateOnly]);
  const prev=seen.get(id);
  const artists=uniqueLabels([...arr(prev?.artists),...arr(e.artists)]);
  const genres=uniqueLabels([...arr(prev?.genres),...arr(e.genres)]);
  const sourceReasons=uniqueLabels([...arr(prev?.sourceReasons),...arr(e.sourceReasons??e.reasons)]);
  const tags=uniqueLabels([...artists,...genres,...sourceReasons]);
  const offers=[...arr(prev?.offers)];
  for(const offer of [...arr(e.offers),{name:e.provider||'Comunidade',url:e.source_url}]){
   if(safeLink(offer?.url)&&!offers.some(o=>o.url===offer.url))offers.push({name:offer.name||'Comunidade',url:offer.url});
  }
  const distanceKm=finiteKm(prev?.distanceKm)?prev.distanceKm:finiteKm(e.distanceKm)?e.distanceKm:null;
  seen.set(id,{...(prev||e),venuePosition:venuePosition(prev)||venuePosition(e),distanceKm,artists,genres,sourceReasons,tags,offers});
 }
 const rows=[...seen.values()].filter(e=>key([e.title,e.city,e.venue,...e.tags].join(' ')).includes(queryKey))
  .map(e=>({...e,...eventAffinity(e,prefs)}));
 return reference?similarShows(rows,reference,sort):orderEvents(rows,sort);
}
function mapsLink(e){
 const p=venuePosition(e);
 return 'https://www.google.com/maps/search/?api=1&query='+encodeURIComponent(p?p.lat+','+p.lon:[e.venue,e.city,'Brasil'].filter(Boolean).join(', '));
}
function palette(genres){
 const g=genres.map(key);
 if(g.some(x=>/house|techno|eletronica/.test(x)))return ['#141038','#302064','#071e3b'];
 if(g.some(x=>/jazz|soul/.test(x)))return ['#25132b','#512138','#261621'];
 if(g.some(x=>/rock|metal/.test(x)))return ['#17151e','#441932','#161622'];
 return ['#1a0a36','#280d4f','#151030'];
}
module.exports={layout,eventList,mapsLink,palette};
