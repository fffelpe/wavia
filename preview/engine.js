// WAVIA real client ranking, bundled without dependencies.
(function(){const modules={"./area":function(module,exports,require){
const radii = [5,10,25,50];
function point(lat,lon) {
  if (![lat,lon].every(x => typeof x === 'number' || (typeof x === 'string' && x.trim()))) return null;
  lat = Number(lat); lon = Number(lon);
  if (!(lat >= -34 && lat <= 6 && lon >= -74 && lon <= -28)) return null;
  return {lat,lon};
}
function area(lat,lon,km) {
  const p = point(lat,lon);
  if (!p || !radii.includes(km)) return null;
  return {lat:+p.lat.toFixed(2),lon:+p.lon.toFixed(2),km};
}
function distance(a,b) {
  const rad = Math.PI/180;
  const h = Math.sin((a.lat-b.lat)*rad/2)**2 +
    Math.cos(a.lat*rad)*Math.cos(b.lat*rad)*Math.sin((a.lon-b.lon)*rad/2)**2;
  return 12742*Math.asin(Math.sqrt(Math.min(1,h)));
}
async function locate(cep,km,signal,request=fetch) {
  if (!/^\d{5}-?\d{3}$/.test(cep)) throw Error('cep');
  const response = await request('https://brasilapi.com.br/api/cep/v2/'+cep.replace('-',''),{signal,credentials:'omit'});
  if (!response.ok) throw Error('cep');
  const data = await response.json();
  const coords = data.location?.coordinates;
  const origin = area(coords?.latitude,coords?.longitude,km);
  if (!origin || !data.city) throw Error('cep');
  return {origin,city:data.city};
}
module.exports = {radii,area,point,distance,locate};

},
"./geo-engine":function(module,exports,require){
// Only approximate search coordinates leave the device. No location history.
const {area,point}=require('./area');
function cancelled(signal){if(signal?.aborted)throw Error('cancelled')}
async function readPosition(location,signal){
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
 return p;
}
async function locateDevice(location,km,signal){
 const p=await readPosition(location,signal);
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
 const p=await readPosition(location,signal);
 return regionCell(p.lat,p.lon);
}
function venuePosition(event){
 const p=event?.venuePosition;
 return p&&point(p.lat,p.lon)||null;
}
// Public event coordinates only; never a user's location.
function venuePins(events){
 return events.flatMap(e=>{
  const p=venuePosition(e);
  return p?[{id:String(e.id),title:e.title,venue:e.venue,latitude:p.lat,longitude:p.lon}]:[];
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
 const rank=artists.length?80+Math.min(10,artists.length*2)+Math.min(9,genres.length*3):
  genres.length?40+Math.min(14,genres.length*3):styles.length?15+Math.min(4,styles.length):legacy.length?5:0;
 return {rank,reasons};
}
const km=row=>typeof row.distanceKm==='number'&&Number.isFinite(row.distanceKm)&&row.distanceKm>=0?row.distanceKm:Infinity;
const byDistance=(a,b)=>km(a)===km(b)?0:km(a)-km(b);
const byDate=(a,b)=>a.starts_at.localeCompare(b.starts_at);
function orderEvents(rows,sort='recommended'){
 return [...rows].sort((a,b)=>{
  const stable=()=>byDate(a,b)||key(a.title).localeCompare(key(b.title))||key(a.venue).localeCompare(key(b.venue))||String(a.id||'').localeCompare(String(b.id||''));
  return sort==='nearby'?byDistance(a,b)||b.rank-a.rank||stable():
   sort==='upcoming'?byDate(a,b)||b.rank-a.rank||byDistance(a,b)||stable():
   b.rank-a.rank||byDistance(a,b)||stable();
 });
}
module.exports={key,families,familyByGenre,uniqueLabels,preferences,eventAffinity,orderEvents};

},
"./mobile":function(module,exports,require){
const {venuePosition}=require('./geo-engine');
const {key,uniqueLabels,preferences,eventAffinity,orderEvents}=require('./recommendations');
function layout(width,fontScale=1){
 const compact=width<380 || fontScale>1.25;
 return {padding:compact?12:width>=768?32:18,gap:compact?12:16,maxWidth:width>=900?840:680};
}
function eventList(events,city,query,favorites,genres,sort='recommended'){
 const prefs=preferences(favorites,genres);
 const seen=new Map();
 const arr=v=>Array.isArray(v)?v:[];
 const safeLink=v=>typeof v==='string'&&/^https:\/\//i.test(v);
 const finiteKm=v=>typeof v==='number'&&Number.isFinite(v)&&v>=0;
 for(const e of arr(events)){
  if(!key(e?.title)||!safeLink(e.source_url)||!key(e.city)||typeof e.starts_at!=='string'||!Number.isFinite(Date.parse(e.starts_at)))continue;
  if(city&&key(e.city)!==key(city))continue;
  const id=[key(e.title),key(e.city),key(e.venue),e.starts_at].join('|');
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
 const rows=[...seen.values()].filter(e=>key([e.title,e.city,e.venue,...e.tags].join(' ')).includes(key(query)))
  .map(e=>({...e,...eventAffinity(e,prefs)}));
 return orderEvents(rows,sort);
}
function mapsLink(e){
 return 'https://www.google.com/maps/search/?api=1&query='+encodeURIComponent([e.venue,e.city,'Brasil'].filter(Boolean).join(', '));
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
