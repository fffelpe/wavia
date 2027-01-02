import {useEffect,useMemo,useRef,useState} from 'react';
import RadarEventMap from './RadarEventMap';
import {eventList,mapsLink} from '../streaming/mobile';
import {venuePins,pinRegion,directionsLink} from '../streaming/geo-engine';
import {agendas} from '../streaming/agendas';

const button={padding:'12px 14px',border:0,borderRadius:12,background:'#a990ff',color:'#170f2b',fontWeight:700,cursor:'pointer'};
const card={background:'#211a35',border:'1px solid #493b65',borderRadius:16,padding:14,display:'grid',gap:8,color:'#faf7ff',minWidth:0,overflowWrap:'anywhere'};
const link={color:'#91e4ff'};
const date=e=>e.dateOnly?e.starts_at.slice(0,10).split('-').reverse().join('/'):e.starts_at.slice(0,10).split('-').reverse().join('/')+' · '+e.starts_at.slice(11,16);
export default function BetaLiveRadar({city,favorites,genres,onAccessLost}){
 const [data,setData]=useState(null),[status,setStatus]=useState(''),[busy,setBusy]=useState(false);
 const [sort,setSort]=useState('recommended'),[filter,setFilter]=useState(''),[shown,setShown]=useState(10);
 const active=useRef(null);
 useEffect(()=>()=>{active.current?.abort();active.current=null},[]);
 const rows=useMemo(()=>eventList(data?.events||[],city,filter,
  favorites.map(label=>({kind:'artist',label})),genres,sort),[data,city,filter,favorites,genres,sort]);
 const pins=useMemo(()=>venuePins(rows),[rows]);
 async function search(){
  if(active.current)return;
  const c=new AbortController();active.current=c;
  const timer=setTimeout(()=>c.abort(),18000);
  setData(null);setShown(10);setStatus('Consultando bilheterias…');setBusy(true);
  try{
   const res=await fetch('/beta/age/radar',{method:'POST',credentials:'same-origin',cache:'no-store',
    redirect:'error',signal:c.signal,headers:{'Content-Type':'application/json'},body:JSON.stringify({city})});
   if(active.current!==c)return;
   if(res.status===401||res.status===403){onAccessLost?.();return;}
   if(res.status===429){setStatus('Aguarde 15 segundos entre consultas.');return;}
   const body=await res.json();
   if(active.current!==c)return;
   if(res.status===503&&body.status==='disabled'){setStatus('Consulta de shows reais ainda não habilitada. Use as agendas oficiais abaixo.');return;}
   if(!res.ok||body.status!=='ok'||!Array.isArray(body.events)||!Array.isArray(body.sources))throw Error();
   setData(body);setStatus('');
  }catch{if(active.current===c)setStatus('Consulta indisponível. Tente novamente ou abra uma agenda oficial.')}
  finally{clearTimeout(timer);if(active.current===c){active.current=null;setBusy(false)}}
 }
 function cancel(){active.current?.abort();active.current=null;setBusy(false);setStatus('Busca cancelada.')}
 return <section aria-label="Shows reais" style={card}>
  <strong style={{fontSize:20}}>Shows reais · {city}</strong>
  <span style={{color:'#b5adcc'}}>Consulte eventos de bilheterias autorizadas por cidade. Sem GPS. Seus favoritos ordenam os resultados apenas neste aparelho.</span>
  <button type="button" style={button} disabled={busy} onClick={search}>{busy?'Buscando…':'Buscar shows reais'}</button>
  {busy&&<button type="button" onClick={cancel}>Cancelar busca</button>}
  {!!status&&<span role="status">{status}</span>}
  {data&&<>
   <div role="status">{data.sources.map(s=>s.provider+': '+({ok:'consultada',disabled:'não habilitada',error:'indisponível'}[s.status]||'indisponível')).join(' · ')}</div>
   {data.events.length===0?<span>Nenhum evento retornado pelas fontes consultadas. Isso não confirma ausência de shows na cidade.</span>:<>
    <label>Ordenar <select value={sort} onChange={e=>{setSort(e.target.value);setShown(10)}}>
     <option value="recommended">Para você</option><option value="upcoming">Em breve</option>
    </select></label>
    <input aria-label="Filtrar shows reais" placeholder="Artista, gênero ou local" maxLength={80} value={filter} onChange={e=>{setFilter(e.target.value);setShown(10)}} style={{width:'100%',boxSizing:'border-box',padding:10}}/>
    <span role="status">{rows.length} evento(s) encontrado(s)</span>
    {!!pins.length&&<RadarEventMap pins={pins} region={pinRegion(pins)} title="Locais dos shows reais"/>}
    {rows.slice(0,shown).map((e,i)=><article key={e.id+':'+i} style={card}>
     <strong>{e.title}</strong><span>{date(e)} · {e.venue||e.city}</span>
     {!!e.reasons.length&&<span style={{color:'#c2b3ff'}}>{e.reasons.join(' · ')}</span>}
     {e.offers.map(o=><a key={o.url} style={link} href={o.url} target="_blank" rel="noreferrer">Ver ingressos em {o.name}</a>)}
     {(e.venue||e.venuePosition)&&<><a style={link} href={mapsLink(e)} target="_blank" rel="noreferrer">Ver local no Google Maps</a><a style={link} href={directionsLink(e)} target="_blank" rel="noreferrer">Como chegar</a></>}
    </article>)}
    {rows.length>shown&&<button type="button" style={button} onClick={()=>setShown(n=>n+10)}>Mostrar mais</button>}
   </>}
  </>}
  <strong>Agendas oficiais</strong>
  {agendas(city).map(a=><a key={a.name} href={a.url} style={link} target="_blank" rel="noreferrer">{a.name}</a>)}
  <small>Confirme a disponibilidade, a data e o preço no site da bilheteria. O WAVIA não vende ingressos.</small>
 </section>;
}
