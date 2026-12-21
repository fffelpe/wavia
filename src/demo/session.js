// Local fixtures only. All identifiers and addresses are synthetic.
const {eventList} = require('../streaming/mobile');
const library = [
  ['artist','Lua Nobre'],['artist','Duo Leste'],['artist','Vera Mar'],
  ['recording','Maré Baixa'],['recording','Lado B'],['release','Depois das Três']
].map(([kind,label],index)=>({kind,label,mbid:'demo-'+index}));
const people = [
  ['lia','Lia',29,'Discos de house, cafés e pistas pequenas.',['Deep house','Soul','Lua Nobre'],true],
  ['caio','Caio',31,'Procuro companhia para descobrir shows de jazz.',['Jazz','Soul','Vera Mar'],false],
  ['dani','Dani',27,'Garimpo vinil e faço playlists para viajar.',['Deep house','Jazz','Duo Leste'],true],
  ['rui','Rui',35,'Do samba de domingo ao rock independente.',['Rock','Samba','Soul'],true]
].map(([peer,display_name,age,bio,tastes,reciprocal])=>({peer,display_name,age,bio,tastes,reciprocal}));
const providers=['Ticketmaster','Eventim','Ingresso.com'];
function shows(now){
  return [
    ['Noite Submersa','Lua Nobre','Deep house','Sala Órbita','São Paulo',3.2,2,22,[0,1]],
    ['Jazz na Estação','Vera Mar','Jazz','Estúdio Norte','São Paulo',7.8,4,19,[2]],
    ['Frequência Solar','Duo Leste','Soul','Terraço Sul','São Paulo',14,6,17,[1]],
    ['Roda de Domingo','Joana Luz','Samba','Quintal Azul','Osasco',19,8,16,[0]],
    ['Guitarras da Serra','Eixo 7','Rock','Palco Oeste','Barueri',38,11,20,[2]],
    ['Som da Baía','Lua Nobre','Deep house','Clube Coral','Rio de Janeiro',366,13,21,[1]]
  ].flatMap(([title,artist,genre,venue,city,distanceKm,days,hour,sellers],index)=>{
    const date=new Date(now);
    date.setDate(date.getDate()+days);
    date.setHours(hour,0,0,0);
    return sellers.map(i=>({id:'e'+index+'-'+i,title,venue,city,distanceKm,artists:[artist],
      genres:[genre],provider:providers[i],starts_at:date.toISOString(),source_url:'https://example.invalid/'+index+'/'+i}));
  });
}
const copy=value=>JSON.parse(JSON.stringify(value));
function createSandbox(now=Date.now()){
  const rows=shows(now);
  let me,pairs,messages,votes,seq;
  function reset(){
    me={profile:{display_name:'Alex',bio:'Sempre procurando novos sons.',genres:['Deep house','Soul','Jazz']},
      settings:{community:true,radar:false,gender:''},modes:{},favorites:[library[0]],blocked:[]};
    pairs=[];messages={};votes={friends:{},dating:{}};seq=0;
  }
  reset();
  function radar(city='',km=null,query=''){
    if(!me.settings.radar)return [];
    const selected=km===null?rows:rows.filter(e=>e.distanceKm<=km);
    return eventList(selected,km===null?city:'',query,me.favorites,me.profile.genres);
  }
  function cards(mode){
    const cfg=me.modes[mode];
    if(!cfg?.enabled)return [];
    const tastes=new Set([...me.profile.genres,...me.favorites.map(f=>f.label)].map(x=>x.toLowerCase()));
    return people.flatMap(person=>{
      const {peer,age,bio,display_name}=person;
      if(me.blocked.some(b=>b.peer===peer)||votes[mode][peer]||age<cfg.low||age>cfg.high)return [];
      const common=person.tastes.filter(x=>tastes.has(x.toLowerCase()));
      const score=Math.round(200*common.length/(tastes.size+person.tastes.length));
      return common.length&&score>=cfg.min_score?[{peer,age,bio,display_name,score,common}]:[];
    }).sort((a,b)=>b.score-a.score);
  }
  function rpc(op,d={}){
    const {mode,target}=d;
    const active=pairs.filter(p=>me.modes[p.mode]?.enabled);
    const room=active.find(p=>p.id===d.pair);
    const person=people.find(p=>p.peer===target);
    switch(op){
      case 'me':break;
      case 'settings':
        for(const k of ['community','radar'])if(typeof d[k]==='boolean')me.settings[k]=d[k];
        break;
      case 'mode':{
        const low=Number(d.low),high=Number(d.high),min_score=Number(d.min_score);
        if(!['dating','friends'].includes(mode)||![low,high,min_score].every(Number.isInteger)||
          low<18||high>120||low>high||min_score<0||min_score>100)throw Error('preferences');
        me.modes[mode]={mode,enabled:!!d.enabled,low,high,min_score,bio:d.bio||'',photo:''};
        break;
      }
      case 'save':
        me.profile={display_name:d.display_name,bio:d.bio,genres:[...d.genres]};
        me.settings.gender=d.gender||'';break;
      case 'favorite':{
        const item=library.find(x=>x.mbid===d.mbid&&x.kind===d.kind);
        if(!item)throw Error('unknown favorite');
        me.favorites=me.favorites.filter(x=>x.mbid!==item.mbid);
        if(d.on)me.favorites.push(item);
        break;
      }
      case 'events':return me.settings.community?eventList(rows,'','',me.favorites,me.profile.genres).filter(x=>x.rank):[];
      case 'discover':return cards(mode);
      case 'vote':{
        const card=cards(mode).find(x=>x.peer===target);
        if(!card)throw Error('unavailable');
        votes[mode][target]=d.like?'liked':'passed';
        if(!d.like||!person.reciprocal)return {};
        const id=mode+'-'+target;
        pairs.push({...card,id,mode});
        messages[id]=[{id:++seq,sender:target,body:'Oi! Qual música você indica para começar a semana?',sent_at:new Date().toISOString()}];
        return {match:id};
      }
      case 'reset':
        for(const [id,vote] of Object.entries(votes[mode]))if(vote==='passed')delete votes[mode][id];
        break;
      case 'pairs':return copy(active);
      case 'history':
        if(!room)throw Error('unavailable');
        return copy(messages[room.id].filter(m=>!d.before||m.id<d.before).slice(-60));
      case 'send':{
        if(!room||!d.body?.trim()||d.body.length>2000)throw Error('unavailable');
        const msg={id:++seq,sender:'demo',body:d.body.trim(),sent_at:new Date().toISOString()};
        messages[room.id].push(msg);return copy(msg);
      }
      case 'block':case 'report':case 'undo':
        if(!person)throw Error('unavailable');
        if(op!=='undo'&&!me.blocked.some(p=>p.peer===target))me.blocked.push({peer:target,display_name:person.display_name});
        pairs=pairs.filter(p=>{
          if(p.peer!==target||(op==='undo'&&mode!==p.mode))return true;
          delete messages[p.id];return false;
        });
        break;
      case 'unblock':
        me.blocked=me.blocked.filter(p=>p.peer!==target);
        for(const v of Object.values(votes))delete v[target];
        break;
      default:throw Error('unsupported demo operation');
    }
    return copy(me);
  }
  return {rpc,reset,radar,library:copy(library)};
}
module.exports={createSandbox};
