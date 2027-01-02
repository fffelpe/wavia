import React, { useCallback, useEffect, useRef, useState } from 'react';
import WaviaBeta from './WaviaBeta';

const beta='https://teste.joinwavia.social';
const messages={
  logout_unconfirmed:'O cookie foi removido deste navegador. Não foi possível confirmar o encerramento no servidor. Avise a equipe do beta.',
  logout_retry:'A conexão falhou. Tente sair novamente para encerrar a sessão.',
  checking:'Consultando o acesso…',
  invite:'Digite o código individual que você recebeu após a aprovação. Ele só funciona uma vez neste navegador.',
  required:'A Yoti vai conferir seu documento e sua selfie em uma página própria. O WAVIA não recebe esses arquivos nem sua data de nascimento. A confirmação vale até o fim do convite.',
  pending:'A verificação ainda está em andamento. Se você cancelou, aguarde até 15 minutos para recomeçar.',
  wait:'A tentativa não foi concluída. Confira o resultado mais tarde ou aguarde 15 minutos para reiniciar.',
  blocked:'Acesso não autorizado. Se precisar de ajuda, procure a equipe do beta.',
  unavailable:'A verificação está indisponível. O acesso permanece fechado. Tente novamente mais tarde.',
};
const button={padding:'14px 18px',border:0,borderRadius:22,fontSize:16,fontWeight:700,background:'#91e4ff',color:'#16112a',cursor:'pointer'};
export default function BetaEntry(){
  const origin=typeof window==='undefined'?'':window.location.origin;
  const [status,setStatus]=useState('checking');
  const [code,setCode]=useState('');
  const [busy,setBusy]=useState(false);
  const active=useRef(null);
  const run=useCallback(async (action,invite)=>{
    if(origin!==beta)return;
    if(active.current){
      if(action!=='logout')return;
      active.current.abort();
    }
    const task=new AbortController();
    active.current=task;
    const timer=setTimeout(()=>task.abort(),24000);
    setBusy(true);
    try {
      const res=await fetch('/beta/age/'+action,{method:'POST',credentials:'same-origin',cache:'no-store',
        redirect:'error',signal:task.signal,headers:invite?{Authorization:'Bearer '+invite}:{}});
      const data=await res.json();
      if(active.current!==task)return;
      if(action==='logout'){
        setStatus(res.ok&&data.status==='invite'?'invite':
          res.status===503&&data.status==='logout_unconfirmed'?'logout_unconfirmed':'logout_retry');
        return;
      }
      if(action==='start'&&res.ok&&data.status==='pending'&&data.url){
        const target=new URL(data.url);
        if(target.origin!=='https://age.yoti.com'||target.username||target.password||target.pathname!=='/')throw Error();
        window.location.assign(target.href);
        return;
      }
      if(action==='status'&&res.ok&&data.status==='verified')setStatus('verified');
      else if(action==='claim'&&res.status===403)setStatus('invite_error');
      else setStatus(Object.hasOwn(messages,data.status)?data.status:'unavailable');
    }catch{if(active.current===task)setStatus(action==='logout'?'logout_retry':'unavailable')}
    finally{
      clearTimeout(timer);
      if(active.current===task){active.current=null;setBusy(false)}
    }
  },[origin]);
  useEffect(()=>{
    if(origin!==beta)return;
    const initial=setTimeout(()=>{void run('status')},0);
    return ()=>{clearTimeout(initial);active.current?.abort();active.current=null};
  },[origin,run]);
  useEffect(()=>{
    if(status!=='verified')return;
    const check=()=>{if(!document.hidden)void run('status')};
    const timer=setInterval(check,60000);
    window.addEventListener('pageshow',check);
    document.addEventListener('visibilitychange',check);
    return ()=>{clearInterval(timer);window.removeEventListener('pageshow',check);document.removeEventListener('visibilitychange',check)};
  },[status,run]);
  function logout(){
    if(window.confirm('Encerrar o acesso? Para voltar, você precisará de outro convite.')){
      setStatus('checking');void run('logout');
    }
  }
  function accessLost(){active.current?.abort();active.current=null;setBusy(false);setStatus('blocked')}
  if(origin && ['localhost','127.0.0.1','[::1]'].includes(window.location.hostname))return <WaviaBeta/>;
  if(status==='verified'&&origin===beta)return <WaviaBeta verified onAccessLost={accessLost} onFeedback={async (rating,comment)=>{
    const res=await fetch('/beta/age/feedback',{method:'POST',credentials:'same-origin',cache:'no-store',
      redirect:'error',signal:AbortSignal.timeout(12000),headers:{'Content-Type':'application/json'},
      body:JSON.stringify({rating,comment})});
    const data=await res.json();
    if(res.status===401||res.status===403){accessLost();throw Error('Acesso encerrado');}
    if(!res.ok||data.status!=='saved')throw Error('Avaliação não salva');
  }} onLogout={logout}/>;
  const view=origin===beta?status:'unavailable';
  const entering=view==='invite'||view==='invite_error';
  return <main style={{background:'#160f29',color:'white',padding:'10vh 7vw',minHeight:'100vh',fontFamily:'system-ui',boxSizing:'border-box'}}>
    <section style={{maxWidth:460,margin:'auto',lineHeight:1.6}}>
      <strong style={{color:'#91e4ff'}}>WAVIA · BETA FECHADO</strong>
      <h1>Acesso para maiores de 18 anos</h1>
      <p role="status">{view==='invite_error'?'Código inválido, expirado ou já utilizado.':messages[view]}</p>
      {entering?<form onSubmit={e=>{e.preventDefault();if(!busy&&/^[a-f0-9]{64}$/.test(code)){void run('claim',code);setCode('')}}}>
        <label>Código do convite<input type="password" autoComplete="off" value={code} maxLength={64}
          onChange={e=>setCode(e.target.value.trim())} style={{display:'block',width:'100%',padding:12,boxSizing:'border-box',margin:'10px 0 20px'}}/></label>
        <button style={button} disabled={busy||!/^[a-f0-9]{64}$/.test(code)}>Validar convite</button>
      </form>:view==='required'?<>
        <p>Ao continuar, você será direcionado à Yoti. Confira as condições de uso e de privacidade antes de enviar seus dados.</p>
        <button style={button} disabled={busy} onClick={()=>run('start')}>Verificar idade na Yoti</button>
      </>:view==='logout_retry'?<button disabled={busy} onClick={()=>run('logout')}>Tentar sair novamente</button>:view!=='checking'&&origin===beta&&<button disabled={busy} style={button} onClick={()=>run('status')}>Consultar acesso</button>}
      {origin===beta&&['required','pending','wait','blocked','unavailable'].includes(view)&&
        <button style={{...button,marginLeft:8}} onClick={logout}>Sair</button>}
    </section>
  </main>;
}
