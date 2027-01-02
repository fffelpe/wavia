// WAVIA real client ranking, bundled without dependencies.
(function(){const modules={"./area":function(module,exports,require){
const radii = [5,10,25,50];
function point(lat,lon) {
  if (![lat,lon].every(x => typeof x === 'number' || (typeof x === 'string' && /^-?\d+(?:\.\d+)?$/.test(x.trim())))) return null;
  lat = Number(lat); lon = Number(lon);
  if (!(lat >= -34 && lat <= 6 && lon >= -74 && lon <= -28)) return null;
  return {lat,lon};
}
function area(lat,lon,km) {
  const p = point(lat,lon);
  if (!p || !radii.includes(km)) return null;
  return {lat:+p.lat.toFixed(2),lon:+p.lon.toFixed(2),km};
}
// The mobile client rounds before transmission. Reject unexpected precision at ingress.
function parseArea(header) {
  if (typeof header !== 'string' || !/^-?\d{1,2}(?:\.\d{1,2})?,-\d{1,2}(?:\.\d{1,2})?,(?:5|10|25|50)$/.test(header)) return null;
  const [lat,lon,km] = header.split(',');
  return area(lat,lon,Number(km));
}
function distance(a,b) {
  const rad = Math.PI/180;
  const h = Math.sin((a.lat-b.lat)*rad/2)**2 +
    Math.cos(a.lat*rad)*Math.cos(b.lat*rad)*Math.sin((a.lon-b.lon)*rad/2)**2;
  return 12742*Math.asin(Math.sqrt(Math.min(1,h)));
}
async function locate(cep,km,signal,request=fetch) {
  if (signal?.aborted) throw Error('cancelled');
  if (!radii.includes(km) || !/^\d{5}-?\d{3}$/.test(cep)) throw Error('cep');
  const response = await request('https://brasilapi.com.br/api/cep/v2/'+cep.replace('-',''),{signal,credentials:'omit',redirect:'error',cache:'no-store'});
  if (!response.ok) throw Error('cep');
  const data = await response.json();
  if (signal?.aborted) throw Error('cancelled');
  const coords = data?.location?.coordinates;
  const origin = area(coords?.latitude,coords?.longitude,km);
  if (!origin || typeof data.city !== 'string' || !data.city.trim()) throw Error('cep');
  return {origin,city:data.city};
}
module.exports = {radii,area,parseArea,point,distance,locate};

},
"./geo-engine":function(module,exports,require){
// Only approximate search coordinates leave the device. No location history.
const {area,point,radii}=require('./area');
function cancelled(signal){if(signal?.aborted)throw Error('cancelled')}
async function readPosition(location,signal,maxAccuracy){
 cancelled(signal);
 const permission=await location.requestForegroundPermissionsAsync();
 cancelled(signal);
 if(permission.status!=='granted')throw Error('permission');
 if(!await location.hasServicesEnabledAsync())throw Error('services');
 cancelled(signal);
 const current=await location.getCurrentPositionAsync({accuracy:location.Accuracy.Balanced});
 cancelled(signal);
 const p=point(current?.coords?.latitude,current?.coords?.longitude);
 if(!p)throw Error('region');
 const {accuracy}=current.coords;
 if(!Number.isFinite(accuracy)||accuracy<0||accuracy>maxAccuracy)throw Error('accuracy');
 if(!Number.isFinite(current.timestamp))throw Error('stale');
 const age=Date.now()-current.timestamp;
 if(age>120000||age< -30000)throw Error('stale');
 return p;
}
async function locateDevice(location,km,signal){
 if(!radii.includes(km))throw Error('region');
 const p=await readPosition(location,signal,Math.min(5000,km*500));
 const origin=area(p.lat,p.lon,km);
 if(!origin)throw Error('region');
 return {origin,city:''};
}
// Fixed 0.25-degree cells (~25 km in Brazil). Raw GPS never leaves this helper.
function regionCell(lat,lon){
 const p=point(lat,lon);
 return p?{latCell:Math.floor(p.lat*4),lonCell:Math.floor(p.lon*4)}:null;
}
async function locateRegion(location,signal){
 const p=await readPosition(location,signal,5000);
 return regionCell(p.lat,p.lon);
}
function venuePosition(event){
 const p=event?.venuePosition;
 return p&&point(p.lat,p.lon)||null;
}
// Public event coordinates only; never a user's location.
function venuePins(events,fromPlaces=false){
 return events.flatMap(e=>{
  const p=venuePosition(e);
  return p?[{id:String(e.id),...(fromPlaces?{placeId:e.id}:{}),title:e.title,venue:e.venue,latitude:p.lat,longitude:p.lon}]:[];
 }).slice(0,100);
}
function pinRegion(pins){
 if(!pins.length)return null;
 const lat=pins.map(p=>p.latitude),lon=pins.map(p=>p.longitude);
 const bottom=Math.min(...lat),top=Math.max(...lat),left=Math.min(...lon),right=Math.max(...lon);
 return {latitude:(top+bottom)/2,longitude:(right+left)/2,
  latitudeDelta:Math.max(0.025,(top-bottom)*1.35),longitudeDelta:Math.max(0.025,(right-left)*1.35)};
}
function directionsLink(event){
 const p=venuePosition(event);
 const destination=p?p.lat+','+p.lon:[event.venue,event.city,'Brasil'].filter(Boolean).join(', ');
 return 'https://www.google.com/maps/dir/?api=1&destination='+encodeURIComponent(destination);
}
module.exports={locateDevice,locateRegion,regionCell,venuePosition,venuePins,pinRegion,directionsLink};

},
"./recommendations":function(module,exports,require){
// Recommendations use explicit favorites. No listening-history inference, location history or telemetry.
const key=value=>typeof value==='string'?value.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().trim().replace(/\s+/g,' '):'';
const families={
 House:['house','deep house','soulful house','tech house','progressive house','afro house','acid house','classic house','funky house','melodic house'],
 Techno:['techno','deep techno','minimal techno','melodic techno','acid techno','dub techno','detroit techno','hard techno'],
 Jazz:['jazz','bebop','smooth jazz','cool jazz','jazz fusion','nu jazz'],
 Rock:['rock','hard rock','indie rock','classic rock','alternative rock','progressive rock','punk rock'],
 Soul:['soul','neo soul','soul music','rhythm and blues','r&b'],
 'Hip-hop':['hip-hop','hip hop','rap','trap','boom bap'],
 Samba:['samba','samba rock','samba de roda','pagode'],
 'Música brasileira':['mpb','musica popular brasileira','bossa nova','tropicalia']
};
const familyByGenre=new Map(Object.entries(families).flatMap(([family,genres])=>genres.map(genre=>[genre,family])));
function uniqueLabels(values){
 const entries=new Map();
 for(const value of values||[]){const k=key(value);if(k&&!entries.has(k))entries.set(k,value.trim());}
 return [...entries.values()];
}
const list=value=>Array.isArray(value)?value:[];
function preferences(favorites=[],genres=[]){
 const fav=list(favorites);
 const artists=new Set(fav.filter(f=>f?.kind==='artist').map(f=>key(f.label)).filter(Boolean));
 const genresSet=new Set([...list(genres),...fav.filter(f=>f?.kind==='genre').map(f=>f.label)].map(key).filter(Boolean));
 const styles=new Set([...genresSet].map(g=>familyByGenre.get(g)).filter(Boolean));
 return {artists,genres:genresSet,styles};
}
function eventAffinity(event,prefs){
 const artists=uniqueLabels(list(event.artists)).filter(a=>prefs.artists.has(key(a)));
 const genres=uniqueLabels(list(event.genres)).filter(g=>prefs.genres.has(key(g)));
 const exactFamilies=new Set(genres.map(g=>familyByGenre.get(key(g))).filter(Boolean));
 const styles=[...new Set(list(event.genres).map(g=>familyByGenre.get(key(g))).filter(f=>f&&prefs.styles.has(f)&&!exactFamilies.has(f)))];
 // Legacy community RPC reasons have no artist/genre type. Do not give them the strongest rank.
 const legacy=uniqueLabels(list(event.sourceReasons)).filter(r=>prefs.artists.has(key(r))||prefs.genres.has(key(r)))
  .filter(r=>![...artists,...genres].some(x=>key(x)===key(r)));
 const reasons=[...artists.map(a=>'Artista favorito: '+a),...genres.map(g=>'Gênero favorito: '+g),
  ...styles.map(s=>'Estilo relacionado: '+s),...legacy.map(r=>'Gosto em comum: '+r)].slice(0,6);
 // Exact artist always outranks genre-only (max 54); exact genre outranks family-only (max 19).
 const base=artists.length?80+Math.min(10,artists.length*2)+Math.min(9,genres.length*3):
  genres.length?40+Math.min(14,genres.length*3):styles.length?15+Math.min(4,styles.length):legacy.length?5:0;
 // Break ties with independent genre families, never with duplicates or untyped tags.
 const rank=base+(artists.length||genres.length?Math.min(4,styles.length)/10:0);
 return {rank,reasons};
}
// A temporary, explicit reference. Never infer similarity from the venue or city.
function similarShows(rows,reference,sort='recommended'){
 const prefs=preferences(list(reference.artists).map(label=>({kind:'artist',label})),reference.genres);
 const matches=[];
 for(const row of rows){
  if(row.starts_at===reference.starts_at && !!row.dateOnly===!!reference.dateOnly &&
     ['title','city','venue'].every(k=>key(row[k])===key(reference[k])))continue;
  const match=eventAffinity({artists:row.artists,genres:row.genres},prefs);
  if(!match.rank)continue;
  const reasons=match.reasons.map(r=>r.replace(/^Artista favorito:/,'Mesmo artista:').replace(/^Gênero favorito:/,'Mesmo gênero:'));
  // A profile match breaks ties within the same similarity score.
  matches.push({...row,reasons,rank:match.rank*1000+(row.rank||0)});
 }
 return orderEvents(matches,sort);
}
const km=row=>typeof row.distanceKm==='number'&&Number.isFinite(row.distanceKm)&&row.distanceKm>=0?row.distanceKm:Infinity;
// Precompute normalized title/venue and numeric keys once per item, rather than
// normalizing repeatedly in the sort comparator. Keep source rows immutable.
function orderEvents(rows,sort='recommended'){
 const entries=rows.map((row,index)=>({row,index,distance:km(row),
  date:typeof row.starts_at==='string'?row.starts_at:'\uffff',
  rank:Number.isFinite(row.rank)?row.rank:0,title:key(row.title),venue:key(row.venue),id:String(row.id||'')}));
 const byDistance=(a,b)=>a.distance===b.distance?0:a.distance-b.distance;
 const byDate=(a,b)=>a.date.localeCompare(b.date);
 return entries.sort((a,b)=>{
  const stable=()=>byDate(a,b)||a.title.localeCompare(b.title)||a.venue.localeCompare(b.venue)||a.id.localeCompare(b.id)||a.index-b.index;
  return sort==='nearby'?byDistance(a,b)||b.rank-a.rank||stable():
   sort==='upcoming'?byDate(a,b)||b.rank-a.rank||byDistance(a,b)||stable():
   b.rank-a.rank||byDistance(a,b)||stable();
 }).map(x=>x.row);
}
module.exports={similarShows,key,families,familyByGenre,uniqueLabels,preferences,eventAffinity,orderEvents};

},
"./mobile":function(module,exports,require){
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

}};const cache={};function require(id){id=id.replace(/\.js$/,"");if(!modules[id])throw Error("Unknown module");if(!cache[id]){const module={exports:{}};cache[id]=module;modules[id](module,module.exports,require)}return cache[id].exports}window.WaviaEngine=Object.freeze({...require("./mobile"),...require("./recommendations")})})();
