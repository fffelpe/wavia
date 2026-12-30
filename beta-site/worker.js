// Public information only. The API on the same host decides whether to show the form.
const html=`<!doctype html>
<html lang="pt-BR"><head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="theme-color" content="#0c0917"><title>WAVIA • Beta fechado</title>
<meta name="description" content="Conheça o teste fechado do WAVIA. Até 12 participantes, 7 dias e acesso exclusivo para maiores de 18 anos.">
<style nonce="NONCE">
*{box-sizing:border-box}body{min-height:100svh;margin:0;background:radial-gradient(ellipse at 82% 26%,#321751,transparent 56%),#0c0917;color:#faf8ff;font:17px/1.55 system-ui,sans-serif;display:flex;flex-direction:column}
header,main,footer{width:min(1100px,88%);margin-inline:auto}
header,footer,.logo,.fact{display:flex;align-items:center;justify-content:space-between;gap:12px}
header{padding:32px 0}.logo{font-size:23px;letter-spacing:3px;font-weight:900}.logo svg{width:38px}
a{color:inherit;text-underline-offset:5px}header a{text-decoration:none}header a:hover{text-decoration:underline}
main{display:grid;grid-template-columns:1.15fr 1fr;gap:8%;align-items:center;margin-block:auto;padding:48px 0}
small{font-size:13px;font-weight:700;letter-spacing:2px;color:#83eaff}
h1{font-size:clamp(45px,6.1vw,83px);line-height:1.02;letter-spacing:-.061em;margin:18px 0 24px;font-weight:850}
em{font-style:normal;background:linear-gradient(95deg,#ff84c7,#bb94ff 52%,#80dcff);background-clip:text;color:transparent}
p,footer{color:#cec6de}p{margin:0 0 20px}section>p{max-width:440px}
aside{background:#181329ee;border:1px solid #ffffff29;border-radius:25px;padding:clamp(23px,3vw,40px);box-shadow:0 20px 70px #0003}
h2{margin:5px 0 12px;font-size:clamp(24px,3vw,31px);line-height:1.15;letter-spacing:-1px}aside p{font-size:16px}
.fact{border-top:1px solid #ffffff26;padding:13px 0;font-size:15px;color:#cec6de}.fact b{color:white}
footer{border-top:1px solid #ffffff24;padding:24px 0 32px;font-size:14px}
button,input{font:inherit}input[type=email],button{display:block;width:100%;padding:12px;border-radius:12px}input[type=email]{background:#100c1e;border:1px solid #ffffff54;color:white;margin:6px 0 15px}
label{font-size:15px}.consent{display:flex;align-items:flex-start;gap:8px}input[type=checkbox]{width:19px;height:19px;flex:none;accent-color:#ee76bf;margin:2px 0}button{cursor:pointer;border:0;background:#ff89cf;color:#1e0c1d;font-weight:750}button:disabled{background:#3b334d;color:#beb6cb;cursor:default}#challenge{margin:16px 0}#status:not(:empty){margin-top:12px;color:#99efff}a:focus-visible,button:focus-visible,input:focus-visible{outline:3px solid #8dedff;outline-offset:4px}
@media(max-width:790px){main{grid-template-columns:1fr;gap:22px;padding:24px 0 36px}header{padding:20px 0}h1{margin:10px 0 15px}section>p{margin:0}header a,footer{font-size:13px}.logo{font-size:18px}.logo svg{width:30px}}
</style></head><body>
<header><span class="logo"><svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 82 72"><rect x="0" y="22" width="10" height="28" rx="5" fill="#ff3095"/><rect x="18" y="11" width="10" height="50" rx="5" fill="#c635ff"/><rect x="36" y="1" width="10" height="70" rx="5" fill="#8945ff"/><rect x="54" y="11" width="10" height="50" rx="5" fill="#429aff"/><rect x="72" y="22" width="10" height="28" rx="5" fill="#00d9ff"/></svg> WAVIA</span><a href="https://x.com/joinwavia" rel="noreferrer">@joinwavia ↗</a></header>
<main><section><small>BETA FECHADO</small><h1>Sua música.<br><em>Sua gente.</em></h1>
<p>Qual artista faria você atravessar a cidade para ver um show? No WAVIA, a resposta pode ser o começo de uma amizade.</p></section>
<aside><h2 id="title">Inscrições em breve</h2><p id="info">Estamos preparando o primeiro teste. Quando as inscrições abrirem, você poderá solicitar um convite aqui.</p>
<div class="fact">Participantes <b>Até 12 pessoas</b></div><div class="fact">Duração <b>7 dias</b></div><div class="fact">Idade mínima <b>18 anos</b></div>
<form id="signup" hidden method="post" action="/beta/apply">
<p>Vamos analisar cada pedido. A inscrição não garante uma vaga. O acesso exige um convite e a verificação de idade.</p>
<label for="email">Seu e-mail</label><input type="email" id="email" autocomplete="email" maxlength="254" required>
<label class="consent"><input type="checkbox" id="consent" required>Autorizo o WAVIA a usar meu e-mail para analisar a inscrição e entrar em contato sobre este teste.</label>
<div id="challenge"></div><button id="send" disabled>Solicitar convite</button></form>
<div id="status" role="status" aria-live="polite"></div>
<noscript>Ative o JavaScript para consultar a disponibilidade.</noscript></aside></main>
<footer><span>WAVIA · Find your frequency.</span><a href="https://joinwavia.social/">Conheça o WAVIA</a></footer>
<script nonce="NONCE">
'use strict';
const el=id=>document.getElementById(id);
const form=el('signup'), email=el('email'), consent=el('consent'), button=el('send'), notice=el('status');
const api='/beta/apply';
let token='', busy=false, widget;
function refresh(){button.disabled=form.hidden||busy||!token||!consent.checked||!email.validity.valid}
function expire(){token='';refresh()}
function failure(){expire();notice.textContent='A verificação falhou. Atualize a página para tentar novamente.'}
email.addEventListener('input',refresh);
consent.addEventListener('change',refresh);
async function start(){
 try{
  const r=await fetch(api,{credentials:'omit',redirect:'error',cache:'no-store',signal:AbortSignal.timeout(8500)});
  if(!r.ok)throw Error();
  if((await r.json()).open!==true)return;
  el('title').textContent='Participe do teste';
  el('info').textContent='Peça seu convite para a primeira turma.';
  form.hidden=false;
  const script=document.createElement('script');
  script.src='https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';
  script.onerror=failure;
  script.onload=()=>{try{widget=turnstile.render('#challenge',{sitekey:'0x4AAAAAAG7ez9OeXiuDUhpO',action:'beta_signup',size:'flexible',callback:value=>{token=value;notice.textContent='';refresh()},'expired-callback':expire,'error-callback':failure})}catch{failure()}};
  document.head.appendChild(script);
 }catch{el('title').textContent='Consulta indisponível';el('info').textContent='Não foi possível conferir as vagas. Atualize a página em instantes.'}
}
form.addEventListener('submit',async event=>{
 event.preventDefault();refresh();if(button.disabled)return;
 busy=true;refresh();notice.textContent='Enviando…';
 try{
  const r=await fetch(api,{method:'POST',headers:{'Content-Type':'application/json'},cache:'no-store',credentials:'omit',redirect:'error',signal:AbortSignal.timeout(18000),
   body:JSON.stringify({email:email.value.trim(),privacyConsent:consent.checked,turnstileToken:token})});
  if(r.status!==202||(await r.json()).status!=='received')throw Error();
  form.reset();form.hidden=true;notice.textContent='';el('title').textContent='Pedido recebido';el('info').textContent='Se você for selecionado, entraremos em contato pelo e-mail informado.';
 }catch{notice.textContent='Não foi possível confirmar o envio. Tente novamente em instantes.'}
 finally{busy=false;expire();if(!form.hidden&&widget!==undefined)turnstile.reset(widget)}
});
start();
</script></body></html>`;
export default {
 async fetch(request){
  const url=new URL(request.url);
  if(url.origin!=='https://teste.joinwavia.social'||!['/','/index.html'].includes(url.pathname))return new Response(null,{status:404});
  if(!['GET','HEAD'].includes(request.method))return new Response(null,{status:405});
  const nonce=btoa(String.fromCharCode(...crypto.getRandomValues(new Uint8Array(18))));
  const headers={'Content-Type':'text/html; charset=utf-8','Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff','X-Frame-Options':'DENY','Referrer-Policy':'no-referrer','Permissions-Policy':'geolocation=(), camera=(), microphone=()','Content-Security-Policy':"default-src 'none'; base-uri 'none'; frame-ancestors 'none'; form-action 'self'; style-src 'nonce-"+nonce+"'; script-src 'nonce-"+nonce+"' https://challenges.cloudflare.com; frame-src https://challenges.cloudflare.com; connect-src 'self' https://challenges.cloudflare.com; img-src 'self' data:"};
  return new Response(request.method==='HEAD'?null:html.replaceAll('NONCE',nonce),{headers});
 }
};
