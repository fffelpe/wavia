import BetaServices from './BetaServices';
import BetaRadarMap from './BetaRadarMap';
import BetaLiveRadar from './BetaLiveRadar';
import React, { useMemo, useReducer, useState } from 'react';
import { Modal, Platform, Pressable, ScrollView, Share, StyleSheet, Switch, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import { Image } from 'expo-image';
import { StatusBar } from 'expo-status-bar';
import model from '../beta/model';
import hero from '../beta/hero';

const { genres, artists, providers, cities, tasks, people, categories, catalog, initial, reduce, radiusAllowed, community, radarResults, suggestions, canChat, feedback, palette } = model;
const accent = '#a990ff', muted = '#b5adcc', white = '#faf7ff', line = '#493b65', panel = '#211a35';
const nav = [['community','◉','Comunidade'],['library','♫','Biblioteca'],['match','♡','Sintonia'],['radar','◎','Radar'],['profile','◌','Perfil']];
const modeName = mode=>mode==='friends'?'Amizades':'Dating';
const dateLabel = date=>date?.slice(0,10).split('-').reverse().join('/');
function Button({label,onPress,secondary=false,disabled=false,style}) {
 return <Pressable accessibilityRole="button" accessibilityState={{disabled}} disabled={disabled} onPress={onPress} style={({pressed})=>[styles.button,secondary&&styles.secondary,disabled&&styles.disabled,pressed&&styles.pressed,style]}><Text style={[styles.buttonText,secondary&&styles.secondaryText]}>{label}</Text></Pressable>;
}
function Chip({label,selected,onPress,disabled=false}) {
 return <Pressable accessibilityRole="button" accessibilityState={{selected,disabled}} disabled={disabled} onPress={onPress} style={[styles.chip,selected&&styles.chipOn,disabled&&styles.disabled]}><Text style={[styles.chipText,selected&&styles.chipTextOn]}>{label}</Text></Pressable>;
}
function Toggle({title,detail,value,onChange}) {
 return <View style={styles.toggle}><View style={styles.grow}><Text style={styles.label}>{title}</Text>{detail&&<Text style={styles.muted}>{detail}</Text>}</View><Switch accessibilityLabel={title} value={value} trackColor={{false:'#514663',true:'#7d5be1'}} thumbColor={white} onValueChange={onChange}/></View>;
}
function Heading({title,detail}) {return <View style={styles.sectionHeading}><Text style={styles.h2}>{title}</Text>{detail&&<Text style={styles.muted}>{detail}</Text>}</View>;}
function Note({children}) {return <View style={styles.note}><Text style={styles.noteText}>{children}</Text></View>;}
function DemoMap({items,kind,onSelect}) {
 return <View style={styles.map} accessibilityLabel="Diagrama de locais fictícios, sem coordenadas reais">
  <View style={styles.road1}/><View style={styles.road2}/><View style={styles.road3}/><View style={styles.road4}/><View style={styles.circleOuter}/><View style={styles.circleInner}/>
  <Text style={styles.mapLegend}>MAPA ILUSTRATIVO</Text>
  <View style={styles.pins}>{items.slice(0,6).map((x,i)=><Pressable key={x.id} accessibilityRole="button" accessibilityLabel={x.title||x.name} onPress={()=>onSelect(x,kind)} style={[styles.pin,{marginTop:i%2?28:0}]}><Text style={styles.pinText}>{i+1}</Text></Pressable>)}</View>
  <Text style={styles.mapFooter}>Somente locais fictícios · sem GPS</Text>
 </View>;
}
export default function WaviaBeta({ verified = false, onLogout, onFeedback, onAccessLost } = {}) {
 const [state,dispatch]=useReducer(reduce,verified,v=>v?reduce(initial(),{type:'enter',adult:true}):initial());
 const [adult,setAdult]=useState(false),[modal,setModal]=useState(null),[rating,setRating]=useState(0),[comment,setComment]=useState(''),[chat,setChat]=useState(''),[notice,setNotice]=useState(''),[report,setReport]=useState('');
 const [feedbackBusy,setFeedbackBusy]=useState(false);
 const events=useMemo(()=>catalog(),[]);
 const recommended=useMemo(()=>community(state,events),[state,events]);
 const results=useMemo(()=>state.tab==='radar'&&state.radar?radarResults(state,events):[],[state,events]);
 const matches=useMemo(()=>state.tab==='match'?suggestions(state):[],[state]);
 const colors=state.theme?palette(state.genres):['#19112f','#211638','#111025'];
 const act=(type,value,extra={})=>dispatch({type,value,...extra});
 const open=(type,item)=>{setNotice('');setModal({type,item});};
 const close=()=>{setChat('');setReport('');setNotice('');setModal(null);};
 const selectResult=(item,kind)=>open(kind==='venues'?'venue':'event',item);
 const feature=(label,description,value)=> <Toggle title={label} detail={description} value={state[value]} onChange={()=>act('toggle',value)}/>;
 const genresControl= <View style={styles.chips}>{genres.map(g=><Chip key={g} label={g} selected={state.genres.includes(g)} onPress={()=>act('genre',g)}/>)}</View>;
 const eventCard=(e,showDistance=false)=><View key={e.id} style={styles.event}>
  <Pressable accessibilityRole="button" style={styles.grow} onPress={()=>open('event',e)}>
   <Text style={styles.kicker}>{e.genres.join(' · ')||'Música'}</Text>
   <Text style={styles.label}>{e.title}</Text><Text style={styles.muted}>{dateLabel(e.starts_at)} · {e.venue}</Text>
   {showDistance&&<Text style={styles.muted}>{e.distanceKm.toFixed(1)} km (simulados)</Text>}
   {e.reasons?.length>0&&<Text style={styles.reason}>{e.reasons[0]}</Text>}
  </Pressable>
  <Pressable accessibilityRole="button" accessibilityLabel={state.saved.includes(e.id)?'Remover dos salvos':'Salvar '+e.title} onPress={()=>act('save',e.id)} hitSlop={10}><Text style={styles.save}>{state.saved.includes(e.id)?'★':'☆'}</Text></Pressable>
 </View>;
 async function shareFeedback(){
  if(onFeedback){
    if(feedbackBusy)return;
    if(!Number.isInteger(rating)||rating<1||rating>5){setNotice('Escolha uma nota de 1 a 5.');return;}
    setFeedbackBusy(true);setNotice('Enviando avaliação…');
    try {await onFeedback(rating,comment);setNotice('Avaliação salva. Você pode atualizá-la durante o teste.');}
    catch {setNotice('Não foi possível confirmar o envio. Tente novamente.');}
    finally {setFeedbackBusy(false);}
    return;
  }
  const text=feedback(state,rating,comment);
  if(!text){setNotice('Escolha uma nota e escreva um comentário.');return;}
  setReport(text);
  if(Platform.OS==='web'){setNotice('Selecione o texto abaixo e copie para enviar ao responsável pelo teste.');return;}
  try {await Share.share({message:text});setNotice('Confira o destinatário antes de enviar.');} catch {setNotice('Não foi possível abrir o compartilhamento. Copie o relatório abaixo.');}
 }
 const page = ()=>{
  if(state.tab==='community')return <>
   <Heading title="Sua comunidade" detail="Descobertas que acompanham seu gosto musical."/>
   {state.community?<>
    {recommended[0]&&<Pressable accessibilityRole="button" onPress={()=>open('event',recommended[0])} style={styles.hero}>
      <Image source={{uri:hero}} contentFit="cover" style={StyleSheet.absoluteFillObject} accessibilityLabel="Ilustração de pista de música com luzes violetas"/>
      <LinearGradient colors={['#110b1900','#150d29ed']} style={styles.heroContent}><Text style={styles.heroTag}>PARA VOCÊ</Text><Text style={styles.heroTitle}>{recommended[0].title}</Text><Text style={styles.heroDescription}>{recommended[0].genres.join(' · ')} · {dateLabel(recommended[0].starts_at)}</Text><Text style={styles.reason}>{recommended[0].reasons?.[0]||'Explore novas frequências'}</Text></LinearGradient>
    </Pressable>}
    <Heading title="Seus estilos"/>{genresControl}
    <Heading title="Eventos recomendados"/>{recommended.map(e=>eventCard(e))}
    {!recommended.length&&<Note>Experimente alterar os estilos ou artistas favoritos.</Note>}
   </>:<><Note>A Comunidade está pausada.</Note><Button label="Ativar Comunidade" onPress={()=>act('toggle','community')}/></>}
  </>;
  if(state.tab==='library')return <>
   <Heading title="Sua biblioteca" detail="A sintonia muda quando você escolhe novos favoritos."/>
   <View style={styles.stats}><View style={styles.stat}><Text style={styles.number}>{state.favorites.length}</Text><Text style={styles.muted}>Artistas favoritos</Text></View><View style={styles.stat}><Text style={styles.number}>{state.saved.length}</Text><Text style={styles.muted}>Eventos salvos</Text></View></View>
   <Heading title="Estilos musicais"/>{genresControl}
   <Heading title="Artistas" detail="Toque na estrela para ajustar as recomendações."/>
   {artists.map(([name,genre],i)=><Pressable key={name} accessibilityRole="button" accessibilityState={{selected:state.favorites.includes(name)}} onPress={()=>act('favorite',name)} style={styles.event}><View style={[styles.avatar,{backgroundColor:['#463b83','#553b6c','#27606a','#633d55'][i%4]}]}><Text style={styles.avatarText}>{name.split(' ').slice(0,2).map(x=>x[0]).join('')}</Text></View><View style={styles.grow}><Text style={styles.label}>{name}</Text><Text style={styles.muted}>{genre}</Text></View><Text style={styles.save}>{state.favorites.includes(name)?'★':'☆'}</Text></Pressable>)}
   <Heading title="Serviços de música"/>{verified?<BetaServices/>:<><Note>Conexões simuladas. Nenhuma conta, senha ou histórico real é solicitado.</Note>
   {providers.map(p=><View key={p} style={styles.toggle}><View style={styles.grow}><Text style={styles.label}>{p}</Text><Text style={styles.muted}>{state.connected.includes(p)?'Conectado (simulação)':'Não conectado'}</Text></View><Button secondary label={state.connected.includes(p)?'Desconectar':'Simular'} onPress={()=>act('stream',p)}/></View>)}
   </>}
   <Heading title="Eventos salvos"/>{events.filter(e=>state.saved.includes(e.id)).map(e=>eventCard(e))}{!state.saved.length&&<Text style={styles.muted}>Você ainda não salvou eventos.</Text>}
  </>;
  if(state.tab==='match')return <>
   <Heading title="Encontre sua sintonia" detail="Amizades e Dating são modalidades independentes e opcionais."/>
   <View style={styles.chips}>{['friends','dating'].map(mode=><Chip key={mode} label={modeName(mode)} selected={state.mode===mode} onPress={()=>act('mode',mode)}/>)}</View>
   <View style={styles.card}>{feature('Ativar '+modeName(state.mode),'Somente perfis fictícios nesta beta.',state.mode)}{state[state.mode]&&<Toggle title="Região aproximada" detail="Filtro fictício; não solicita a localização do aparelho." value={state.regions[state.mode]} onChange={()=>act('region',state.mode)}/>}</View>
   {state[state.mode]?<>
    <Heading title="Pessoas em sintonia"/>
    {matches.map(p=><View key={p.id} style={styles.person}><View style={styles.personTop}><View style={styles.personAvatar}><Text style={styles.personInitial}>{p.initials}</Text></View><View style={styles.grow}><Text style={styles.personName}>{p.name}, {p.age}</Text><Text style={styles.muted}>Perfil fictício</Text></View><View style={styles.affinity}><Text style={styles.score}>{p.score}%</Text><Text style={styles.muted}>sintonia</Text></View></View><Text style={styles.body}>{p.bio}</Text><Text style={styles.reason}>{p.common.length?'Em comum: '+p.common.join(' · '):'Estilos musicais relacionados'}</Text><View style={styles.actions}><Button label="Pular" secondary style={styles.grow} onPress={()=>act('vote',p.id,{vote:'skip'})}/><Button label="Curtir" style={styles.grow} onPress={()=>act('vote',p.id,{vote:'like'})}/></View><Pressable accessibilityRole="button" onPress={()=>open('block',p)}><Text style={styles.link}>Bloquear perfil</Text></Pressable></View>)}
    {!matches.length&&<><Note>Nenhuma nova sugestão com estes filtros. Altere seus favoritos ou repita o teste.</Note><Button secondary label="Rever sugestões" onPress={()=>act('resetSeen')}/></>}
    <Heading title="Conversas simuladas"/>
    {state.matches.filter(m=>m.mode===state.mode&&canChat(state,m.id,m.mode)).map(m=><Pressable key={m.id} accessibilityRole="button" onPress={()=>open('chat',m)} style={styles.event}><View style={styles.avatar}><Text style={styles.avatarText}>{people.find(p=>p.id===m.id).initials}</Text></View><View style={styles.grow}><Text style={styles.label}>{people.find(p=>p.id===m.id).name}</Text><Text style={styles.reason}>Interesse mútuo simulado</Text></View><Text style={styles.save}>›</Text></Pressable>)}
    {!state.matches.some(m=>m.mode===state.mode)&&<Text style={styles.muted}>A conversa aparece quando existe interesse mútuo.</Text>}
   </>:<Note>Ative esta modalidade para explorar a compatibilidade musical, sem perfis reais.</Note>}
  </>;
  if(state.tab==='radar')return <>
   <Heading title="Radar" detail="Descubra eventos e espaços musicais."/>
   <View style={styles.card}>{feature('Ativar Radar','O acesso à localização real está desligado nesta beta.','radar')}</View>
   {state.radar&&<>
    <View style={styles.chips}><Chip label="Eventos" selected={state.kind==='events'} onPress={()=>act('radarKind','events')}/><Chip label="Locais musicais" selected={state.kind==='venues'} onPress={()=>act('radarKind','venues')}/></View>
    <Heading title="Onde buscar?"/><View style={styles.chips}>{[['city','Cidade'],['cep','CEP'],['gps','GPS simulado']].map(([v,label])=><Chip key={v} label={label} selected={state.area===v} onPress={()=>act('area',v)}/>)}</View>
    {state.area==='cep'?<><Text style={styles.muted}>Use apenas o CEP de teste: 01000-000.</Text><TextInput accessibilityLabel="CEP fictício" placeholder="01000-000" placeholderTextColor={muted} keyboardType="number-pad" value={state.cep} onChangeText={v=>act('cep',v)} style={styles.input}/></>:<View style={styles.chips}>{cities.map(c=><Chip key={c} label={c} selected={state.city===c} onPress={()=>act('city',c)}/>)}</View>}
    {state.area==='city'&&<View style={styles.card}><Toggle title={verified&&Platform.OS==='web'?'Ativar mapa interativo':'Ativar mapa ilustrativo'} detail={verified&&Platform.OS==='web'?'O Google Maps recebe apenas a cidade escolhida e seu IP. Não usamos GPS.':'Diagrama de teste, sem serviço externo.'} value={state.radarMap} onChange={v=>act('radarMap',v)}/></View>}
    {verified&&Platform.OS==='web'&&state.area==='city'&&state.radarMap&&<BetaRadarMap city={state.city}/>}
    {verified&&Platform.OS==='web'&&state.area==='city'&&state.kind==='events'&&<BetaLiveRadar key={state.city} city={state.city} favorites={state.favorites} genres={state.genres} onAccessLost={onAccessLost}/>}
    {state.area!=='city'&&<><Heading title="Raio de busca"/><View style={styles.chips}>{[5,10,25,50].map(r=><Chip key={r} label={r+' km'+(!radiusAllowed(state.plan,r)?' · Premium':'')} disabled={!radiusAllowed(state.plan,r)} selected={state.radius===r} onPress={()=>act('radius',r)}/>)}</View></>}
    {state.area==='gps'&&<Button secondary label="Simular localização negada" onPress={()=>act('deny')}/>}
    <Button label="Buscar no Radar" onPress={()=>act('search')}/>
    {state.radarStatus==='denied'&&<Note>Permissão negada (simulada). Você pode continuar pesquisando por cidade ou CEP.</Note>}
    {state.radarStatus==='invalid'&&<Note>Use o CEP fictício 01000-000 para testar este fluxo.</Note>}
    {state.radarStatus==='ready'&&<>
     <Heading title={state.kind==='events'?'Eventos encontrados':'Locais encontrados'} detail="Resultados de um catálogo fictício. Não servem para planejar visitas ou comprar ingressos."/>
     <TextInput accessibilityLabel="Filtrar resultados fictícios" placeholder="Filtrar resultados" placeholderTextColor={muted} style={styles.input} value={state.query} onChangeText={v=>act('query',v)}/>
     {state.kind==='venues'?<View style={styles.chips}>{categories.map(c=><Chip key={c} label={c} selected={state.category===c} onPress={()=>act('category',c)}/>)}</View>:<View style={styles.chips}>{[['recommended','Relevância'],['upcoming','Data'],['nearby','Distância']].filter(([v])=>v!=='nearby'||state.area!=='city').map(([v,label])=><Chip key={v} label={label} selected={v===state.sort} onPress={()=>act('sort',v)}/>)}</View>}
     {!verified&&state.radarMap&&<DemoMap items={results} kind={state.kind} onSelect={selectResult}/>}
     {results.map((e,i)=>state.kind==='events'?eventCard(e,state.area!=='city'):<Pressable key={e.id} accessibilityRole="button" onPress={()=>open('venue',e)} style={styles.event}><Text style={styles.mapIndex}>{i+1}</Text><View style={styles.grow}><Text style={styles.label}>{e.name}</Text><Text style={styles.muted}>{e.category}{state.area!=='city'?' · '+e.distanceKm+' km (simulados)':''}</Text></View><Text style={styles.save}>›</Text></Pressable>)}
     {!results.length&&<Note>Nenhum resultado. Altere os filtros ou a cidade.</Note>}
    </>}
   </>}
  </>;
  return <>
   <Heading title="Seu perfil" detail="Preferências desta sessão de teste."/>
   <View style={styles.card}>{feature('Comunidade','Eventos e recomendações musicais.','community')}{feature('Radar','Busca fictícia de eventos e locais.','radar')}{feature('Amizades','Sugestões de amizade.','friends')}{feature('Dating','Sugestões de namoro.','dating')}{feature('Tema adaptativo','Cores que acompanham os estilos escolhidos.','theme')}</View>
   <Heading title="Planos de demonstração"/><View style={styles.chips}><Chip label="Free" selected={state.plan==='free'} onPress={()=>act('plan','free')}/><Chip label="Premium" selected={state.plan==='premium'} onPress={()=>act('plan','premium')}/></View><Note>Nenhuma cobrança ou anúncio real. Premium simula raios de 25 e 50 km no Radar.</Note>
   <Heading title="Roteiro do teste" detail={state.checked.length+' de '+tasks.length+' etapas concluídas'}/>
   <View style={styles.track}><View style={[styles.progress,{width:100*state.checked.length/tasks.length+'%'}]}/></View>
   {tasks.map(([id,label])=><Pressable key={id} accessibilityRole="checkbox" accessibilityState={{checked:state.checked.includes(id)}} onPress={()=>act('task',id)} style={styles.checkRow}><View style={[styles.check,state.checked.includes(id)&&styles.checkOn]}><Text style={styles.checkText}>{state.checked.includes(id)?'✓':''}</Text></View><Text style={styles.body}>{label}</Text></Pressable>)}
   <Button label="Enviar feedback" onPress={()=>open('feedback')}/>
   {verified&&<Button label="Encerrar acesso neste aparelho" secondary onPress={onLogout}/>}
   <Button label="Reiniciar teste" secondary onPress={()=>open('reset')}/>
   <Text style={styles.muted}>WAVIA Beta 0.3.0 · 12 convidados · Dados fictícios. As escolhas desta sessão não são persistidas.</Text>
  </>;
 };
 function modalBody(){
  const {type,item}=modal;
  if(type==='event')return <><Text style={styles.h2}>{item.title}</Text><Text style={styles.reason}>{item.genres.join(' · ')}</Text><Text style={styles.body}>{dateLabel(item.starts_at)} · {item.city}</Text><Text style={styles.body}>{item.venue}</Text>{item.reasons?.map(r=><Text key={r} style={styles.reason}>{r}</Text>)}<Note>Evento fictício. Não existe ingresso à venda nesta beta.</Note><Button label={state.saved.includes(item.id)?'Remover dos salvos':'Salvar evento'} onPress={()=>act('save',item.id)}/></>;
  if(type==='venue')return <><Text style={styles.h2}>{item.name}</Text><Text style={styles.body}>{item.city} · {item.category}</Text><Note>Local fictício. Este resultado não aparece no mapa de locais reais.</Note></>;
  if(type==='block')return <><Text style={styles.h2}>Bloquear {item.name}?</Text><Text style={styles.body}>O perfil será ocultado nas duas modalidades e as conversas simuladas serão removidas.</Text><Button label="Confirmar bloqueio" onPress={()=>{act('vote',item.id,{vote:'block'});close();}}/><Button secondary label="Cancelar" onPress={close}/></>;
  if(type==='chat')return <><Text style={styles.h2}>Conversa com {people.find(p=>p.id===item.id).name}</Text><Note>Conversa fictícia. As mensagens ficam apenas nesta sessão e não são enviadas.</Note>{(state.messages[item.id+'|'+item.mode]||[]).map((m,i)=><View key={i} style={styles.bubble}><Text style={styles.body}>{m}</Text></View>)}<TextInput accessibilityLabel="Mensagem fictícia" style={styles.input} placeholder="Escreva uma mensagem de teste" placeholderTextColor={muted} value={chat} onChangeText={setChat} maxLength={200}/><Button label="Simular envio" disabled={!chat.trim()||!canChat(state,item.id,item.mode)} onPress={()=>{act('message',chat,{id:item.id,mode:item.mode});setChat('');}}/></>;
  if(type==='reset')return <><Text style={styles.h2}>Recomeçar a beta?</Text><Text style={styles.body}>Suas escolhas, conversas e o roteiro desta sessão serão apagados.</Text><Button label="Reiniciar" onPress={()=>{act('reset');if(verified)dispatch({type:'enter',adult:true});setAdult(false);setRating(0);setComment('');close();}}/><Button secondary label="Cancelar" onPress={close}/></>;
  return <><Text style={styles.h2}>Sua avaliação</Text><Note>Não inclua nomes completos, contatos, senhas, localização ou outros dados pessoais. {onFeedback?'Apenas a nota e o comentário são enviados.':'Apenas a nota, as etapas concluídas e o comentário entram no relatório.'}</Note><Text style={styles.label}>Nota de 1 a 5</Text><View style={styles.chips}>{[1,2,3,4,5].map(n=><Chip key={n} label={String(n)} selected={rating===n} onPress={()=>setRating(n)}/>)}</View><TextInput accessibilityLabel="Comentário sobre a beta" multiline maxLength={1000} style={[styles.input,styles.comment]} placeholder="O que funcionou? O que precisa melhorar?" placeholderTextColor={muted} value={comment} onChangeText={setComment}/><Button label={onFeedback?(feedbackBusy?'Enviando…':'Enviar avaliação'):Platform.OS==='web'?'Gerar relatório':'Compartilhar avaliação'} disabled={feedbackBusy} onPress={shareFeedback}/>{notice&&<Text style={styles.muted}>{notice}</Text>}{report&&<Text selectable style={styles.body}>{report}</Text>}</>;
 }
 return <LinearGradient colors={colors} style={styles.screen}><SafeAreaView style={styles.screen}><StatusBar style="light"/>
  {!state.entered?<ScrollView contentContainerStyle={styles.gate}><Text style={styles.brand}>WAVIA</Text><Text style={styles.tagline}>Find your frequency.</Text><View style={styles.gateHero}><Image source={{uri:hero}} contentFit="cover" style={StyleSheet.absoluteFillObject}/><LinearGradient colors={['#110b1900','#150d29e0']} style={styles.heroContent}><Text style={styles.heroTitle}>A música aproxima.</Text><Text style={styles.heroDescription}>Descubra eventos e pessoas pela música que você ama.</Text></LinearGradient></View><Text style={styles.h2}>Beta para convidados 18+</Text><Note>Esta versão usa perfis, eventos e localizações fictícios. Nenhuma conta real é conectada. A confirmação abaixo não substitui a verificação de idade.</Note><Toggle title="Confirmo que tenho 18 anos ou mais" value={adult} onChange={setAdult}/><Button disabled={!adult} label="Explorar WAVIA Beta" onPress={()=>dispatch({type:'enter',adult})}/><Text style={styles.muted}>0.3.0 · 12 participantes · Ambiente de demonstração</Text></ScrollView>:<>
   <View style={styles.header}><View><Text style={styles.brand}>WAVIA</Text><Text style={styles.tagline}>Find your frequency.</Text></View><View style={styles.betaPill}><Text style={styles.kicker}>BETA · SIMULADO</Text></View></View>
   <ScrollView key={state.tab} keyboardShouldPersistTaps="handled" contentContainerStyle={styles.content}>{page()}</ScrollView>
   <View style={styles.nav}>{nav.map(([id,symbol,label])=><Pressable key={id} accessibilityRole="tab" accessibilityState={{selected:state.tab===id}} accessibilityLabel={label} onPress={()=>act('tab',id)} style={[styles.navItem,state.tab===id&&styles.navActive]}><Text style={[styles.navSymbol,state.tab===id&&styles.selected]}>{symbol}</Text><Text style={[styles.navLabel,state.tab===id&&styles.selected]}>{label}</Text></Pressable>)}</View>
  </>}
  {modal&&<Modal visible animationType="slide" onRequestClose={close}><SafeAreaView style={styles.modal}><View style={styles.modalHeader}><Text style={styles.kicker}>WAVIA BETA</Text><Button label="Fechar" secondary onPress={close}/></View><ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={styles.content}>{modalBody()}</ScrollView></SafeAreaView></Modal>}
 </SafeAreaView></LinearGradient>;
}

const styles=StyleSheet.create({
 screen:{flex:1}, gate:{padding:24,gap:18,maxWidth:660,width:'100%',alignSelf:'center',flexGrow:1,justifyContent:'center'}, content:{padding:18,gap:14,paddingBottom:28,maxWidth:680,width:'100%',alignSelf:'center'}, header:{paddingHorizontal:18,paddingTop:8,paddingBottom:12,borderBottomWidth:1,borderBottomColor:line,flexDirection:'row',justifyContent:'space-between',alignItems:'center',gap:8},
 brand:{color:white,fontSize:29,fontWeight:'900',letterSpacing:5},tagline:{color:muted,fontSize:11,letterSpacing:1.5},betaPill:{padding:9,borderRadius:16,borderWidth:1,borderColor:line,backgroundColor:panel}, kicker:{color:accent,fontSize:11,fontWeight:'800',letterSpacing:0.8},h2:{fontSize:24,fontWeight:'800',color:white}, sectionHeading:{gap:4,marginTop:4},body:{color:white,fontSize:15,lineHeight:22}, label:{color:white,fontWeight:'700',fontSize:15,lineHeight:20},muted:{color:muted,fontSize:13,lineHeight:19},reason:{color:'#c2b3ff',fontSize:13,lineHeight:19},link:{color:accent,textAlign:'center',padding:9,fontWeight:'700'},grow:{flex:1},card:{backgroundColor:panel,borderWidth:1,borderColor:line,borderRadius:18,paddingHorizontal:14,paddingVertical:3,gap:4},note:{backgroundColor:'#302344',borderRadius:13,borderWidth:1,borderColor:'#55406f',padding:13},noteText:{color:'#ded3f8',fontSize:13,lineHeight:19},button:{borderRadius:13,paddingVertical:13,paddingHorizontal:16,alignItems:'center',justifyContent:'center',backgroundColor:'#9c7aff',minHeight:46},buttonText:{fontSize:14,fontWeight:'800',color:'#140c25',textAlign:'center'},secondary:{backgroundColor:'#2b2143',borderWidth:1,borderColor:'#6c5a99'},secondaryText:{color:white},disabled:{opacity:0.48},pressed:{opacity:0.8},chips:{flexDirection:'row',flexWrap:'wrap',gap:8},chip:{borderWidth:1,borderColor:'#52416d',backgroundColor:panel,borderRadius:28,paddingHorizontal:13,paddingVertical:9,minHeight:40,justifyContent:'center'},chipOn:{backgroundColor:'#59418e',borderColor:accent},chipText:{color:muted,fontSize:13,fontWeight:'600'},chipTextOn:{color:white},toggle:{flexDirection:'row',gap:10,alignItems:'center',paddingVertical:13},hero:{height:228,borderRadius:21,overflow:'hidden',backgroundColor:panel,borderWidth:1,borderColor:line},gateHero:{height:215,borderRadius:21,overflow:'hidden',backgroundColor:panel},heroContent:{flex:1,justifyContent:'flex-end',padding:18,gap:4},heroTag:{color:'#ebdfff',fontSize:11,fontWeight:'800',letterSpacing:2},heroTitle:{color:white,fontWeight:'900',fontSize:28},heroDescription:{color:'#f0e9ff',fontSize:14,lineHeight:20},event:{backgroundColor:panel,borderWidth:1,borderColor:line,borderRadius:16,padding:14,gap:12,flexDirection:'row',alignItems:'center'},save:{fontSize:26,color:accent,fontWeight:'600'},avatar:{width:46,height:46,borderRadius:14,backgroundColor:'#503772',alignItems:'center',justifyContent:'center'},avatarText:{color:white,fontWeight:'800'},stats:{flexDirection:'row',gap:10},stat:{flex:1,padding:14,backgroundColor:panel,borderRadius:16,borderWidth:1,borderColor:line,gap:5},number:{fontSize:28,color:accent,fontWeight:'900'},person:{padding:16,borderRadius:21,backgroundColor:panel,borderWidth:1,borderColor:line,gap:12},personTop:{flexDirection:'row',gap:12,alignItems:'center'},personAvatar:{width:65,height:65,backgroundColor:'#644797',borderRadius:23,alignItems:'center',justifyContent:'center'},personInitial:{color:white,fontSize:24,fontWeight:'900'},personName:{color:white,fontSize:19,fontWeight:'800'},affinity:{alignItems:'center'},score:{fontSize:22,fontWeight:'900',color:'#b8a3ff'},actions:{flexDirection:'row',gap:10},input:{backgroundColor:'#171126',borderWidth:1,borderColor:line,borderRadius:12,paddingHorizontal:14,paddingVertical:13,color:white,fontSize:15,minHeight:46},comment:{minHeight:100,textAlignVertical:'top'},map:{height:180,backgroundColor:'#171e39',borderRadius:18,overflow:'hidden',borderWidth:1,borderColor:'#3b4260',padding:12},mapLegend:{color:muted,fontSize:10,letterSpacing:1,fontWeight:'800'},mapFooter:{position:'absolute',bottom:8,left:12,fontSize:10,color:muted},road1:{position:'absolute',width:600,height:9,backgroundColor:'#303d58',top:80,left:-50,transform:[{rotate:'18deg'}]},road2:{position:'absolute',width:9,height:250,backgroundColor:'#303d58',top:-30,left:'50%',transform:[{rotate:'20deg'}]},road3:{position:'absolute',width:600,height:6,backgroundColor:'#29354f',top:135,left:-50,transform:[{rotate:'-12deg'}]},road4:{position:'absolute',width:6,height:250,backgroundColor:'#303d58',top:-40,left:'23%',transform:[{rotate:'-20deg'}]},circleOuter:{position:'absolute',height:160,width:160,borderRadius:80,borderColor:'#6659a8',borderWidth:1,backgroundColor:'#433c6b55',left:'29%',top:10},circleInner:{position:'absolute',width:80,height:80,borderRadius:40,borderWidth:1,borderColor:'#8471cc',left:'40%',top:50},pins:{flexDirection:'row',justifyContent:'space-evenly',flex:1,alignItems:'center'},pin:{backgroundColor:accent,borderRadius:18,width:36,height:36,alignItems:'center',justifyContent:'center',borderWidth:2,borderColor:'#f1e8ff'},pinText:{color:'#181025',fontWeight:'900'},mapIndex:{color:accent,fontSize:20,fontWeight:'800'},track:{height:9,borderRadius:8,backgroundColor:'#3d3157',overflow:'hidden'},progress:{height:9,borderRadius:8,backgroundColor:accent},checkRow:{flexDirection:'row',alignItems:'center',gap:12,paddingVertical:8},check:{height:26,width:26,borderRadius:8,borderWidth:1,borderColor:accent,alignItems:'center',justifyContent:'center'},checkOn:{backgroundColor:accent},checkText:{color:'#130b29',fontWeight:'900'},nav:{flexDirection:'row',backgroundColor:'#161024',borderTopWidth:1,borderTopColor:line,paddingHorizontal:4,paddingVertical:5},navItem:{flex:1,alignItems:'center',justifyContent:'center',paddingVertical:7,borderRadius:12,minHeight:54},navActive:{backgroundColor:'#33234d'},navSymbol:{color:muted,fontSize:22,fontWeight:'700'},navLabel:{color:muted,fontSize:10,fontWeight:'700',textAlign:'center'},selected:{color:'#cfbcff'},modal:{flex:1,backgroundColor:'#19112a'},modalHeader:{flexDirection:'row',justifyContent:'space-between',alignItems:'center',padding:16,borderBottomColor:line,borderBottomWidth:1},bubble:{alignSelf:'flex-end',maxWidth:'90%',backgroundColor:'#49316b',borderRadius:15,padding:12}
});
