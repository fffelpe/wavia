// Session suggestions use only matched recordings, never a provider's play counts.
const {key}=require('./resolve');
const sources=new Set(['lastfm','apple']);
function suggestedStyles(tracks){
 const counts=new Map(), seen=new Set();
 for(const t of tracks||[]){
  if(!sources.has(t?.provider)||t.state!=='matched'||!t.mbid||seen.has(t.mbid)||!Array.isArray(t.genres))continue;
  seen.add(t.mbid);
  const styles=[...new Set(t.genres.map(key).filter(s=>s&&s.length<=60))].slice(0,5);
  for(const name of styles)counts.set(name,(counts.get(name)||0)+1/styles.length);
 }
 return [...counts].sort((a,b)=>b[1]-a[1]||a[0].localeCompare(b[0])).slice(0,6).map(([name])=>name);
}
function sessionTaste(me,choices){
 const base=me?.profile?.genres||[];
 const picked=[...new Set(Object.values(choices||{}).flat().map(key).filter(Boolean))];
 if(!picked.length||!me?.profile)return me;
 return {...me,profile:{...me.profile,genres:[...new Set([...base,...picked])]}};
}
module.exports={suggestedStyles,sessionTaste};
