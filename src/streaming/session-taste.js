// Session suggestions use only matched recordings, never a provider's play counts.
const {key}=require('./resolve');
const {key:styleKey}=require('./recommendations');
const sources=new Set(['lastfm','apple']);
const list=value=>Array.isArray(value)?value:[];
function suggestedStyles(tracks){
 const recordings=new Map(),counts=new Map();
 for(const t of list(tracks)){
  if(!sources.has(t?.provider)||t.state!=='matched'||typeof t.mbid!=='string'||!t.mbid.trim())continue;
  const id=t.mbid.trim().toLowerCase();
  const styles=recordings.get(id)||new Map();
  for(const genre of list(t.genres)){
   const name=key(genre),canonical=styleKey(name);
   if(!canonical||name.length>60)continue;
   const previous=styles.get(canonical);
   if(!previous||name.localeCompare(previous)<0)styles.set(canonical,name);
  }
  if(styles.size)recordings.set(id,styles);
 }
 // Merge metadata for the same recording before distributing its single vote.
 for(const styles of recordings.values()){
  const names=[...styles].sort((a,b)=>a[0].localeCompare(b[0])).slice(0,5);
  for(const [canonical,name] of names){
   const current=counts.get(canonical);
   counts.set(canonical,{name:current&&current.name.localeCompare(name)<0?current.name:name,
    score:(current?.score||0)+1/names.length});
  }
 }
 return [...counts.values()].sort((a,b)=>b.score-a.score||a.name.localeCompare(b.name)).slice(0,6).map(x=>x.name);
}
function sessionTaste(me,choices){
 if(!me?.profile)return me;
 const picked=Object.values(choices||{}).flatMap(list).map(key).filter(s=>s&&s.length<=60);
 if(!picked.length)return me;
 const genres=new Map();
 for(const value of [...list(me.profile.genres),...picked]){
  const canonical=styleKey(value);
  if(canonical&&!genres.has(canonical))genres.set(canonical,value);
 }
 return {...me,profile:{...me.profile,genres:[...genres.values()]}};
}
module.exports={suggestedStyles,sessionTaste};
