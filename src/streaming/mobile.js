const {venuePosition}=require('./geo-engine');
function layout(width,fontScale=1){
 const compact=width<380 || fontScale>1.25;
 return {padding:compact?12:width>=768?32:18,gap:compact?12:16,maxWidth:width>=900?840:680};
}
function key(s){return (s||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().trim()}
function eventList(events,city,query,favorites,genres){
 const tastes=new Set([...genres,...favorites.filter(x=>x.kind==='artist').map(x=>x.label)].map(key).filter(Boolean));
 const seen=new Map();
 for(const e of events){
  if(!e?.title || !/^https:\/\//i.test(e.source_url)||!e.city||!e.starts_at)continue;
  if(city&&key(e.city)!==key(city))continue;
  const id=[key(e.title),key(e.city),key(e.venue),e.starts_at].join('|');
  const prev=seen.get(id);
  const tags=[...new Set([...(prev?.tags||[]),...(e.artists||[]),...(e.genres||[]),...(e.reasons||[])].filter(Boolean))];
  const offers=prev?.offers||[];
  if(!offers.some(o=>o.url===e.source_url))offers.push({name:e.provider||'Comunidade',url:e.source_url});
  const reasons=tags.filter(t=>tastes.has(key(t)));
  seen.set(id,{...(prev||e),venuePosition:venuePosition(prev)||venuePosition(e),tags,offers,reasons,rank:reasons.length});
 }
 return [...seen.values()].filter(e=>key([e.title,e.city,e.venue,...e.tags].join(' ')).includes(key(query)))
  .sort((a,b)=>b.rank-a.rank||(a.distanceKm??Infinity)-(b.distanceKm??Infinity)||a.starts_at.localeCompare(b.starts_at));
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
