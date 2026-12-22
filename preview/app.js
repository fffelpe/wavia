'use strict';
/* Private UI demo. No API calls, location permissions, real identity, tickets or purchases. */
const $=s=>document.querySelector(s);
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const icons={
 community:'<path d="M3 10.5 12 3l9 7.5V21h-6v-6H9v6H3z"/>',
 music:'<path d="M9 18V5l12-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="18" cy="16" r="3"/>',
 match:'<path d="M20.8 8.6c0 4-8.8 9.4-8.8 9.4S3.2 12.6 3.2 8.6a4.6 4.6 0 0 1 8.8-1.9 4.6 4.6 0 0 1 8.8 1.9Z"/>',
 radar:'<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><path d="m12 12 6-7M12 12h.01"/>',
 profile:'<circle cx="12" cy="8" r="4"/><path d="M4 21c0-4 3.7-7 8-7s8 3 8 7"/>',
 pin:'<path d="M20 10c0 5-8 11-8 11S4 15 4 10a8 8 0 1 1 16 0Z"/><circle cx="12" cy="10" r="2.5"/>',
 clock:'<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
 shield:'<path d="m12 22 7-4c2-1 2-4 2-7V5l-9-3-9 3v6c0 3 0 6 2 7l7 4Z"/><path d="m8 12 3 3 5-6"/>',
 check:'<path d="m5 12 4 4 10-10"/>',bookmark:'<path d="M6 4h12v17l-6-4-6 4z"/>',
 users:'<circle cx="9" cy="8" r="4"/><path d="M2 21v-2a7 7 0 0 1 14 0v2M16 4a4 4 0 0 1 0 8M18 15c3 1 4 3 4 6"/>',
 star:'<path d="m12 3 3 6 7 1-5 5 1 7-6-3-6 3 1-7-5-5 7-1z"/>',
 lock:'<rect x="4" y="10" width="16" height="11" rx="2"/><path d="M8 10V6a4 4 0 1 1 8 0v4"/>',
 msg:'<path d="M4 4h16v13H9l-5 4z"/>',plus:'<path d="M12 5v14M5 12h14"/>',
 search:'<circle cx="10" cy="10" r="6"/><path d="m15 15 5 5"/>'
};
const icon=name=>'<svg class="ico" viewBox="0 0 24 24" aria-hidden="true">'+(icons[name]||icons.music)+'</svg>';
const tabs=[['community','Comunidade','community'],['library','Biblioteca','music'],['match','Sintonia','match'],['radar','Radar','radar'],['profile','Perfil','profile']];
const genres=['Deep House','Soulful House','Techno','Jazz','Soul','Rock','Samba','MPB'];
const artists=[['Chic','Disco · Soul'],['Delano Smith','Deep House'],['Marcos Vale','MPB · Jazz'],['Nina Simone','Jazz · Soul'],['Jeff Mills','Techno'],['Elza Soares','MPB · Samba'],['Sade','Soul'],['Gal Costa','MPB']];
const providers=['YouTube Music','Spotify','Deezer','Apple Music'];
const future=n=>{let d=new Date();d.setDate(d.getDate()+n);return [d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-')+'T20:00:00'};
const catalog=[
 {id:'e1',title:'Frequência Noturna',city:'São Paulo',venue:'Club Aurora (fictício)',artists:['Delano Smith'],genres:['Deep House'],n:3,distanceKm:4.2,tint:'house',description:'Noite de house em um club intimista. Evento fictício usado para testar recomendações, salvamento e Radar.'},
 {id:'e2',title:'Jazz ao Entardecer',city:'São Paulo',venue:'Casa Harmonia (fictícia)',artists:['Nina Simone'],genres:['Jazz'],n:5,distanceKm:7.6,tint:'jazz',description:'Sessão demonstrativa de jazz com curadoria de clássicos. Nenhum ingresso real.'},
 {id:'e3',title:'Soul Session',city:'São Paulo',venue:'Sala Groove (fictícia)',artists:['Chic'],genres:['Soulful House','Soul'],n:8,distanceKm:13.5,tint:'house',description:'Uma experiência fictícia dedicada a ritmos soulful e disco.'},
 {id:'e4',title:'Pulso Underground',city:'São Paulo',venue:'Galpão Sintonia (fictício)',artists:['Jeff Mills'],genres:['Techno'],n:9,distanceKm:32,tint:'techno',description:'Evento de teste com programação de música eletrônica.'},
 {id:'e5',title:'Samba de Sábado',city:'Rio de Janeiro',venue:'Casa do Ritmo (fictícia)',artists:['Elza Soares'],genres:['Samba'],n:4,distanceKm:6.1,tint:'samba',description:'Roda fictícia para validar a busca por cidade.'},
 {id:'e6',title:'Noite Alternativa',city:'Curitiba',venue:'Estúdio Norte (fictício)',artists:[],genres:['Rock'],n:6,distanceKm:3.7,tint:'rock',description:'Evento fictício de rock.'}
].map(e=>({...e,starts_at:future(e.n),source_url:'https://example.invalid/'+e.id,provider:'Catálogo de teste'}));
const venues=[{id:'v1',name:'Club Aurora (fictício)',city:'São Paulo',type:'Casas de shows',distanceKm:4.2},{id:'v2',name:'Casa Harmonia (fictícia)',city:'São Paulo',type:'Música ao vivo',distanceKm:7.6},{id:'v3',name:'Sala Groove (fictícia)',city:'São Paulo',type:'Clubes',distanceKm:13.5},{id:'v4',name:'Galpão Sintonia (fictício)',city:'São Paulo',type:'Clubes',distanceKm:32},{id:'v5',name:'Casa do Ritmo (fictícia)',city:'Rio de Janeiro',type:'Música ao vivo',distanceKm:6.1},{id:'v6',name:'Estúdio Norte (fictício)',city:'Curitiba',type:'Casas de shows',distanceKm:3.7}];
const people=[
 {id:'p1',name:'Luna',age:29,initials:'LU',genres:['Deep House','Soulful House','Jazz'],artists:['Delano Smith','Nina Simone'],bio:'Coleciono discos, adoro pequenos festivais e sets longos.',region:true,mutual:true},
 {id:'p2',name:'Rafael',age:32,initials:'RA',genres:['Jazz','Soul'],artists:['Nina Simone','Sade'],bio:'Música ao vivo, cafés e descobertas de novos artistas.',region:true,mutual:false},
 {id:'p3',name:'Camila',age:27,initials:'CA',genres:['Techno','House'],artists:['Jeff Mills'],bio:'Sempre em busca de um novo set e boas conversas.',region:false,mutual:true},
 {id:'p4',name:'Bruno',age:31,initials:'BR',genres:['Rock','MPB'],artists:['Gal Costa'],bio:'Guitarras, festivais e álbuns dos anos 90.',region:false,mutual:false}
];
const tasks=[
  ['community','Explorar a Comunidade','community','Abra os detalhes de um evento.'],
  ['favorite','Editar favoritos','library','Adicione ou remova um artista da Biblioteca.','favorite'],
  ['stream','Conectar um serviço','library','Simule uma conexão de streaming.','stream'],
  ['radar','Buscar eventos','radar','Ative o Radar, escolha Eventos e faça uma busca.'],
  ['location','Negar a localização','radar','No Radar ativo, escolha GPS simulado e negue a permissão.'],
  ['match','Explorar a Sintonia','match','Ative Amizades ou Dating. Cada modo tem seu próprio controle.'],
  ['privacy','Ajustar a região','match','Em um modo ativo, altere “Somente minha região”.'],
  ['plan','Comparar planos','profile','Alterne entre Free e Premium na demonstração.','plan']
];
let savedOnly=false;
let feedback={rating:0,area:'Geral',comment:''};
const nextTask=()=>tasks.find(([key])=>!state.checked.includes(key));
function progress(){
  const n=state.checked.length;
  return `<div class="test-meter"><div class="ring" style="--fill:${100*n/tasks.length}%"><b>${n}<small>/${tasks.length}</small></b></div>
    <div><strong>${n===tasks.length?'Roteiro concluído':'Roteiro de teste'}</strong>
    <small aria-live="polite">${n} de ${tasks.length} etapas concluídas</small></div></div>`;
}
function guide(){
  dialog('Roteiro de teste',`<div id="test-progress">${progress()}</div>
    <p class="small">Cada ação marca uma etapa. Você também pode ajustar as marcações aqui. O progresso fica neste navegador.</p>
    <div class="tasks">${tasks.map(([key,label,,hint])=>`<div class="task">
      <label><input type="checkbox" data-task="${key}" ${state.checked.includes(key)?'checked':''}>
      <span>${esc(label)}<small>${esc(hint)}</small></span></label>
      <button class="quiet" data-action="start" data-value="${key}" aria-label="Abrir etapa ${esc(label)}">Abrir</button>
    </div>`).join('')}</div>
    ${btn('Avaliar a beta','feedback','','solid')}`);
}
function openStep(key){
  const step=tasks.find(t=>t[0]===key);
  if(!step)return;
  closeDialog();
  if(key==='community')savedOnly=false;
  if(key==='privacy'&&!state[state.mode]&&(state.friends||state.dating))state.mode=state.friends?'friends':'dating';
  go(step[2]);
  const target=step[4]&&$('#main [data-action="'+step[4]+'"]');
  if(target){target.focus({preventScroll:true});target.scrollIntoView({block:'center'})}
  notify(step[3]);
}
function stars(){
  return [1,2,3,4,5].map(n=>`<button data-action="rate" data-value="${n}" aria-label="${n} ${n===1?'estrela':'estrelas'}" aria-pressed="${feedback.rating===n}" class="${n<=feedback.rating?'lit':''}">${icon('star')}</button>`).join('');
}
function feedbackDialog(){
  dialog('Avaliar a beta',`<p>Como foi sua experiência?</p>
    <div class="stars" role="group" aria-label="Nota de 1 a 5">${stars()}</div>
    <label><span class="label">Área avaliada</span><select id="feedback-area">${['Geral',...tabs.map(t=>t[1])].map(area=>`<option ${area===feedback.area?'selected':''}>${area}</option>`).join('')}</select></label>
    <label><span class="label">Comentário opcional</span><textarea rows="4" maxlength="600" id="feedback-text" placeholder="O que funcionou? Onde você teve dificuldade?">${esc(feedback.comment)}</textarea></label>
    <p class="small">Evite dados pessoais. Copie a avaliação para compartilhar com a equipe. Nada é enviado automaticamente. O texto se perde ao recarregar.</p>
    ${btn('Copiar avaliação','copy','','solid',!feedback.rating)}
    <div id="copy-status" role="status">${feedback.rating?'':'Escolha de 1 a 5 estrelas.'}</div>`);
}
async function copyFeedback(){
  const status=$('#copy-status');
  if(!feedback.rating||!status)return;
  const report=['WAVIA · Beta privada',feedback.area+' · '+feedback.rating+'/5',state.checked.length+' de '+tasks.length+' etapas concluídas',feedback.comment.trim()].filter(Boolean).join('\n');
  try{
    await navigator.clipboard.writeText(report);
    status.textContent='Avaliação copiada. Cole o texto no canal de teste.';
  }catch{
    status.textContent='Selecione e copie a avaliação abaixo.';
    const field=document.createElement('textarea');
    field.readOnly=true;field.value=report;field.rows=5;
    field.setAttribute('aria-label','Texto para copiar');
    status.append(field);field.select();
  }
}
function saveButton(e){
  const saved=state.saved.includes(e.id);
  return `<button class="save-btn ${saved?'saved':''}" data-action="save" data-value="${e.id}" aria-label="Salvar ${esc(e.title)}" aria-pressed="${saved}">${icon('bookmark')}</button>`;
}
function eventCard(e){
  return `<article class="card event-card">
    <div class="event-art ${e.tint} art-${e.id}">${tag(e.genres[0])}${saveButton(e)}</div>
    <div class="event-body"><div class="event-info">${esc(dateLabel(e))} · 20h</div>
    <h3><button class="event-link" data-action="event" data-value="${e.id}">${esc(e.title)}</button></h3>
    <p class="small">${esc(e.venue.replace(/ \(fictíci[oa]\)/,''))} · ${esc(e.city)}</p>
    ${e.reasons?.[0]?`<div class="reason">${esc(e.reasons[0])}</div>`:''}
    ${state.tab==='radar'&&state.area!=='city'?`<small>${esc(e.distanceKm.toLocaleString('pt-BR'))} km simulados</small>`:''}</div>
  </article>`;
}
function community(){
  if(!state.community)return empty('Comunidade desativada','Reative para explorar os eventos fictícios.','community',btn('Reativar Comunidade','toggle','community','solid'));
  const [hero,...other]=ranked(catalog,'São Paulo');
  const saved=ranked(catalog.filter(e=>state.saved.includes(e.id)));
  const section=`<div class="feed-filter">
    ${chip('Para você','feed','all',!savedOnly)}${chip('Salvos ('+saved.length+')','feed','saved',savedOnly)}
    <button class="radar-link" data-tab="radar">${icon('radar')} Radar</button></div>`;
  const styles=`<div class="section-title"><h2>Seus estilos</h2></div><div class="genre-prefs">${genres.map(g=>chip(g,'genre',g,state.genres.includes(g))).join('')}</div>`;
  const featured=`<div class="hero"><div class="hero-inner">
    <span class="hero-label">${icon('music')} ${esc(hero.genres[0])}</span>
    <h2>${esc(hero.title)}</h2>
    <div class="meta">${icon('clock')} ${esc(dateLabel(hero))} · 20h ${icon('pin')} ${esc(hero.city)}</div>
    <p>${esc(hero.reasons[0]||'Evento de demonstração')}</p>
    <div class="actions">${btn('Ver evento','event',hero.id,'solid')}${saveButton(hero)}</div>
    </div></div>`;
  return `<h1 class="sr-only">Comunidade</h1>${savedOnly?'':featured}${section}
    ${savedOnly&&!saved.length?empty('Sua agenda está vazia','Use o marcador em um evento para encontrá-lo aqui.','bookmark',btn('Explorar eventos','feed','all','solid')):`<div class="grid feed-grid">${(savedOnly?saved:other).map(eventCard).join('')}</div>`}
    ${styles}<p class="demo-caption">Eventos fictícios para teste da interface.</p>`;
}
function renderContext(){
  const next=nextTask();
  $('#guide-trigger').innerHTML=`<span>Roteiro</span> <b>${state.checked.length}/${tasks.length}</b>`;
  $('#context').innerHTML=`<section class="panel test-panel">
    ${progress()}<div class="divider"></div>
    ${next?`<small>Próxima etapa</small><h3>${esc(next[1])}</h3><p>${esc(next[3])}</p>
    ${btn('Continuar teste','start',next[0],'solid')}`:`<p>Você passou pelas oito etapas. Conte como foi a experiência.</p>${btn('Avaliar a beta','feedback','','solid')}`}
    ${btn('Ver roteiro completo','guide','','quiet')}</section>
    <section class="panel settings"><div class="row"><h3>Seu perfil</h3>${tag(state.plan==='premium'?'Premium':'Free')}</div>
    <div class="chips">${state.genres.length?state.genres.map(tag).join(''):'<small>Escolha seus gêneros.</small>'}</div>
    <div class="divider"></div>
    ${[['community','Comunidade'],['friends','Amizades'],['dating','Dating'],['radar','Radar']].map(([key,label])=>`<div class="row mode"><span>${label}</span><span class="${state[key]?'status':'small'}">${state[key]?'Ativo':'Desligado'}</span></div>`).join('')}
    <button class="quiet" data-tab="profile">Preferências</button></section>`;
}
const defaults=()=>({tab:'community',genres:['Deep House','Soulful House'],favorites:['Delano Smith','Chic'],saved:[],connected:[],community:true,radar:false,friends:false,dating:false,regions:{friends:false,dating:false},mode:'friends',plan:'premium',theme:true,city:'São Paulo',area:'city',cep:'',radius:10,kind:'events',venueType:'Todos',sort:'recommended',radarQuery:'',radarStatus:'idle',seen:{friends:[],dating:[]},blocked:[],matches:[],checked:[]});
let state=defaults();const storageKey='waviaDemo:v1';let messages={};let toastTimer;
try{const saved=JSON.parse(localStorage.getItem(storageKey)||'null');if(saved&&saved.genres&&saved.regions&&saved.seen)state={...state,...saved,plan:saved.previewVersion===2&&saved.plan==='free'?'free':'premium',tab:'community',radarStatus:'idle',cep:'',radarQuery:''}}catch{}
state.checked=tasks.map(t=>t[0]).filter(key=>Array.isArray(state.checked)&&state.checked.includes(key));
function persist(){try{const {cep,radarQuery,...safe}=state;localStorage.setItem(storageKey,JSON.stringify({...safe,previewVersion:2}))}catch{}}
const tag=t=>'<span class="pill">'+esc(t)+'</span>';
const chip=(label,action,value,active=false,disabled=false)=>'<button class="chip '+(active?'selected':'')+'" data-action="'+action+'" data-value="'+esc(value)+'" aria-pressed="'+active+'" '+(disabled?'disabled':'')+'>'+esc(label)+'</button>';
const btn=(label,action,value='',style='outline',disabled=false)=>'<button class="'+style+'" data-action="'+action+'" data-value="'+esc(value)+'" '+(disabled?'disabled':'')+'>'+esc(label)+'</button>';
const toggle=(key,active,label,description)=>'<div class="toggle-line"><div><strong>'+esc(label)+'</strong><p>'+esc(description)+'</p></div><button class="switch '+(active?'on':'')+'" data-action="toggle" data-value="'+esc(key)+'" role="switch" aria-checked="'+active+'" aria-label="'+esc(label)+'"></button></div>';
const head=(title,sub)=>'<div class="page-head"><h1>'+esc(title)+'</h1><p>'+esc(sub)+'</p></div>';
const notice=(body,type='shield')=>'<div class="notice">'+icon(type)+'<span>'+esc(body)+'</span></div>';
const empty=(title,desc,ico,action='')=>'<div class="empty"><span class="large-icon">'+icon(ico)+'</span><h2>'+esc(title)+'</h2><p>'+esc(desc)+'</p>'+action+'</div>';
const dateLabel=e=>new Date(e.starts_at).toLocaleDateString('pt-BR',{day:'2-digit',month:'short'}).replace('.','');
function ranked(rows,city='',query='',sort='recommended'){return WaviaEngine.eventList(rows,city,query,state.favorites.map(label=>({kind:'artist',label})),state.genres,sort)}
function done(key){if(!state.checked.includes(key))state.checked.push(key)}
function notify(msg){const t=$('#toast');t.textContent=msg;t.classList.add('show');clearTimeout(toastTimer);toastTimer=setTimeout(()=>t.classList.remove('show'),3100)}
function renderNav(){for(const id of ['desktop-nav','mobile-nav'])document.getElementById(id).innerHTML=tabs.map(([id,label,ic])=>'<button data-tab="'+id+'" class="nav-button '+(state.tab===id?'active':'')+'" '+(state.tab===id?'aria-current="page"':'')+'>'+icon(ic)+'<span>'+label+'</span></button>').join('');$('#section-label').textContent=tabs.find(t=>t[0]===state.tab)[1]}
function library(){return head('Sua biblioteca','Quanto mais gostos você escolhe, mais o WAVIA se adapta.')+'<div class="panel"><h2>Meus gêneros</h2><p class="small">A seleção altera a sintonia e o tema da interface.</p><div class="divider"></div><div class="genre-prefs">'+genres.map(g=>chip(g,'genre',g,state.genres.includes(g))).join('')+'</div></div><div class="section-title"><h2>Artistas favoritos</h2>'+tag(state.favorites.length+' favoritos')+'</div><div class="panel stack">'+artists.map(([a,g])=>'<div class="row"><div class="mini-track"><span class="cover">'+icon('music')+'</span><div><strong>'+esc(a)+'</strong><small>'+esc(g)+'</small></div></div><button class="quiet '+(state.favorites.includes(a)?'saved':'')+'" data-action="favorite" data-value="'+esc(a)+'" aria-pressed="'+state.favorites.includes(a)+'">'+icon(state.favorites.includes(a)?'check':'plus')+'<span>'+ (state.favorites.includes(a)?'Salvo':'Favoritar')+'</span></button></div>').join('')+'</div><div class="section-title"><h2>Conectar streaming</h2></div>'+notice('Conexões simuladas. Não será solicitada senha ou acesso à conta real.')+'<div class="provider-list" style="margin-top:12px">'+providers.map((p,i)=>'<div class="provider"><span class="provider-symbol" style="background:'+['#b62345','#226845','#6741b1','#a6376c'][i]+'">'+['▶','♫','♪','♬'][i]+'</span><strong>'+esc(p)+'</strong><span class="small">'+(state.connected.includes(p)?'Conectado · simulação':'Não conectado')+'</span>'+btn(state.connected.includes(p)?'Desconectar':'Simular conexão','stream',p,state.connected.includes(p)?'quiet':'outline')+'</div>').join('')+'</div>'}
function affinity(p){const a=p.artists.filter(x=>state.favorites.includes(x)),g=p.genres.filter(x=>state.genres.includes(x)),style=p.genres.some(x=>state.genres.some(y=>WaviaEngine.familyByGenre.get(WaviaEngine.key(x))&&WaviaEngine.familyByGenre.get(WaviaEngine.key(x))===WaviaEngine.familyByGenre.get(WaviaEngine.key(y))));return {score:a.length||g.length?Math.min(98,36+a.length*21+g.length*10):style?14:0,common:[...a,...g],style}}
function match(){const m=state.mode,enabled=state[m],chats=state.matches.filter(x=>x.mode===m&&enabled);let list=people.filter(p=>!state.blocked.includes(p.id)&&!state.seen[m].includes(p.id)&&(!state.regions[m]||p.region)).map(p=>({...p,...affinity(p)})).filter(p=>p.score>0).sort((a,b)=>b.score-a.score);return head('Sintonia','Conecte-se por gosto musical, no seu ritmo.')+'<div class="chips">'+chip('Amizades','match-mode','friends',m==='friends')+chip('Dating','match-mode','dating',m==='dating')+'</div><div class="panel" style="margin:14px 0">'+toggle(m,enabled,m==='friends'?'Descobrir amizades':'Dating',m==='friends'?'Conheça pessoas com afinidade musical.':'Namoro é opcional e começa desligado.')+(enabled?'<div class="divider"></div>'+toggle('region-'+m,state.regions[m],'Somente minha região','Simulação de área aproximada, sem GPS ou mapa de pessoas.'):'')+'</div>'+(!enabled?empty(m==='friends'?'Amizades desativadas':'Dating desativado','Ative esta modalidade quando quiser. A outra continua independente.','users',btn('Ativar '+(m==='friends'?'amizades':'Dating'),'toggle',m,'solid')):!list.length?empty('Nenhum novo perfil','Altere seus gostos ou reinicie as sugestões desta demonstração.','users',btn('Ver novamente','reset-seen',m)):list.map(p=>'<article class="card person" style="margin-bottom:14px"><div class="person-top"><span class="person-avatar">'+esc(p.initials)+'</span><div><h2>'+esc(p.name)+', '+p.age+'</h2><small>Perfil fictício • adulto</small><div class="metric">'+p.score+'%</div><span class="small">Afinidade musical simulada</span></div></div><div class="person-body"><p>'+esc(p.bio)+'</p><div class="chips">'+p.genres.map(tag).join('')+'</div><div class="reason">'+esc(p.common.length?'Em comum: '+p.common.join(' · '):'Estilo relacionado')+'</div><div class="actions">'+btn('Gostei','like',p.id,'solid')+btn('Pular','skip',p.id)+btn('Bloquear','block',p.id,'quiet')+'</div></div></article>').join(''))+'<div class="section-title"><h2>Conversas de teste</h2></div>'+(chats.length?'<div class="stack">'+chats.map(v=>'<div class="panel row"><div><strong>'+esc(people.find(p=>p.id===v.id)?.name||'Perfil')+'</strong><p class="small">'+(v.mode==='friends'?'Amizades':'Dating')+' · simulação</p></div>'+btn('Conversar','chat',v.id+'|'+v.mode,'solid')+'</div>').join('')+'</div>':empty('Nenhuma conversa','Uma conversa aparece após uma sintonia mútua simulada.','msg'))}
function radarRows(){let source=state.kind==='events'?catalog:venues;const near=state.area!=='city';let city=state.area==='cep'?'São Paulo':state.city;let rows=source.filter(e=>e.city===city&&(!near||e.distanceKm<=state.radius));if(state.kind==='events')return ranked(rows,city,state.radarQuery,state.sort);return rows.filter(v=>(state.venueType==='Todos'||v.type===state.venueType)&&WaviaEngine.key(v.name).includes(WaviaEngine.key(state.radarQuery))).sort((a,b)=>a.distanceKm-b.distanceKm)}
function radar(){let rows=state.radarStatus==='ready'?radarRows():[];const map='<div class="map" aria-label="Mapa ilustrativo dos pontos públicos fictícios">'+rows.slice(0,6).map((r,i)=>'<button class="pin" aria-label="'+esc(r.title||r.name)+'" data-action="'+(state.kind==='events'?'event':'venue')+'" data-value="'+esc(r.id)+'" style="left:'+([18,54,33,78,15,66][i])+'%;top:'+([24,52,65,18,73,25][i])+'%"><span>'+(i+1)+'</span></button>').join('')+'<span class="map-label">Mapa ilustrativo • sem Google Maps</span></div>';
return head('Radar','Encontre eventos e espaços musicais na região escolhida.')+'<div class="panel">'+toggle('radar',state.radar,'Radar','Ative somente quando quiser pesquisar eventos.')+'</div>' + (!state.radar?'<div style="margin-top:16px">'+empty('Radar desligado','A localização permanece desativada. Use cidade ou CEP mesmo após ligar o Radar.','radar',btn('Ativar Radar','toggle','radar','solid'))+'</div>':'<div class="stack" style="margin-top:16px"><div class="panel stack"><div class="chips">'+chip('Eventos','radar-kind','events',state.kind==='events')+chip('Locais musicais','radar-kind','venues',state.kind==='venues')+'</div><div class="chips">'+chip('Cidade','area','city',state.area==='city')+chip('CEP','area','cep',state.area==='cep')+chip('GPS simulado','area','gps',state.area==='gps')+'</div>'+(state.area==='cep'?'<label><span class="label">CEP fictício de teste</span><input id="cep" autocomplete="off" placeholder="01000-000" inputmode="numeric" value="'+esc(state.cep)+'" maxlength="9"></label>':'<label><span class="label">Cidade de demonstração</span><select id="city">'+['São Paulo','Rio de Janeiro','Curitiba'].map(c=>'<option '+(c===state.city?'selected':'')+'>'+c+'</option>').join('')+'</select></label>')+(state.area!=='city'?'<div class="chips">'+[5,10,25,50].map(r=>chip(r+' km'+(r>10?' · Premium':''),'radius',r,state.radius===r,r>10&&state.plan==='free')).join('')+'</div>':'')+(state.area==='gps'?notice('Nenhuma solicitação ao GPS do aparelho. Você pode simular autorização ou negar.','pin')+btn('Simular permissão negada','deny','', 'quiet'):'')+(state.kind==='venues'?'<div class="chips">'+['Todos','Casas de shows','Música ao vivo','Clubes'].map(c=>chip(c,'venue-type',c,state.venueType===c)).join('')+'</div>':'')+btn(state.kind==='events'?'Buscar eventos':'Buscar locais','radar-search','','solid')+'</div>'+(state.radarStatus==='denied'?notice('Permissão negada (simulação). Pesquise por cidade ou CEP.','pin'):state.radarStatus==='invalid'?notice('Use o CEP de teste 01000-000 ou altere para cidade.','pin'):state.radarStatus==='ready'?'<div class="panel stack"><div class="row"><h2>Resultados</h2>'+tag(rows.length+(state.kind==='events'?' eventos':' locais'))+'</div><label><span class="label">Filtrar resultados</span><input id="radar-query" placeholder="Artista, evento ou lugar" value="'+esc(state.radarQuery)+'"></label>'+(state.kind==='events'?'<div class="chips">'+chip('Para você','sort','recommended',state.sort==='recommended')+chip('Em breve','sort','upcoming',state.sort==='upcoming')+(state.area!=='city'?chip('Mais próximos','sort','nearby',state.sort==='nearby'):'')+'</div>':'')+map+(!rows.length?empty('Nenhum resultado','Tente ampliar o raio ou alterar a busca.','search'):state.kind==='events'?'<div class="grid">'+rows.map(eventCard).join('')+'</div>':'<div class="stack">'+rows.map(v=>'<div class="card row"><div><strong>'+esc(v.name)+'</strong><p>'+esc(v.type)+' · '+esc(v.city)+'</p></div>'+btn('Detalhes','venue',v.id)+'</div>').join('')+'</div>')+'</div>':'')+'</div>')}
function profile(){return head('Seu perfil','Gerencie sua experiência, privacidade e plano de demonstração.')+'<div class="panel row"><span class="avatar" style="width:64px;height:64px;font-size:22px">WV</span><div style="flex:1"><h2>Perfil de teste</h2><p>Conta fictícia adulta · somente teste</p></div>'+tag(state.plan==='premium'?'Premium demo':'Free demo')+'</div><div class="section-title"><h2>Privacidade e aparência</h2></div><div class="panel">'+toggle('community',state.community,'Comunidade','Recomendações sem GPS.')+'<div class="divider"></div>'+toggle('radar',state.radar,'Radar','Consulta de lugares e eventos.')+'<div class="divider"></div>'+toggle('friends',state.friends,'Amizades','Descoberta de perfis com música em comum.')+'<div class="divider"></div>'+toggle('dating',state.dating,'Dating','Independente de Amizades.')+'<div class="divider"></div>'+toggle('theme',state.theme,'Tema adaptável','Paleta baseada em suas preferências musicais.')+'</div><div class="section-title"><h2>Plano de demonstração</h2></div><div class="panel stack"><p>Simule Free ou Premium para experimentar os limites do Radar. Nenhuma compra ou cobrança.</p><div class="chips">'+chip('Free','plan','free',state.plan==='free')+chip('Premium','plan','premium',state.plan==='premium')+'</div><p class="small">Free: 5 e 10 km. Premium: 25 e 50 km. Recursos de privacidade permanecem gratuitos.</p></div><div class="section-title"><h2>Sobre esta beta</h2></div><div class="panel stack">'+notice('Esta interface não verifica idade, não consulta GPS, não envia mensagens, não conecta streaming real e não realiza pagamentos. Todos os perfis e eventos são fictícios.')+btn('Abrir roteiro de teste','guide')+btn('Avaliar a beta','feedback')+btn('Reiniciar demonstração','reset','','danger')+'</div>'}

function render(){
  const focused=document.activeElement;
  const action=focused?.dataset?.action, value=focused?.dataset?.value;
  renderNav();const pal=state.theme?WaviaEngine.palette(state.genres):['#1a0a36','#280d4f','#151030'];document.documentElement.style.setProperty('--glow',pal[1]);$('#main').innerHTML=({community,library,match,radar,profile})[state.tab]();renderContext();persist();
  if(action&&!focused.isConnected&&!$('#modal').open){
    const control=[...document.querySelectorAll('button[data-action]')].find(b=>b.dataset.action===action&&b.dataset.value===value&&b.offsetWidth);
    control?.focus({preventScroll:true});
  }
}
function dialog(title,body){$('#modal').setAttribute('aria-label',title);$('#modal').scrollTop=0;$('#modal-content').innerHTML='<div class="dialog-content"><h2>'+esc(title)+'</h2>'+body+'</div>';if(!$('#modal').open)$('#modal').showModal()}
function closeDialog(){if($('#modal').open)$('#modal').close()}
function eventDialog(id){let e=catalog.find(x=>x.id===id);if(!e)return;dialog(e.title,tag('Evento fictício')+'<p>'+esc(e.city+' · '+e.venue+' · '+dateLabel(e))+'</p><p>'+esc(e.description)+'</p><div class="chips">'+e.genres.map(tag).join('')+'</div>'+notice('Nenhum evento, ingresso ou trajeto externo real está disponível neste ambiente.')+btn(state.saved.includes(id)?'Remover dos salvos':'Salvar evento','save',id,'solid'))}

function chatDialog(id,mode){const p=people.find(v=>v.id===id);if(!p||state.blocked.includes(id)||!state[mode]||!state.matches.some(v=>v.id===id&&v.mode===mode))return notify('Conversa indisponível.');const k=id+'|'+mode;dialog('Conversa com '+p.name,'<p class="small">Chat fictício, sem envio ou armazenamento remoto. Não informe dados pessoais.</p><div class="chat-log"><div class="bubble">Olá! O que você está ouvindo hoje?</div>'+(messages[k]||[]).map(x=>'<div class="bubble me">'+esc(x)+'</div><div class="bubble">Recebido na simulação.</div>').join('')+'</div><label><span class="label">Mensagem de teste</span><input id="chat-input" maxlength="200" placeholder="Escreva uma mensagem fictícia"></label>'+btn('Simular envio','send',k,'solid'))}
function go(tab){if(!tabs.some(t=>t[0]===tab))return;state.tab=tab;render();window.scrollTo(0,0);$('#main').focus({preventScroll:true})}
function resetRadar(){state.radarStatus='idle';state.radarQuery=''}
document.addEventListener('click',e=>{const el=e.target.closest('button[data-tab],button[data-action]');if(!el||el.disabled)return;if(el.dataset.tab){closeDialog();go(el.dataset.tab);return}const a=el.dataset.action,v=el.dataset.value;
switch(a){
case 'close':closeDialog();return;
case 'guide':guide();return;
case 'event':
  if(state.tab==='community'){done('community');renderContext();persist()}
  eventDialog(v);return;
case 'start':openStep(v);return;
case 'feed':savedOnly=v==='saved';break;
case 'feedback':feedbackDialog();return;
case 'rate':
  feedback.rating=Number(v);
  $('.stars').innerHTML=stars();
  $('.stars [aria-pressed="true"]').focus({preventScroll:true});
  $('#modal [data-action="copy"]').disabled=false;
  $('#copy-status').textContent='Nota escolhida · '+v+' de 5';
  return;
case 'copy':copyFeedback();return;
case 'venue':{const x=venues.find(r=>r.id===v);if(x)dialog(x.name,'<p>'+esc(x.type+' · '+x.city)+'</p>'+notice('Este local e o mapa são simulados; não há endereço nem rota real.','pin'));return}
case 'save':state.saved=state.saved.includes(v)?state.saved.filter(x=>x!==v):[...state.saved,v];notify(state.saved.includes(v)?'Evento salvo.':'Evento removido.');render();if($('#modal').open)eventDialog(v);return;
case 'genre':state.genres=state.genres.includes(v)?state.genres.filter(x=>x!==v):[...state.genres,v];break;
case 'favorite':state.favorites=state.favorites.includes(v)?state.favorites.filter(x=>x!==v):[...state.favorites,v];done('favorite');break;
case 'stream':if(state.connected.includes(v)){state.connected=state.connected.filter(x=>x!==v);notify('Conexão de teste removida.')}else{state.connected.push(v);done('stream');notify('Conexão simulada. Nenhuma conta real foi acessada.')}break;
case 'toggle':if(v.startsWith('region-')){const m=v.slice(7);if(state[m]){state.regions[m]=!state.regions[m];done('privacy')}}else if(['community','radar','friends','dating','theme'].includes(v)){state[v]=!state[v];if(v==='radar')resetRadar();if(['friends','dating'].includes(v)){if(state[v])done('match');else state.regions[v]=false}}break;
case 'match-mode':state.mode=v;break;
case 'reset-seen':state.seen[v]=[];break;
case 'skip':state.seen[state.mode].push(v);notify('Perfil pulado.');break;
case 'block':state.blocked.push(v);state.matches=state.matches.filter(x=>x.id!==v);notify('Perfil fictício bloqueado.');break;
case 'like':{const p=people.find(x=>x.id===v);state.seen[state.mode].push(v);if(p?.mutual&&!state.matches.some(x=>x.id===v&&x.mode===state.mode)){state.matches.push({id:v,mode:state.mode});render();dialog('Vocês estão na mesma frequência!','<p>Sintonia mútua fictícia com '+esc(p.name)+'.</p>'+btn('Abrir conversa','chat',v+'|'+state.mode,'solid'));return}notify('Interesse simulado registrado.');break}
case 'chat':{const [id,mode]=v.split('|');chatDialog(id,mode);return}
case 'send':{const [id,mode]=v.split('|');let input=$('#chat-input'),value=input?.value.trim();if(!value)return;if(!messages[v])messages[v]=[];messages[v].push(value.slice(0,200));chatDialog(id,mode);return}
case 'radar-kind':state.kind=v;resetRadar();break;
case 'area':state.area=v;if(v==='city'&&state.sort==='nearby')state.sort='recommended';resetRadar();break;
case 'radius':if(Number(v)<=10||state.plan==='premium'){state.radius=Number(v);resetRadar()}break;
case 'venue-type':state.venueType=v;break;
case 'sort':state.sort=v;break;
case 'deny':state.radarStatus='denied';done('location');break;
case 'radar-search':if(state.area==='cep'&&state.cep.replace(/\D/g,'')!=='01000000'){state.radarStatus='invalid';break}state.radarStatus='ready';if(state.kind==='events')done('radar');break;
case 'plan':if(state.plan===v)return;state.plan=v;if(v==='free'&&state.radius>10)state.radius=10;resetRadar();done('plan');break;
case 'reset':dialog('Reiniciar beta?','<p>Isso apaga suas escolhas de demonstração guardadas neste navegador.</p>'+btn('Reiniciar agora','reset-confirm','','danger')+btn('Cancelar','close'));return;
case 'reset-confirm':state=defaults();messages={};savedOnly=false;feedback={rating:0,area:'Geral',comment:''};try{localStorage.removeItem(storageKey)}catch{}closeDialog();go('community');notify('Beta reiniciada.');return;
}
render();
});
document.addEventListener('change',e=>{if(e.target.id==='feedback-area'){feedback.area=e.target.value;$('#copy-status').textContent=''}if(e.target.id==='city'){state.city=e.target.value;resetRadar();render()}if(e.target.matches('[data-task]')){const k=e.target.dataset.task;if(e.target.checked)done(k);else state.checked=state.checked.filter(x=>x!==k);renderContext();$('#test-progress').innerHTML=progress();persist()}});
document.addEventListener('input',e=>{if(e.target.id==='feedback-text'){feedback.comment=e.target.value;$('#copy-status').textContent=''}if(e.target.id==='cep'){state.cep=e.target.value;return}if(e.target.id==='radar-query'){const pos=e.target.selectionStart;state.radarQuery=e.target.value;render();const next=$('#radar-query');if(next){next.focus();next.setSelectionRange(pos,pos)}}});
$('#modal').addEventListener('click',e=>{if(e.target===$('#modal'))closeDialog()});
render();
