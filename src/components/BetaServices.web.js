import React,{useEffect,useRef,useState} from 'react';
const names={lastfm:'Last.fm',apple:'Apple Music',spotify:'Spotify',youtube:'YouTube · Curtidas de música'};
const button={background:'#a990ff',border:0,borderRadius:20,padding:'12px 16px',margin:'5px 6px 5px 0',fontWeight:700,color:'#150e24',cursor:'pointer'};
async function call(body,signal){
 const r=await fetch('/beta/age/music',{method:'POST',credentials:'same-origin',redirect:'error',cache:'no-store',
  headers:{'content-type':'application/json'},body:JSON.stringify(body),signal});
 if(!r.ok)throw Error('Unavailable');
 return r.json();
}
export default function BetaServices(){
 const [enabled,setEnabled]=useState([]),[msg,setMsg]=useState('Consultando serviços…');
 const [tracks,setTracks]=useState([]),[busy,setBusy]=useState(false);
 const active=useRef(null),apple=useRef(null);
 function clear(){
  active.current?.abort();active.current=null;apple.current=null;
  setTracks([]);setBusy(false);setMsg('');
 }
 useEffect(()=>{
  const c=new AbortController();
  call({op:'list'},c.signal).then(({services})=>{
   if(c.signal.aborted)return;
   setEnabled(services);setMsg(services.length?'':'Conexões ainda indisponíveis. Escolha seus estilos acima.');
  }).catch(()=>{if(!c.signal.aborted)setMsg('Serviços indisponíveis no momento.')});
  return ()=>{c.abort();active.current?.abort()};
 },[]);
 async function connect(provider){
  if(busy)return;
  const isApple=provider==='apple';
  const popup=isApple?null:window.open('about:blank','_blank');
  if(!isApple&&!popup)return setMsg('Permita a abertura da janela de autorização.');
  const c=new AbortController();active.current=c;
  const timer=setTimeout(()=>c.abort(),295000);
  setBusy(true);setTracks([]);setMsg('Aguardando autorização…');
  try{
   let start,code;
   if(isApple&&apple.current){
    start=apple.current;apple.current=null;
    code=await start.music.authorize();
   }else{
    start=await call({op:'start',provider},c.signal);
    if(isApple){
     if(!window.MusicKit)await new Promise((resolve,reject)=>{
      const script=document.createElement('script');
      script.src='https://js-cdn.music.apple.com/musickit/v3/musickit.js';
      script.onerror=reject;script.onload=resolve;document.head.appendChild(script);
     });
     const music=await window.MusicKit.configure({developerToken:start.developerToken,app:{name:'WAVIA',build:'1'}});
     if(!c.signal.aborted){apple.current={state:start.state,music};setMsg('Toque novamente em Apple Music para autorizar.')}
     return;
    }
    apple.current=null;
    code=await new Promise((resolve,reject)=>{
     const channel=new BroadcastChannel('wavia-'+start.state);
     const done=v=>{channel.close();if(v)resolve(v);else reject(Error('Cancelado'))};
     channel.onmessage=e=>{if(e.data?.state===start.state)done(e.data.code)};
     c.signal.addEventListener('abort',()=>done(null),{once:true});
     popup.opener=null;popup.location.replace(start.target);
    });
   }
   const result=await call({op:'collect',provider,state:start.state,code},c.signal);
   if(!c.signal.aborted){setTracks(result.tracks.map(t=>({...t,provider})));setMsg(names[provider]+' · '+result.tracks.length+' faixas')}
  }catch{if(active.current===c)setMsg('A conexão não foi concluída. Tente novamente.')}
  finally{clearTimeout(timer);if(popup&&!popup.closed)popup.close();if(active.current===c){active.current=null;setBusy(false)}}
 }
 return <div style={{color:'white',fontFamily:'system-ui'}}>
  <p>Consulte uma biblioteca por vez e escolha seus estilos acima para ajustar os eventos. A lista é temporária. O YouTube mostra apenas curtidas da categoria Música.</p>
  {Object.keys(names).map(p=><button style={{...button,opacity:enabled.includes(p)?1:0.55}} disabled={busy||!enabled.includes(p)} key={p} onClick={()=>connect(p)}>{names[p]}{enabled.includes(p)?'':' · Em breve'}</button>)}
  <p role="status">{msg}</p>
  {(busy||tracks.length>0||apple.current)&&<button style={button} onClick={clear}>{busy?'Cancelar':'Limpar leitura'}</button>}
  {tracks.map(t=>{
   const link=t.provider==='spotify'?'https://open.spotify.com/track/':t.provider==='youtube'?'https://www.youtube.com/watch?v=':null;
   return <p key={t.id}>{t.artist} · {t.title} {link&&<a style={{color:'#91e4ff'}} target="_blank" rel="noreferrer" href={link+encodeURIComponent(t.id)}>Abrir em {names[t.provider]}</a>}</p>
  })}
 </div>
}
