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
