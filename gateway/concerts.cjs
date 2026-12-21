// Only a city is sent to the provider. Ranking stays on the device.
const cache=new Map();
async function concerts(city,apiKey,request=fetch){
 if(typeof city!=='string'||!/^\p{L}[\p{L}\p{M} .'-]{1,69}$/u.test(city))throw Error('city');
 const key=city.toLowerCase();
 const hit=cache.get(key);
 if(hit&&hit.until>Date.now())return hit.rows;
 const url=new URL('https://app.ticketmaster.com/discovery/v2/events.json');
 url.search=new URLSearchParams({apikey:apiKey,city,countryCode:'BR',classificationName:'music',sort:'date,asc',size:'50'}).toString();
 const r=await request(url,{redirect:'error',signal:AbortSignal.timeout(8000)});
 if(!r.ok)throw Error('events');
 const data=await r.json();
 if(!data.page&&!data._embedded)throw Error('format');
 const rows=(data._embedded?.events||[]).flatMap(e=>{
  const venue=e._embedded?.venues?.[0];
  const date=e.dates?.start;
  if(!date?.localDate||!e.name||!venue?.city?.name||!e.url||e.dates?.status?.code==='cancelled')return [];
  let link;
  try{link=new URL(e.url)}catch{return []}
  if(link.protocol!=='https:'||!/(^|\.)ticketmaster\.com(\.br)?$/.test(link.hostname))return [];
  return [{id:'tm-'+e.id,title:e.name,source_url:link.href,venue:venue.name,city:venue.city.name,
   starts_at:date.localDate+'T'+(date.localTime||'00:00:00'),dateOnly:!date.localTime,
   artists:(e._embedded?.attractions||[]).map(a=>a.name),
   genres:(e.classifications||[]).flatMap(c=>[c.genre?.name,c.subGenre?.name]).filter(Boolean)}];
 });
 if(cache.size>=100)cache.delete(cache.keys().next().value);
 cache.set(key,{rows,until:Date.now()+300000});
 return rows;
}
module.exports={concerts};
