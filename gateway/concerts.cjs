const {point,distance}=require('../src/streaming/area.js');
const cache=new Map();
const domains={Ticketmaster:'ticketmaster.com.br',Eventim:'eventim.com.br','Ingresso.com':'ingresso.com'};
const key=s=>s.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().trim();
const names=arr=>Array.isArray(arr)?arr.filter(x=>typeof x==='string'&&x.trim()).slice(0,30):[];

function geohash({lat,lon}) {
 const range=[[-180,180],[-90,90]];
 let value=0,hash='';
 for(let i=0;i<35;i++){
  const axis=i%2;
  const mid=(range[axis][0]+range[axis][1])/2;
  const bit=Number((axis?lat:lon)>=mid);
  range[axis][1-bit]=mid;
  value=value*2+bit;
  if(i%5===4){hash+='0123456789bcdefghjkmnpqrstuvwxyz'[value];value=0}
 }
 return hash;
}
function eventLink(provider,url) {
 let link;
 try{link=new URL(url)}catch{return}
 if(link.protocol!=='https:'||link.username||link.password||link.port)return;
 const allowed=[domains[provider]];
 if(provider==='Ticketmaster')allowed.push('ticketmaster.com');
 if(allowed.some(domain=>link.hostname===domain||link.hostname.endsWith('.'+domain)))return link.href;
}
function normalize(provider,e){
 const source_url=eventLink(provider,e?.url);
 if(!source_url || !e.id || typeof e.title!=='string' || !e.title.trim() ||
    typeof e.city!=='string' || !e.city.trim() || !/^\d{4}-\d\d-\d\d$/.test(e.date) ||
    !Number.isFinite(Date.parse(e.date)) || new Date(e.date).toISOString().slice(0,10)!==e.date ||
    (e.time && !/^(?:[01]\d|2[0-3]):[0-5]\d(?::[0-5]\d)?$/.test(e.time)))return [];
 const starts_at=e.date+'T'+(e.time?.length===5?e.time+':00':e.time||'00:00:00');
 const id=({Ticketmaster:'tm-',Eventim:'ev-','Ingresso.com':'ig-'})[provider]+e.id;
 return [{id,provider,title:e.title.trim(),source_url,venue:typeof e.venue==='string'?e.venue.trim():'',
  city:e.city.trim(),starts_at,dateOnly:!e.time,artists:names(e.artists),genres:names(e.genres),
  position:point(e.lat,e.lon)}];
}
async function cached(key,load){
 const hit=cache.get(key);
 if(hit&&hit.until>Date.now())return hit.rows;
 const rows=await load();
 if(cache.size>=100)cache.delete(cache.keys().next().value);
 cache.set(key,{rows,until:Date.now()+300000});
 return rows;
}
async function concerts(city,apiKey,request=fetch,origin=null){
 if(!origin&&!validCity(city))throw Error('city');
 const filter=origin?{geoPoint:geohash(origin),radius:String(origin.km+1),unit:'km'}:{city};
 const load=async()=>{
  const url=new URL('https://app.ticketmaster.com/discovery/v2/events.json');
  url.search=new URLSearchParams({apikey:apiKey,...filter,countryCode:'BR',classificationName:'music',sort:'date,asc',size:'100'}).toString();
  const r=await request(url,{redirect:'error',signal:AbortSignal.timeout(8000)});
  if(!r.ok)throw Error('events');
  const data=await r.json();
  if(!data.page&&!data._embedded)throw Error('format');
  return (data._embedded?.events||[]).flatMap(e=>{
   const venue=e?._embedded?.venues?.[0];
   const date=e?.dates?.start;
   if(!venue||!date||date.dateTBD||date.dateTBA||['cancelled','canceled','postponed'].includes(e.dates.status?.code))return [];
   return normalize('Ticketmaster',{id:e.id,title:e.name,url:e.url,venue:venue.name,city:venue.city?.name,
    lat:venue.location?.latitude,lon:venue.location?.longitude,date:date.localDate,time:date.timeTBA?null:date.localTime,
    artists:(e._embedded.attractions||[]).map(a=>a?.name),
    genres:(e.classifications||[]).flatMap(c=>[c?.genre?.name,c?.subGenre?.name])});
  });
 };
 // A radius search contains a user-derived geohash. Never use it as a cache key.
 return origin?load():cached('tm:'+JSON.stringify(filter),load);
}
// WAVIA import contract for licensed catalogs. No location or user token goes to these feeds.
async function catalog(provider,endpoint,token,request){
 return cached(provider+':'+endpoint,async()=>{
  const url=new URL(endpoint);
  if(url.protocol!=='https:'||url.username||url.password)throw Error('feed');
  const headers=token?{Authorization:'Bearer '+token}:{};
  const res=await request(url,{headers,redirect:'error',signal:AbortSignal.timeout(8000)});
  if(!res.ok)throw Error('feed');
  const data=await res.json();
  if(!Array.isArray(data.events)||data.events.length>10000)throw Error('format');
  return data.events.flatMap(e=>e?.category==='music'&&e.status==='scheduled'&&e.country==='BR'?normalize(provider,e):[]);
 });
}
function validCity(s){return typeof s==='string'&&/^\p{L}[\p{L}\p{M} .'-]{1,69}$/u.test(s)}
async function discover(city,origin,env,request=fetch,now=new Date()){
 if(!origin&&!validCity(city))throw Error('city');
 const sources=[
  ['Ticketmaster',env.TICKETMASTER_API_KEY,()=>concerts(city,env.TICKETMASTER_API_KEY,request,origin)],
  ['Eventim',env.EVENTIM_FEED_URL,()=>catalog('Eventim',env.EVENTIM_FEED_URL,env.EVENTIM_FEED_TOKEN,request)],
  ['Ingresso.com',env.INGRESSO_FEED_URL,()=>catalog('Ingresso.com',env.INGRESSO_FEED_URL,env.INGRESSO_FEED_TOKEN,request)]
 ];
 const today=new Date(+now-5*3600000).toISOString().slice(0,10);
 const results=await Promise.all(sources.map(async ([provider,enabled,load])=>{
  if(!enabled)return {provider,status:'disabled',rows:[]};
  try{
   const rows=(await load()).flatMap(({position,...row})=>{
    if(row.starts_at.slice(0,10)<today)return [];
    const publicRow=position?{...row,venuePosition:position}:row;
    if(!origin)return key(row.city)===key(city)?[publicRow]:[];
    if(!position)return [];
    const km=distance(origin,position);
    return km<=origin.km?[{...publicRow,distanceKm:+km.toFixed(1)}]:[];
   }).sort((a,b)=>a.starts_at.localeCompare(b.starts_at)).slice(0,100);
   return {provider,status:'ok',rows};
  }catch{return {provider,status:'error',rows:[]}}
 }));
 return {events:results.flatMap(r=>r.rows),sources:results.map(({provider,status})=>({provider,status}))};
}
module.exports={concerts,discover,validCity,geohash};
