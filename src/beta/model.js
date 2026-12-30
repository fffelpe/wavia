// Isolated demo state. Never import an auth client, GPS, streaming SDK or network transport.
const {eventList,palette}=require('../streaming/mobile');
const {key,familyByGenre}=require('../streaming/recommendations');
const genres=['Deep House','Soulful House','Techno','Jazz','Soul','Rock','Samba','MPB'];
const artists=[['Chic','Disco · Soul'],['Delano Smith','Deep House'],['Marcos Vale','MPB · Jazz'],['Nina Simone','Jazz · Soul'],['Jeff Mills','Techno'],['Elza Soares','MPB · Samba'],['Sade','Soul'],['Gal Costa','MPB']];
const providers=['YouTube Music','Spotify','Deezer','Apple Music'];
const cities=['São Paulo','Rio de Janeiro','Curitiba'];
const modes=['friends','dating'];
const tabs=['community','library','match','radar','profile'];
const tasks=[['community','Explorar a Comunidade'],['favorite','Alterar um favorito'],['stream','Simular conexão musical'],['radar','Buscar no Radar'],['location','Testar a localização negada'],['match','Ativar Amizades ou Dating'],['privacy','Alterar o filtro regional'],['plan','Testar Free e Premium'],['chat','Simular uma conversa']];
const people=[
 {id:'p1',name:'Luna',age:29,initials:'LU',genres:['Deep House','Soulful House','Jazz'],artists:['Delano Smith','Nina Simone'],bio:'Coleciono discos e adoro sets longos.',region:true,mutual:true},
 {id:'p2',name:'Rafael',age:32,initials:'RA',genres:['Jazz','Soul'],artists:['Nina Simone','Sade'],bio:'Música ao vivo, cafés e descobertas musicais.',region:true,mutual:false},
 {id:'p3',name:'Camila',age:27,initials:'CA',genres:['Techno','House'],artists:['Jeff Mills'],bio:'Sempre em busca de um novo set.',region:false,mutual:true},
 {id:'p4',name:'Bruno',age:31,initials:'BR',genres:['Rock','MPB'],artists:['Gal Costa'],bio:'Guitarras e álbuns dos anos 90.',region:false,mutual:false}
];
const baseEvents=[
 {id:'e1',title:'Frequência Noturna',city:'São Paulo',venue:'Club Aurora (fictício)',artists:['Delano Smith'],genres:['Deep House'],days:3,distanceKm:4.2,category:'Casas de shows'},
 {id:'e2',title:'Jazz ao Entardecer',city:'São Paulo',venue:'Casa Harmonia (fictícia)',artists:['Nina Simone'],genres:['Jazz'],days:5,distanceKm:7.6,category:'Música ao vivo'},
 {id:'e3',title:'Soul Session',city:'São Paulo',venue:'Sala Groove (fictícia)',artists:['Chic'],genres:['Soulful House','Soul'],days:8,distanceKm:13.5,category:'Clubes'},
 {id:'e4',title:'Pulso Underground',city:'São Paulo',venue:'Galpão Sintonia (fictício)',artists:['Jeff Mills'],genres:['Techno'],days:9,distanceKm:32,category:'Clubes'},
 {id:'e5',title:'Samba de Sábado',city:'Rio de Janeiro',venue:'Casa do Ritmo (fictícia)',artists:['Elza Soares'],genres:['Samba'],days:4,distanceKm:6.1,category:'Música ao vivo'},
 {id:'e6',title:'Noite Alternativa',city:'Curitiba',venue:'Estúdio Norte (fictício)',artists:[],genres:['Rock'],days:6,distanceKm:3.7,category:'Casas de shows'}
];
function catalog(now=new Date()){
 return baseEvents.map(e=>{
  const d=new Date(now);d.setDate(d.getDate()+e.days);
  const starts_at=[d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-')+'T20:00:00';
  return {...e,starts_at,source_url:'https://example.invalid/'+e.id,provider:'Catálogo fictício'};
 });
}
const venues=baseEvents.map(e=>({id:'v'+e.id.slice(1),name:e.venue,city:e.city,category:e.category,distanceKm:e.distanceKm}));
const categories=['Todos','Casas de shows','Música ao vivo','Clubes'];
const radiusAllowed=(plan,radius)=>[5,10].includes(radius)||(plan==='premium'&&[25,50].includes(radius));
const initial=()=>({entered:false,tab:'community',genres:['Deep House','Soulful House'],favorites:['Delano Smith','Chic'],saved:[],connected:[],community:true,radar:false,radarMap:false,friends:false,dating:false,regions:{friends:false,dating:false},mode:'friends',plan:'free',theme:true,city:'São Paulo',area:'city',cep:'',radius:10,kind:'events',category:'Todos',sort:'recommended',query:'',radarStatus:'idle',seen:{friends:[],dating:[]},blocked:[],matches:[],checked:[],messages:{}});
const toggle=(arr,v)=>arr.includes(v)?arr.filter(x=>x!==v):[...arr,v];
const mark=(s,id)=>s.checked.includes(id)?s:{...s,checked:[...s.checked,id]};
const resetRadar=s=>({...s,radarStatus:'idle',query:''});
function reduce(s,a){
 if(a.type==='reset')return initial();
 if(a.type==='enter')return a.adult===true?mark({...s,entered:true},'community'):s;
 if(!s.entered)return s;
 const v=a.value;
 switch(a.type){
 case 'tab':return tabs.includes(v)?{...s,tab:v,radarMap:v==='radar'?s.radarMap:false}:s;
 case 'genre':return genres.includes(v)?{...s,genres:toggle(s.genres,v)}:s;
 case 'favorite':return artists.some(x=>x[0]===v)?mark({...s,favorites:toggle(s.favorites,v)},'favorite'):s;
 case 'stream':return providers.includes(v)?mark({...s,connected:toggle(s.connected,v)},'stream'):s;
 case 'save':return baseEvents.some(e=>e.id===v)?{...s,saved:toggle(s.saved,v)}:s;
 case 'toggle':{
  if(!['community','radar','friends','dating','theme'].includes(v))return s;
  let n={...s,[v]:!s[v]};if(v==='radar')n=resetRadar({...n,radarMap:false});
  if(modes.includes(v)){if(n[v])n=mark(n,'match');else n.regions={...n.regions,[v]:false}}
  return n;
 }
 case 'mode':return modes.includes(v)?{...s,mode:v}:s;
 case 'region':return modes.includes(v)&&s[v]?mark({...s,regions:{...s.regions,[v]:!s.regions[v]}},'privacy'):s;
 case 'plan':return ['free','premium'].includes(v)?mark(resetRadar({...s,plan:v,radius:radiusAllowed(v,s.radius)?s.radius:10}),'plan'):s;
 case 'radarMap':return s.radar&&s.tab==='radar'&&s.area==='city'?{...s,radarMap:v===true}:s;
 case 'radarKind':return s.radar&&['events','venues'].includes(v)?resetRadar({...s,kind:v}):s;
 case 'area':return s.radar&&['city','cep','gps'].includes(v)?resetRadar({...s,area:v,radarMap:false,sort:v==='city'&&s.sort==='nearby'?'recommended':s.sort}):s;
 case 'city':return s.radar&&cities.includes(v)?resetRadar({...s,city:v,radarMap:false}):s;
 case 'cep':return s.radar?resetRadar({...s,cep:String(v).replace(/[^0-9-]/g,'').slice(0,9)}):s;
 case 'radius':return s.radar&&radiusAllowed(s.plan,v)?resetRadar({...s,radius:v}):s;
 case 'category':return s.radar&&categories.includes(v)?{...s,category:v}:s;
 case 'sort':return s.radar&&['recommended','upcoming','nearby'].includes(v)&&(v!=='nearby'||s.area!=='city')?{...s,sort:v}:s;
 case 'query':return s.radar?{...s,query:String(v).slice(0,80)}:s;
 case 'deny':return s.radar&&s.area==='gps'?mark({...s,radarStatus:'denied'},'location'):s;
 case 'search':return s.radar&&radiusAllowed(s.plan,s.radius)?(s.area==='cep'&&s.cep.replace(/\D/g,'')!=='01000000'?{...s,radarStatus:'invalid'}:mark({...s,radarStatus:'ready'},'radar')):s;
 case 'resetSeen':return s[s.mode]?{...s,seen:{...s.seen,[s.mode]:[]}}:s;
 case 'vote':{
  if(!s[s.mode]||!['like','skip','block'].includes(a.vote))return s;
  const p=suggestions(s).find(p=>p.id===v);if(!p)return s;
  const n={...s,seen:{...s.seen,[s.mode]:[...s.seen[s.mode],v]}};
  if(a.vote==='block')return {...n,blocked:[...s.blocked,v],matches:s.matches.filter(m=>m.id!==v),messages:Object.fromEntries(Object.entries(s.messages).filter(([k])=>!k.startsWith(v+'|')))};
  if(a.vote==='like'&&p.mutual&&!s.matches.some(m=>m.id===v&&m.mode===s.mode))n.matches=[...s.matches,{id:v,mode:s.mode}];
  return n;
 }
 case 'message':{
  const id=a.id,mode=a.mode,k=id+'|'+mode;
  if(!canChat(s,id,mode))return s;
  const value=String(v||'').trim().slice(0,200);if(!value)return s;
  return mark({...s,messages:{...s.messages,[k]:[...(s.messages[k]||[]).slice(-19),value]}},'chat');
 }
 case 'task':return tasks.some(x=>x[0]===v)?{...s,checked:toggle(s.checked,v)}:s;
 default:return s;
 }
}
function canChat(s,id,mode){return Boolean(s.entered&&modes.includes(mode)&&s[mode]&&!s.blocked.includes(id)&&s.matches.some(x=>x.id===id&&x.mode===mode))}
function ranked(s,events,city='',query='',sort='recommended'){return eventList(events,city,query,s.favorites.map(label=>({kind:'artist',label})),s.genres,sort)}
function community(s,events){return s.entered&&s.community?ranked(s,events,'São Paulo'):[]}
function radarResults(s,events){
 if(!s.entered||!s.radar||s.radarStatus!=='ready'||!radiusAllowed(s.plan,s.radius))return [];
 const near=s.area!=='city',city=s.area==='cep'?'São Paulo':s.city;
 if(s.kind==='venues')return venues.filter(x=>x.city===city&&(!near||x.distanceKm<=s.radius)&&(s.category==='Todos'||x.category===s.category)&&key(x.name).includes(key(s.query))).sort((a,b)=>a.distanceKm-b.distanceKm);
 return ranked(s,events.filter(x=>x.city===city&&(!near||x.distanceKm<=s.radius)),city,s.query,s.sort);
}
function affinity(s,p){
 const a=p.artists.filter(x=>s.favorites.includes(x)),g=p.genres.filter(x=>s.genres.includes(x));
 const style=p.genres.some(x=>s.genres.some(y=>familyByGenre.get(key(x))&&familyByGenre.get(key(x))===familyByGenre.get(key(y))));
 return {score:a.length||g.length?Math.min(98,36+a.length*21+g.length*10):style?14:0,common:[...a,...g]};
}
function suggestions(s){return s.entered&&s[s.mode]?people.filter(p=>!s.blocked.includes(p.id)&&!s.seen[s.mode].includes(p.id)&&(!s.regions[s.mode]||p.region)).map(p=>({...p,...affinity(s,p)})).filter(p=>p.score>0).sort((a,b)=>b.score-a.score):[]}
function feedback(s,rating,comment){
 const val=Number(rating);
 if(!s.entered||!Number.isInteger(val)||val<1||val>5||typeof comment!=='string'||!comment.trim())return null;
 return ['WAVIA • feedback da beta 0.3.0','Avaliação: '+val+'/5','Etapas concluídas: '+s.checked.length+'/'+tasks.length,...tasks.filter(t=>s.checked.includes(t[0])).map(t=>'✓ '+t[1]),'Comentário: '+comment.trim().slice(0,1000),'Ambiente de dados fictícios.'].join('\n');
}
module.exports={genres,artists,providers,cities,modes,tabs,tasks,people,categories,catalog,venues,initial,reduce,radiusAllowed,ranked,community,radarResults,suggestions,canChat,feedback,palette};
