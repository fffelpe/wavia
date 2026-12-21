const {point,distance}=require('../src/streaming/area');
const {venueCategory}=require('../src/streaming/places');
const {validCity}=require('./concerts.cjs');
const endpoint='https://places.googleapis.com/v1/places:searchText';
const fieldMask='places.id,places.displayName,places.formattedAddress,places.addressComponents,places.location,places.attributions';
const normalize=s=>String(s||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().trim();
function rectangle(origin){
 const dy=origin.km/110;
 const dx=origin.km/(110*Math.cos(origin.lat*Math.PI/180));
 return {low:{latitude:origin.lat-dy,longitude:origin.lon-dx},high:{latitude:origin.lat+dy,longitude:origin.lon+dx}};
}
function text(value,max){return typeof value==='string'&&value.trim()?value.trim().slice(0,max):null}
function safeUrl(s){
 try{const u=new URL(s);return u.protocol==='https:'&&!u.username&&!u.password?u.href:null}catch{return null}
}
function normalizePlace(p,city,origin){
 const id=text(p?.id,200),name=text(p?.displayName?.text,200),address=text(p?.formattedAddress,400);
 const pos=point(p?.location?.latitude,p?.location?.longitude);
 const components=Array.isArray(p?.addressComponents)?p.addressComponents:[];
 const country=components.find(x=>x?.types?.includes('country'));
 if(!id||!name||!address||!pos||country?.shortText!=='BR')return null;
 if(!origin&&!components.some(x=>x?.types?.some(t=>['locality','administrative_area_level_2'].includes(t))&&normalize(x.longText)===normalize(city)))return null;
 const d=origin?distance(origin,pos):null;
 if(d!==null&&d>origin.km)return null;
 const attributions=(Array.isArray(p.attributions)?p.attributions:[]).flatMap(a=>{
  const provider=text(a?.provider,200);
  return provider?[{provider,url:safeUrl(a.providerUri)}]:[];
 });
 return {id,name,address,venuePosition:pos,distanceKm:d===null?null:+d.toFixed(1),attributions};
}
async function discoverPlaces({city,origin,category},apiKey,request=fetch){
 const c=venueCategory(category);
 if(!c||(!origin&&!validCity(city)))throw Error('invalid places query');
 const body={textQuery:origin?c.query:c.query+' em '+city+', Brasil',
  languageCode:'pt-BR',regionCode:'BR',includedType:c.type,strictTypeFiltering:true,pageSize:10};
 if(origin)body.locationRestriction={rectangle:rectangle(origin)};
 const response=await request(endpoint,{method:'POST',redirect:'error',signal:AbortSignal.timeout(8000),
  headers:{'Content-Type':'application/json','X-Goog-Api-Key':apiKey,'X-Goog-FieldMask':fieldMask},body:JSON.stringify(body)});
 if(!response.ok)throw Error('places unavailable');
 const data=await response.json();
 if(data.places!==undefined&&!Array.isArray(data.places))throw Error('places format');
 const unique=new Map();
 for(const p of (data.places||[]).slice(0,20)){
  const row=normalizePlace(p,city,origin);
  if(row&&!unique.has(row.id))unique.set(row.id,row);
 }
 const places=[...unique.values()];
 return {places:origin?places.sort((a,b)=>a.distanceKm-b.distanceKm):places};
}
module.exports={discoverPlaces,rectangle,normalizePlace};
