import {venueCategories,venueSearchLink,placeDirections} from '../streaming/places';
import {validAccess,isPremium,isVerified,radiusAllowed} from '../streaming/access';
import * as Location from 'expo-location';
import RadarEventMap from './RadarEventMap';
import {locateDevice,locateRegion,venuePins,pinRegion,directionsLink} from '../streaming/geo-engine';
import {locate,radii} from '../streaming/area';
import {agendas} from '../streaming/agendas';
import {layout,eventList,mapsLink,palette} from '../streaming/mobile';
import {Image as CachedImage} from 'expo-image';
import * as WebBrowser from 'expo-web-browser';
import {suggestedStyles,sessionTaste} from '../streaming/session-taste';
import {identify} from '../streaming/import';
import 'react-native-url-polyfill/auto';
import {createElement as h, useEffect, useState, useRef, useCallback, useMemo} from 'react';
import {useWindowDimensions, Animated, AppState, Image, Linking, Platform, Pressable, ScrollView, Text, TextInput, View, KeyboardAvoidingView} from 'react-native';
import {SafeAreaProvider, SafeAreaView} from 'react-native-safe-area-context';
import {LinearGradient} from 'expo-linear-gradient';
import * as Picker from 'expo-image-picker';
import {manipulateAsync, SaveFormat} from 'expo-image-manipulator';
import {createClient} from '@supabase/supabase-js';

const url=process.env.EXPO_PUBLIC_SUPABASE_URL;
const anon=process.env.EXPO_PUBLIC_SUPABASE_KEY;
function validOrigin(value){
 try{return value.startsWith('https://')&&new URL(value).origin===value}catch{return false}
}
if(Boolean(process.env.EXPO_PUBLIC_SUPABASE_URL)!==Boolean(process.env.EXPO_PUBLIC_SUPABASE_KEY))throw Error('Configure URL e chave pública do Supabase juntas.');
if(process.env.EXPO_PUBLIC_STAGE==='staging'&&(!process.env.EXPO_PUBLIC_SUPABASE_URL||new URL(url).hostname==='kbysbzsikykaqcbzocsy.supabase.co'))throw Error('Use um projeto Supabase separado nos testes.');
const db=validOrigin(url)&&anon?createClient(url,anon,{auth:{persistSession:false,autoRefreshToken:true,detectSessionInUrl:false}}):null;
const redirect='wavia://auth';
const pink=['#c51b79','#8328d5','#245acb'];
const muted='#d4c8ee', gold='#ffd165';
const row={flexDirection:'row',flexWrap:'wrap',alignItems:'center',gap:8};
const pad={gap:12,padding:16,borderRadius:22,backgroundColor:'#392755'};
const box=(style,...children)=>h(View,{style},...children);
const txt=(value,size=16,color='white',bold=false)=>h(Text,{style:{fontSize:size,flexShrink:1,color,fontWeight:bold?'700':'400'}},value);
const label=t=>txt(t,21,'white',true);
function btn(title,onPress,active=false,disabled=false){
 return h(Pressable,{key:title,onPress,disabled,accessibilityRole:'button',accessibilityState:{disabled,selected:active},accessibilityLabel:title,style:{flexShrink:1,maxWidth:'100%',opacity:disabled?.5:1,flexGrow:1}},
 h(LinearGradient,{colors:active?pink:['#4a3767','#422c61'],start:{x:0,y:0},end:{x:1,y:1},
 style:{minHeight:48,padding:12,borderRadius:26,alignItems:'center',justifyContent:'center'}},txt(title,15,'white',true)));
}
function field(title,value,onChangeText,options={}){
 return box({gap:5},txt(title,14,muted),h(TextInput,{accessibilityLabel:title,value:String(value??''),onChangeText,autoCapitalize:'none',autoCorrect:false,
 placeholderTextColor:'#c9bcde',style:{color:'white',fontSize:16,borderColor:'#81699c',borderWidth:1,borderRadius:15,padding:13,minHeight:49,backgroundColor:'#22113e'},...options}));
}
function Logo(){
 return box({alignItems:'center',gap:14,marginVertical:28},
 box({...row,height:70},...[28,50,70,50,28].map((height,i)=>h(View,{key:i,style:{width:10,height,borderRadius:8,backgroundColor:['#ff3095','#c635ff','#8945ff','#429aff','#00d9ff'][i]}}))),
 txt('WAVIA',46,'white',true),txt('Find your frequency.',23,gold,true),txt('Sua música é o primeiro match.',16,muted));
}
function Page({children,genres=[]}){
 const {width,fontScale}=useWindowDimensions();
 const spacing=layout(width,fontScale);
 return h(LinearGradient,{colors:palette(genres),style:{flex:1}},h(SafeAreaView,{style:{flex:1}},
 h(KeyboardAvoidingView,{behavior:Platform.OS==='ios'?'padding':undefined,style:{flex:1}},
 h(ScrollView,{keyboardShouldPersistTaps:'handled',contentContainerStyle:{width:'100%',...spacing,alignSelf:'center',paddingBottom:80}},children))));
}
function check(r){if(r.error)throw r.error;return r.data}
async function rpc(op,d={}){return check(await db.rpc('wavia',{op,d}))}
function errorText(e){
 const msg=String(e?.message||'');
 if(/Invalid login/i.test(msg))return 'E-mail ou senha inválidos.';
 if(/confirm/i.test(msg))return 'Confirme o e-mail antes de entrar.';
 if(/rate limit/i.test(msg))return 'Aguarde alguns minutos antes de repetir.';
 if(/age verification required/i.test(msg))return 'Verificação de idade necessária.';
 if(/premium required/i.test(msg))return 'Este recurso exige WAVIA Premium.';
 if(/unavailable/i.test(msg))return 'Esta conversa não está disponível.';
 return e?.local||'Não foi possível concluir. Confira os dados e a conexão.';
}
function validate(ok,local){if(!ok)throw {local}}
function birthday(input){
 const [dd,mm,yyyy]=input.split('/');
 const iso=yyyy+'-'+mm+'-'+dd;
 const date=new Date(iso+'T00:00:00Z');
 validate(/^\d{2}\/\d{2}\/\d{4}$/.test(input)&&Number.isFinite(+date)&&date.toISOString().slice(0,10)===iso,'Data inválida. Use DD/MM/AAAA.');
 const now=new Date(Date.now()-10800000);
 const age=now.getUTCFullYear()-Number(yyyy)-(now.toISOString().slice(5,10)<iso.slice(5)?1:0);
 validate(age>=18&&age<=120,'O WAVIA é exclusivo para maiores de 18 anos.');
 return iso;
}
function Auth({recovery,finish}){
 const [tab,T]=useState(recovery?'nova':'login'),[email,E]=useState(''),[pass,P]=useState(''),[dob,D]=useState(''),[status,S]=useState(''),[busy,B]=useState(false);
 async function submit(){
 if(busy)return;B(true);S('');
 try{
 const mail=email.trim().toLowerCase();
 if(tab!=='nova')validate(/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(mail),'Confira o e-mail.');
 if(tab==='cadastro'||tab==='nova')validate(pass.length>=10,'Use ao menos 10 caracteres na senha.');
 if(tab==='cadastro'){
 check(await db.auth.signUp({email:mail,password:pass,options:{data:{birthday:birthday(dob)},emailRedirectTo:redirect}}));
 S('Confira sua caixa de entrada e confirme o e-mail antes de entrar.');T('login');P('');
 }else if(tab==='recuperar'){
 check(await db.auth.resetPasswordForEmail(mail,{redirectTo:redirect}));S('Se houver uma conta, você receberá o link de recuperação.');
 }else if(tab==='nova'){
 check(await db.auth.updateUser({password:pass}));finish();
 }else check(await db.auth.signInWithPassword({email:mail,password:pass}));
 }catch(e){S(errorText(e))}finally{B(false)}
 }
 return h(Page,null,h(Logo),txt('Exclusivo para pessoas de 18 anos ou mais · Todos os gêneros',14,gold,true),
 tab!=='nova'&&field('E-mail',email,E,{keyboardType:'email-address',autoComplete:'email'}),
 tab==='cadastro'&&field('Nascimento • DD/MM/AAAA',dob,D,{maxLength:10}),
 tab!=='recuperar'&&field(tab==='nova'?'Nova senha':'Senha',pass,P,{secureTextEntry:true}),
 !!status&&txt(status,16,gold),btn(busy?'Aguarde…':({login:'Entrar',cadastro:'Criar conta',recuperar:'Enviar link',nova:'Salvar nova senha'})[tab],submit,true,busy),
 tab!=='nova'&&box(row,...Object.entries({login:'Entrar',cadastro:'Criar conta',recuperar:'Esqueci minha senha'}).filter(([k])=>k!==tab).map(([k,v])=>btn(v,()=>{S('');P('');T(k)},false,busy))),
 tab==='nova'&&btn('Cancelar e sair',async()=>{await db.auth.signOut({scope:'local'});finish()}),
 txt('A data de nascimento é privada. A confirmação de idade é necessária antes de acessar o WAVIA. A comunidade começa ativa. Amizades, Namoro e Radar são opcionais. O Radar aceita cidade, CEP ou localização do dispositivo mediante autorização.',14,muted));
}
function Photo({uri,change}){
 const [err,setErr]=useState('');
 async function choose(){
 try{
 const r=await Picker.launchImageLibraryAsync({mediaTypes:['images'],allowsEditing:true,aspect:[1,1],quality:0.8});
 if(r.canceled)return;
 const a=r.assets[0];const side=Math.min(a.width,a.height);
 const out=await manipulateAsync(a.uri,[{crop:{originX:Math.floor((a.width-side)/2),originY:Math.floor((a.height-side)/2),width:side,height:side}},{resize:{width:320}}],{compress:.65,format:SaveFormat.JPEG,base64:true});
 validate(out.base64&&out.base64.length<179950,'Escolha uma imagem menor.');
 change('data:image/jpeg;base64,'+out.base64);setErr('');
 }catch(e){setErr(errorText(e))}
 }
 return box({gap:10},uri?h(Image,{source:{uri},style:{width:110,height:110,borderRadius:55,alignSelf:'center'}}):null,
 change&&box(row,btn('Escolher foto',choose),uri&&btn('Remover foto',()=>change(''))),!!err&&txt(err,14,gold));
}
function Cover({id}){
 const [failed,F]=useState(false);
 return failed?txt('♫',27,gold):h(CachedImage,{cachePolicy:'memory-disk',transition:150,source:{uri:'https://coverartarchive.org/release/'+id+'/front-250'},accessibilityLabel:'Capa do álbum',onError:()=>F(true),style:{height:64,width:64,borderRadius:10}});
}
const kinds={artist:'Artistas',release:'Álbuns',recording:'Faixas'};
const modes={friends:'Amizades',dating:'Namoro'};
function requestSlot(){
 let current;
 return {start(){current?.abort();current=new AbortController();return current},cancel(){current?.abort()}};
}
function createLock(){
 let busy=false;
 return {enter(){if(busy)return false;busy=true;return true},leave(){busy=false}};
}
const services={lastfm:'Last.fm',spotify:'Spotify',apple:'Apple Music',youtube:'YouTube · Curtidas de música',deezer:'Deezer'};
const ownStyles=['Deep house','Soulful house','Techno','Hip-hop','Rock','Pop','MPB','Samba','Jazz','Funk','Sertanejo','R&B'];
function useLibraryImport(user){
 const [choices,setChoices]=useState({});
 const toggle=(source,style)=>setChoices(old=>{
  const rows=old[source]||[];
  return {...old,[source]:rows.includes(style)?rows.filter(x=>x!==style):[...rows,style]};
 });
 const drop=source=>setChoices(old=>Object.fromEntries(Object.entries(old).filter(([k])=>k!==source)));
 const [tracks,setTracks]=useState([]),[status,setStatus]=useState(''),[busy,setBusy]=useState(false);
 const [active]=useState(requestSlot);
 useEffect(()=>()=>active.cancel(),[active]);
 function clear(){
  active.cancel();setBusy(false);setTracks([]);setStatus('');setChoices({});
 }
 async function token(){
  const {data:{session}}=await db.auth.getSession();
  if(!session || session.user.id!==user)throw Error('session');
  return session.access_token;
 }
 async function checkRows(rows,signal){
  setTracks(rows);
  setStatus('Identificando faixas no MusicBrainz…');
  const result=await identify(rows,{
   signal,
   lookup:async body=>{
    const access=await token();
    if(signal.aborted)throw Error('cancelled');
    return fetch(url+'/functions/v1/musicbrainz',{method:'POST',redirect:'error',credentials:'omit',cache:'no-store',signal,
     headers:{apikey:anon,Authorization:'Bearer '+access,'Content-Type':'application/json'},body:JSON.stringify(body)});
   },
   progress:(next,count,total)=>{
    setTracks(next);
    setStatus('MusicBrainz · '+count+' de '+total+' consultas');
   }
  });
  if(signal.aborted)return;
  setTracks(result);
  const matched=result.filter(t=>t.state==='matched').length;
  const failed=result.filter(t=>t.state==='failed').length;
  setStatus(result.length?matched+' de '+result.length+' identificadas.'+(failed?' Pendentes por falha na consulta: '+failed+'.':''):'Nenhuma faixa elegível nesta leitura.');
 }
 async function connect(provider){
  if(busy)return;
  const origin=process.env.EXPO_PUBLIC_STREAM_ORIGIN;
  if(!validOrigin(origin))return setStatus('Conexão ainda indisponível nesta versão.');
  const {signal}=active.start();
  setBusy(true);
  try{
   if(!provider)return await checkRows(tracks,signal);
   setTracks([]);setStatus('Aguardando autorização…');
   async function post(path,extra={}){
    const access=await token();
    if(signal.aborted)throw Error('cancelled');
    const res=await fetch(origin+path,{method:'POST',redirect:'error',credentials:'omit',cache:'no-store',signal,headers:{Authorization:'Bearer '+access,...extra}});
    if(!res.ok)throw Error();
    return res.json();
   }
   const start=await post('/start?provider='+provider);
   if(signal.aborted)return;
   const result=await WebBrowser.openAuthSessionAsync(start.target,'wavia://stream-done');
   if(signal.aborted)return;
   if(result.type!=='success'||result.url!=='wavia://stream-done?state='+start.state)return setStatus('Conexão cancelada.');
   setStatus('Lendo sua biblioteca…');
   const data=await post('/collect?state='+start.state,{'X-Ticket':start.ticket});
   if(signal.aborted)return;
   const rows=data.tracks.slice(0,200).map(t=>({...t,provider}));
   drop(provider);
   if(provider==='spotify'||provider==='youtube'){
    setTracks(rows.map(t=>({...t,state:'display'})));
    setStatus(rows.length?services[provider]+' · '+rows.length+' itens para consulta. Escolha seus estilos no WAVIA.':'Nenhuma música disponível.');
   }else await checkRows(rows,signal);
  }catch{if(!signal.aborted)setStatus('Não foi possível concluir. Verifique a autorização e tente novamente.')}
  finally{if(!signal.aborted)setBusy(false)}
 }
 function disconnect(source){
  if(tracks[0]?.provider===source){
   active.cancel();setTracks([]);setBusy(false);setStatus('Leitura removida desta sessão.');
  }
  drop(source);
 }
 return {tracks,status,busy,connect,clear,choices,toggle,disconnect};
}
function Streams({me,update,library={}}){
 const {tracks=[],status,busy,connect,clear,choices={},toggle,disconnect}=library;
 const source=tracks[0]?.provider;
 const suggested=busy?[]:suggestedStyles(tracks);
 const activeSources=Object.keys(choices).filter(k=>k!=='manual'&&choices[k].length);
 const [visible,limit]=useState(10);
 const [filter,Filter]=useState('');
 const filtered=tracks.filter(t=>[t.title,t.artist,t.album,...(t.genres||[])].join(' ').toLowerCase().includes(filter.trim().toLowerCase()));
 function reset(){limit(10);Filter('')}
 return box({gap:10},label('Conectar música'),
 txt('Escolha uma biblioteca por vez. Last.fm usa as 50 faixas mais ouvidas em três meses. Apple Music e Deezer leem até 200 faixas. Enviamos títulos e artistas desses serviços ao MusicBrainz para identificar gravações.',14,muted),
 txt('Spotify e YouTube são apenas para consulta. As curtidas do YouTube são da categoria Música e não representam todo o histórico do YouTube Music.',14,muted),
 ...Object.entries(services).map(([id,name])=>btn(name,()=>{reset();connect(id)},false,busy)),
 label('Seu som nesta sessão'),
 txt('Toque nos estilos que devem orientar os eventos da Comunidade e do Radar. As escolhas ficam neste aparelho até limpar a sessão ou sair.',14,muted),
 box(row,...ownStyles.map(g=>btn(g,()=>toggle('manual',g),choices.manual?.includes(g)))),
 suggested.length>0&&label('Sugestões de '+services[source]+' via MusicBrainz'),
 suggested.length>0&&box(row,...suggested.map(g=>btn(g,()=>toggle(source,g),choices[source]?.includes(g)))),
 ...activeSources.map(k=>box(pad,txt(services[k]+' · '+choices[k].join(' · '),14,gold),btn('Remover preferências de '+services[k],()=>disconnect(k),false,busy))),
 !!source&&!busy&&!activeSources.includes(source)&&btn('Remover leitura de '+services[source],()=>disconnect(source)),
 !!status&&txt(status,14,gold),
 !busy&&tracks.some(t=>t.state==='failed')&&btn('Repetir consultas pendentes',()=>connect()),
 (busy||tracks.length>0||Object.values(choices).some(v=>v.length))&&btn('Limpar sessão',()=>{reset();clear()}),
 tracks.length>0&&field('Filtrar por faixa, artista, álbum ou gênero',filter,v=>{Filter(v);limit(10)}),
 ...filtered.slice(0,visible).map(t=>h(View,{key:t.provider+t.id,style:pad},txt(t.title,16,'white',true),txt([t.artist,t.album].filter(Boolean).join(' · '),14,muted),
 !!t.genres?.length&&txt(t.genres.join(' · '),14,muted),
 t.state==='display'&&btn('Abrir no '+(t.provider==='spotify'?'Spotify':'YouTube'),()=>Linking.openURL((t.provider==='spotify'?'https://open.spotify.com/track/':'https://www.youtube.com/watch?v=')+encodeURIComponent(t.id))),
 !t.mbid&&t.state!=='display'&&txt(t.state==='unmatched'?'Sem identificação segura':t.state==='failed'?'Consulta pendente':'Aguardando consulta',13,muted),
 t.mbid&&!me.favorites.some(f=>f.mbid===t.mbid)&&btn('Favoritar no WAVIA',()=>update('favorite',{kind:'recording',mbid:t.mbid,on:true})))),
 filtered.length>visible&&btn('Mostrar mais 10 faixas',()=>limit(n=>n+10)));
}
function Music({me,update,library}){
 const [kind,K]=useState('artist'),[q,Q]=useState(''),[items,I]=useState([]),[msg,M]=useState(''),[busy,B]=useState(false),[detailBusy,DB]=useState(false);
 async function search(){
 if(busy||q.trim().length<2)return;
 B(true);I([]);M('Buscando…');
 try{
 const {data:{session}}=await db.auth.getSession();
 const res=await fetch(url+'/functions/v1/musicbrainz',{method:'POST',redirect:'error',credentials:'omit',cache:'no-store',headers:{apikey:anon,Authorization:'Bearer '+session.access_token,'Content-Type':'application/json'},body:JSON.stringify({kind,q})});
 if(!res.ok)throw Error();const data=await res.json();I(data.items);M(data.items.length?'':'Nada encontrado.');
 }catch{M('Busca indisponível. Tente novamente em instantes.')}finally{B(false)}
 }
 async function details(kind,mbid){
 if(detailBusy||!['artist','release'].includes(kind))return;
 DB(true);M('Atualizando metadados…');
 try{
 const {data:{session}}=await db.auth.getSession();
 if(!session)throw Error();
 const res=await fetch(url+'/functions/v1/musicbrainz',{method:'POST',redirect:'error',credentials:'omit',cache:'no-store',signal:AbortSignal.timeout(20000),headers:{apikey:anon,Authorization:'Bearer '+session.access_token,'Content-Type':'application/json'},body:JSON.stringify({kind,id:mbid})});
 if(!res.ok)throw Error();const data=await res.json();const item=data.items?.[0];
 if(item?.id!==mbid)throw Error();
 if(kind==='artist'){
 const genres=(Array.isArray(item.genres)?item.genres:[]).filter(g=>typeof g?.name==='string'&&g.count>0).map(g=>g.name);
 M(genres.length?'Gêneros do MusicBrainz: '+genres.slice(0,8).join(' · '):'O MusicBrainz não informou gêneros para este artista.');
 }else{
 const count=(Array.isArray(item.media)?item.media:[]).reduce((n,m)=>n+(Array.isArray(m.tracks)?m.tracks.length:0),0);
 M(count?'Álbum atualizado • '+count+' faixas informadas pelo catálogo.':'O MusicBrainz não informou a lista de faixas.');
 }
 }catch{M('Não foi possível atualizar os detalhes. Seus favoritos permanecem salvos.')}finally{DB(false)}
 }
 async function toggle(kind,mbid,on){
 if(await update('favorite',{kind,mbid,on})&&on&&['artist','release'].includes(kind))await details(kind,mbid);
 }
 return box({gap:12},label('Sua biblioteca'),h(Streams,{me,update,library}),box(row,...Object.keys(kinds).map(k=>btn(kinds[k],()=>{K(k);I([]);M('')},kind===k,busy))),
 field('Nome ou título',q,x=>{Q(x);I([])},{maxLength:100,editable:!busy,onSubmitEditing:search}),
 btn('Buscar no MusicBrainz',search,true,busy||q.trim().length<2),!!msg&&txt(msg,15,gold),
 ...items.map(item=>{
 const saved=me.favorites.some(f=>f.kind===kind&&f.mbid===item.id);
 const info=[item['artist-credit']?.map(c=>c.name||c.artist?.name).join(', '),item.date,item.country,item.disambiguation].filter(Boolean).join(' · ');
 return h(View,{style:pad,key:item.id},box(row,kind==='release'&&h(Cover,{id:item.id}),box({flex:1},label(item.title||item.name),txt(info,14,muted))),
 btn(saved?'Remover dos favoritos':'Favoritar',()=>toggle(kind,item.id,!saved),!saved,detailBusy))}),
 label('Favoritos'),...me.favorites.map(f=>h(View,{key:f.kind+f.mbid,style:pad},box(row,f.kind==='release'&&h(Cover,{id:f.mbid}),txt(f.label,17,'white',true)),['artist','release'].includes(f.kind)&&btn('Atualizar metadados',()=>details(f.kind,f.mbid),false,detailBusy||busy),btn('Remover',()=>toggle(f.kind,f.mbid,false),false,detailBusy))),
 txt('Metadados do MusicBrainz • Capas do Cover Art Archive',13,muted));
}

function Profile({me,update}){
 const [p,set]=useState({...me.profile,gender:me.settings.gender,genres:(me.profile?.genres||[]).join(', ')});
 const edit=k=>v=>set(old=>({...old,[k]:v}));
 return box({gap:13},label(me.profile?'Meu perfil':'Vamos criar seu perfil'),
 h(Photo,{uri:p.photo,change:edit('photo')}),field('Nome de exibição',p.display_name,edit('display_name'),{maxLength:50}),
 field('Gênero pessoal • opcional e privado',p.gender,edit('gender'),{maxLength:60}),
 field('Minha bio',p.bio,edit('bio'),{multiline:true,maxLength:400}),
 field('Gêneros musicais separados por vírgulas',p.genres,edit('genres'),{multiline:true,placeholder:'Deep house, samba, jazz…'}),
 txt('Todos os estilos são aceitos. Os gêneros e favoritos em comum ajudam a sugerir pessoas e eventos. Sua foto e bio pessoais não são copiadas para os modos sociais.',14,muted),
 btn('Salvar perfil',()=>update('save',{...p,genres:p.genres.split(',').map(x=>x.trim()).filter(Boolean)}),true,!p.display_name?.trim()),
 ...Object.entries(kinds).map(([k,title])=>box(pad,label(title),txt(me.favorites.filter(f=>f.kind===k).map(f=>f.label).join(' · ')||'Escolha favoritos na aba Música.',15,muted))));
}
function Celebration({match,open,close}){
 const [scale]=useState(()=>new Animated.Value(0.84));
 useEffect(()=>{const anim=Animated.spring(scale,{toValue:1,useNativeDriver:true,friction:6});anim.start();return()=>anim.stop()},[scale]);
 return h(Animated.View,{style:{...pad,transform:[{scale}]}},label('Deu Match!'),
 txt(match.display_name+' • '+match.score+'% de sintonia',22,gold,true),
 txt(match.common.join(' · ')),btn('Conversar',()=>open(match),true),btn('Continuar',close));
}
function RegionPreferences({ch,onChanged}){
 const [status,S]=useState(null),[message,M]=useState(''),[busy,B]=useState(false);
 const [request]=useState(requestSlot);
 async function read(signal){
  const data=check(await db.rpc('wavia_region_status',{p_mode:ch}).abortSignal(signal));
  return data;
 }
 useEffect(()=>{
  const {signal}=request.start();
  db.rpc('wavia_region_status',{p_mode:ch}).abortSignal(signal).then(check).then(data=>{if(!signal.aborted)S(data)}).catch(()=>{if(!signal.aborted)M('Filtro regional indisponível nesta versão.')});
  return()=>request.cancel();
 },[ch,request]);
 async function change(enable){
  if(busy)return;
  const ctl=request.start(),signal=ctl.signal;
  B(true);M('');
  const timeout=setTimeout(()=>{if(!signal.aborted){ctl.abort();B(false);M('A solicitação demorou demais. Atualize a situação antes de tentar novamente.')}},25000);
  try{
   const cell=enable?await locateRegion(Location,signal):null;
   if(signal.aborted)return;
   const data=check(await db.rpc('wavia_update_region',{p_mode:ch,p_enable:enable,p_lat_cell:cell?.latCell??null,p_lon_cell:cell?.lonCell??null}).abortSignal(signal));
   if(!signal.aborted){S(data);M(enable?'Filtro regional ativado.':'Filtro regional desativado.');onChanged()}
  }catch(e){if(!signal.aborted)M(({accuracy:'Posição imprecisa. Tente novamente para atualizar sua região.',stale:'A posição está desatualizada. Tente novamente.',permission:'Localização não autorizada. O filtro continua como estava.',services:'Ative a localização do aparelho para usar este filtro.',region:'A busca regional está disponível no Brasil nesta etapa.'}[e.message]||(/region cooldown/.test(e.message)?'O filtro só pode receber uma nova região a cada 24 horas.':'Não foi possível alterar o filtro. Atualize a situação.')))}
  finally{clearTimeout(timeout);if(!signal.aborted)B(false)}
 }
 async function refreshRegion(){
  if(busy)return;B(true);M('');
  const {signal}=request.start();
  try{const data=await read(signal);if(!signal.aborted){S(data);onChanged()}}
  catch{if(!signal.aborted)M('Não foi possível consultar a situação do filtro.')}
  finally{if(!signal.aborted)B(false)}
 }
 const active=status?.active;
 const cooldown=status?.can_refresh===false;
 return box(pad,label('Pessoas na minha região'),
 txt('Opcional e independente para '+modes[ch]+'. A busca considera somente pessoas da mesma região aproximada que também ativaram o filtro. Não exibimos sua posição, distância individual nem endereço.',14,muted),
 status?txt(status.enabled?(active?'Filtro ativado por até 7 dias.':'Filtro expirado. Atualize sua região ou desative o filtro.'):'Filtro desativado.',14,gold):null,
 !!message&&txt(message,14,gold),
 status&&btn(status.enabled?'Atualizar região':'Ativar localização aproximada',()=>change(true),true,busy||cooldown),
 status&&cooldown&&txt('Próxima atualização: '+new Date(status.refresh_after).toLocaleString('pt-BR'),13,muted),
 status?.enabled&&btn('Desativar e apagar região',()=>change(false),false,busy),
 btn('Atualizar situação',refreshRegion,false,busy));
}
function Mode({me,ch,update,refresh,open,access}){
 const advanced=ch!=='dating'||isPremium(access);
 const current=me.modes[ch]||{enabled:false,low:18,high:110,min_score:0,bio:'',photo:''};
 const [regionVersion,regionChanged]=useState(0);
 const [p,set]=useState({...current,min_score:advanced?current.min_score:0}),[editing,E]=useState(!current.enabled),[cards,C]=useState([]),[match,M]=useState(null),[reason,R]=useState(''),[msg,S]=useState(''),[busy,B]=useState(false);
 const edit=k=>v=>set(old=>({...old,[k]:v}));
 useEffect(()=>{let active=true;if(current.enabled&&!editing)rpc('discover',{mode:ch}).then(a=>{if(active)C(a)}).catch(e=>{if(active)S(errorText(e))});return()=>{active=false}},[ch,editing,current.enabled,refresh,regionVersion]);
 const card=cards[0];
 async function vote(op,like=false){
 if(!card||busy)return;B(true);
 try{
 const r=await rpc(op,{mode:ch,target:card.peer,like,reason});
 if(r.match)M({...card,id:r.match,mode:ch});
 if(op==='report'||op==='block')await update('me',{});
 C(await rpc('discover',{mode:ch}));R('');S('');
 }catch(e){S(errorText(e))}finally{B(false)}
 }
 if(editing)return box({gap:12},label('Configurar '+modes[ch]),
 txt('Somente nesta modalidade serão exibidos seu nome, idade, foto e bio deste modo e gostos em comum. A outra modalidade permanece independente.',15,muted),
 h(Photo,{uri:p.photo,change:edit('photo')}),field('Bio para '+modes[ch],p.bio,edit('bio'),{maxLength:400,multiline:true}),
 field('Idade mínima',p.low,edit('low'),{keyboardType:'number-pad'}),field('Idade máxima',p.high,edit('high'),{keyboardType:'number-pad'}),
 advanced?field('Sintonia mínima (%)',p.min_score,edit('min_score'),{keyboardType:'number-pad'}):txt('Filtro de sintonia no Namoro • WAVIA Premium',14,gold),
 btn(current.enabled?'Salvar preferências':'Ativar '+modes[ch],async()=>{if(+p.low<18||+p.high>120||+p.low>+p.high||(advanced&&(+p.min_score<0||+p.min_score>100)))return S('Revise as idades e o percentual.');
 if(await update('mode',{...p,min_score:advanced?p.min_score:0,enabled:true,mode:ch}))E(false)},true),
 current.enabled&&btn('Desativar e pausar conversas',async()=>{if(await update('mode',{...current,enabled:false,mode:ch})){C([]);M(null)}}),!!msg&&txt(msg,15,gold));
 if(match)return h(Celebration,{match,open,close:()=>M(null)});
 return box({gap:14},btn('Configurar '+modes[ch],()=>E(true)),h(RegionPreferences,{key:ch,ch,onChanged:()=>{C([]);regionChanged(n=>n+1)}}),!!msg&&txt(msg,15,gold),
 card?box(pad,h(Photo,{uri:card.photo}),label(card.display_name+', '+card.age),txt(card.score+'% de sintonia',24,gold,true),
 txt(card.bio),txt('Em comum',14,muted),txt(card.common.join(' · '),18,'white',true),
 box(row,btn('Passar',()=>vote('vote'),false,busy),btn('Curtir',()=>vote('vote',true),true,busy)),
 btn('Bloquear',()=>vote('block'),false,busy),field('Motivo da denúncia',reason,R,{maxLength:500}),btn('Denunciar e bloquear',()=>vote('report'),false,busy||!reason.trim())):
 box(pad,txt('Nenhuma nova sugestão por enquanto. Adicione artistas e gêneros ou ajuste os filtros.'),btn('Rever perfis ignorados',async()=>{if(await update('reset',{mode:ch}))C(await rpc('discover',{mode:ch}).catch(()=>[]))})),
 txt('A sintonia considera os gostos compartilhados em relação ao total dos dois perfis. Com poucos interesses em comum a estimativa é mais conservadora.',14,muted));
}
function Chat({user,pair,open,update}){
 const [list,L]=useState([]),[messages,M]=useState([]),[draft,D]=useState(''),[error,E]=useState(''),[reason,R]=useState(''),[busy,B]=useState(false),[confirm,F]=useState('');
 const pid=pair?.id;
 const merge=rows=>M(old=>Array.from(new Map([...old,...rows].map(r=>[r.id,r])).values()).sort((a,b)=>a.id-b.id));
 useEffect(()=>{
 let live=true;
 async function load(){
 if(AppState.currentState==='background')return;
 try{const rows=await rpc(pid?'history':'pairs',pid?{pair:pid}:{});if(live){if(pid)merge(rows);else L(rows);E('')}}
 catch(e){if(live){E(errorText(e));M([]);L([])}}
 }
 const channel=pid?db.channel('wavia-'+pid).on('postgres_changes',{schema:'public',table:'wavia_messages',event:'INSERT',filter:'pair_id=eq.'+pid},event=>{if(live)merge([event.new])}).subscribe(status=>{if(status==='SUBSCRIBED')load()}):null;
 load();const timer=setInterval(load,20000);
 return()=>{live=false;clearInterval(timer);if(channel)db.removeChannel(channel)};
 },[pid]);
 async function send(){
 if(busy||!draft.trim())return;B(true);
 try{merge([await rpc('send',{pair:pid,body:draft})]);D('')}catch(e){E(errorText(e))}finally{B(false)}
 }
 async function moderate(op){
 if(confirm!==op)return F(op);
 if(await update(op,{target:pair.peer,mode:pair.mode,reason}))open(null);
 }
 if(!pair)return box({gap:12},label('Conversas'),!!error&&txt(error,14,gold),!list.length&&txt('Suas conexões recíprocas aparecem aqui.',16,muted),
 ...list.map(p=>h(View,{key:p.id,style:pad},btn(p.display_name+' · '+modes[p.mode],()=>open(p),true))));
 return box({gap:12},btn('Voltar às conversas',()=>open(null)),label(pair.display_name+' · '+modes[pair.mode]),!!error&&txt(error,14,gold),
 messages.length>=60&&btn('Carregar anteriores',async()=>{try{merge(await rpc('history',{pair:pid,before:messages[0].id}))}catch(e){E(errorText(e))}}),
 ...messages.map(m=>h(View,{key:m.id,style:{...pad,maxWidth:'86%',alignSelf:m.sender===user?'flex-end':'flex-start',backgroundColor:m.sender===user?'#7028b2':'#41315a'}},txt(m.body),txt(new Date(m.sent_at).toLocaleString('pt-BR'),12,muted))),
 field('Mensagem',draft,D,{multiline:true,maxLength:2000,editable:!busy}),btn('Enviar',send,true,busy||!draft.trim()),
 txt('Desfazer uma conexão apaga a conversa para ambos. Bloquear encerra todas as conexões com a pessoa.',14,muted),
 btn(confirm==='undo'?'Confirmar desfazer':'Desfazer Match',()=>moderate('undo')),btn(confirm==='block'?'Confirmar bloqueio':'Bloquear',()=>moderate('block')),
 field('Descreva o ocorrido',reason,R,{maxLength:500}),btn(confirm==='report'?'Confirmar denúncia':'Denunciar e bloquear',()=>moderate('report'),false,!reason.trim()));
}
function Radar({me,access}){
 const [city,City]=useState(''),[query,Q]=useState(''),[results,Rows]=useState([]),[message,Msg]=useState(''),[busy,Busy]=useState(false);
 const [reference,Reference]=useState(null);
 function focusShow(event){Reference(event);Q('');Show(10);Sort('recommended')}
 const [shown,Show]=useState(10),[sort,Sort]=useState('recommended');
 const [kind,Kind]=useState('events'),[category,Category]=useState('shows'),[venues,Venues]=useState([]);
 const [mode,Mode]=useState('city'),[cep,Cep]=useState(''),[km,Km]=useState(10),[place,Place]=useState('');
 const [request]=useState(requestSlot);
 useEffect(()=>()=>request.cancel(),[request]);
 function reset(){Reference(null);Rows([]);Venues([]);Msg('');Place('');Q('');Show(10)}
 const near=mode!=='city';
 const valid=(mode==='gps'||(mode==='cep'?/^\d{5}-?\d{3}$/.test(cep):city.trim().length>=2))&&(!near||radiusAllowed(access,km));
 async function search(){
  if(busy||!valid)return;
  const controller=request.start();
  const signal=controller.signal;
  const timer=setTimeout(()=>{
   if(signal.aborted)return;
   controller.abort();Busy(false);Msg('A busca demorou demais. Tente de novo ou abra as agendas oficiais.');
  },25000);
  Busy(true);reset();Msg(kind==='venues'?'Buscando locais musicais…':'Buscando eventos…');
  const origin=process.env.EXPO_PUBLIC_STREAM_ORIGIN;
  try{
   const demo=kind==='venues'&&process.env.EXPO_PUBLIC_STAGE==='staging'&&
    process.env.EXPO_PUBLIC_MAPS_DEMO==='1'&&url==='https://fuqdyywigufdvxoxaead.supabase.co';
   if(!demo&&(near||kind==='venues')&&!validOrigin(origin))return Msg(kind==='venues'?'Busca integrada indisponível. Use a busca por cidade no Google Maps.':'Busca por distância indisponível. Consulte por cidade ou abra as agendas oficiais.');
   const area=mode==='gps'?await locateDevice(Location,km,signal):mode==='cep'?await locate(cep,km,signal):null;
   if(signal.aborted)return;
   Place(area?area.city:city.trim());
   const external=async()=>{
    if(!demo&&!validOrigin(origin))throw Error();
    const {data:{session}}=await db.auth.getSession();
    if(signal.aborted||!session?.access_token)throw Error('session');
    const headers={Authorization:'Bearer '+session.access_token};
    if(area)headers['X-Radar-Area']=[area.origin.lat,area.origin.lon,km].join(',');
    const params=new URLSearchParams();
    if(!area)headers['X-Radar-City']=encodeURIComponent(city.trim());
    if(kind==='venues')params.set('category',category);
    const path=kind==='venues'?'/venues?'+params.toString():'/events';
    if(demo){headers.apikey=anon;headers['X-Radar-Category']=category}
    const endpoint=demo?url+'/functions/v1/radar-demo':origin+path;
    const res=await fetch(endpoint,{method:'POST',redirect:'error',credentials:'omit',cache:'no-store',headers,signal});
    if(demo&&res.status===429)throw Error('demo_limit');
    if(res.status===403)throw Error('access');
    if(kind==='venues'&&res.status===503)throw Error('places_disabled');
    if(!res.ok)throw Error();
    const data=await res.json();
    if(kind==='venues'?!Array.isArray(data.places):!Array.isArray(data.events)||!Array.isArray(data.sources))throw Error();
    return data;
   };
   if(kind==='venues'){
    try{const data=await external();if(!signal.aborted){Venues(data.places);Msg(data.places.length?data.places.length+' local(is) encontrado(s).':'Nenhum local encontrado. Amplie o raio ou altere a região.');}}
    catch(e){if(!signal.aborted)Msg(e.message==='demo_limit'?'Limite de testes atingido. Aguarde antes de tentar outra busca.':e.message==='places_disabled'?'Busca Google Places ainda não habilitada. Pesquise por cidade para abrir a busca externa do Google Maps.':e.message==='access'?'Verifique o acesso ao Radar e seu plano.':'Google Places indisponível. Tente novamente ou abra o Google Maps.')}
    return;
   }
   const [local,remote]=await Promise.allSettled([near?[]:rpc('events'),external()]);
   if(signal.aborted)return;
   const sources=remote.value?.sources||[];
   const available=sources.filter(x=>x.status==='ok').map(x=>x.provider);
   const failed=sources.filter(x=>x.status==='error').map(x=>x.provider);
   const rows=[...(local.value||[]),...(remote.value?.events||[])];
   const found=eventList(rows,near?'':city.trim(),'',me.favorites,me.profile.genres||[]);
   Rows(rows);
   Msg([found.length?found.length+' evento(s).':available.length||(!near&&local.status==='fulfilled')?'Nenhum evento encontrado nas fontes consultadas.':'Busca indisponível.',
    available.length?'Consulta direta em '+available.join(', ')+'.':'Sem consulta direta às bilheterias.',
    failed.length?'Falha em '+failed.join(', ')+'.':'',local.status==='rejected'?'Comunidade indisponível.':''].filter(Boolean).join(' '));
  }catch(e){if(!signal.aborted)Msg(mode==='gps'?({accuracy:'Posição imprecisa para este raio. Tente novamente ou busque por CEP.',stale:'Posição desatualizada. Tente novamente ou busque por cidade.',permission:'Localização não autorizada. Busque por cidade ou CEP.',services:'Ative a localização no aparelho ou busque por cidade ou CEP.',region:'O Radar por localização atende somente o Brasil nesta etapa.'}[e.message]||'Não foi possível obter a localização. Busque por cidade ou CEP.'):mode==='cep'?'Não foi possível localizar esse CEP. Tente outro ou pesquise por cidade.':'Não foi possível concluir a busca.')}
  finally{clearTimeout(timer);if(!signal.aborted)Busy(false)}
 }
 const show=link=>Linking.openURL(link).catch(()=>Msg('Não foi possível abrir o link.'));
 const filtered=useMemo(()=>eventList(results,near?'':city.trim(),query,me.favorites,me.profile.genres||[],sort,reference),[results,near,city,query,me.favorites,me.profile.genres,sort,reference]);
 const pins=useMemo(()=>venuePins(filtered),[filtered]);
 const localPins=useMemo(()=>venuePins(venues.map(v=>({...v,title:v.name,venue:v.address})),true),[venues]);
 const fallback=kind==='venues'?venueSearchLink(category,near?place:city):null;
 return box({gap:14},label('Radar'),
 box(row,btn('Eventos',()=>{Kind('events');reset()},kind==='events',busy),btn('Locais musicais',()=>{Kind('venues');reset()},kind==='venues',busy)),
 kind==='venues'&&box({gap:8},txt('Encontre espaços musicais. Um local não confirma que haverá um evento ou ingresso disponível.',14,muted),
 box(row,...Object.entries(venueCategories).map(([k,v])=>btn(v.label,()=>{Category(k);reset()},category===k,busy)))),
 box(row,...[['city','Por cidade'],['cep','Por CEP'],['gps','Minha localização']].map(([v,title])=>btn(title,()=>{Mode(v);Cep('');if(v==='city'&&sort==='nearby')Sort('recommended');reset()},mode===v,busy))),
 near?box({gap:10},txt(mode==='gps'?'Ao buscar, o WAVIA pede acesso à localização apenas durante o uso. O aparelho arredonda as coordenadas antes de consultar o WAVIA e a fonte selecionada (bilheterias ou Google Maps). Não rastreamos sua posição nem a mostramos no mapa.':'Ao buscar, a BrasilAPI recebe o CEP. O WAVIA e a fonte selecionada usam uma região aproximada. Você pode usar o CEP de um ponto de referência. Sem GPS.',14,muted),
 mode==='cep'&&field('CEP de referência',cep,v=>{Cep(v);reset()},{maxLength:9,keyboardType:'number-pad',editable:!busy}),
 box(row,...radii.map(n=>btn(n+' km'+(n>10&&!isPremium(access)?' • Premium':''),()=>{Km(n);reset()},n===km,busy||!radiusAllowed(access,n))))):
 box({gap:8},txt('A busca usa a cidade informada, sem GPS.',14,muted),
 field('Cidade no Brasil',city,v=>{City(v);reset()},{maxLength:70,editable:!busy,onSubmitEditing:search})),
 btn(kind==='venues'?'Buscar locais':'Buscar shows',search,true,busy||!valid),
 busy&&btn('Cancelar busca',()=>{request.cancel();Busy(false);reset()}),
 !reference&&!!message&&txt(message,14,gold),
 reference&&box(pad,txt('Parecidos com '+reference.title,18,'white',true),
 txt('Comparação por artistas e estilos entre os resultados desta busca. Seus favoritos continuam iguais.',14,muted),
 btn('Voltar a todos os shows',()=>focusShow(null))),
 kind==='venues'?box({gap:10},
 fallback&&btn('Abrir busca no Google Maps',()=>show(fallback)),
 venues.length>0&&box(pad,h(Text,{style:{color:'white',fontSize:14,fontWeight:'400'},numberOfLines:1},'Google Maps'),
 localPins.length>0&&h(RadarEventMap,{pins:localPins,region:pinRegion(localPins),title:'Locais no mapa',note:'Espaços públicos indicados pelo Google Maps.'}),
 ...venues.map(v=>h(View,{key:v.id,style:{gap:9,borderTopColor:'#81699c',borderTopWidth:1,paddingTop:10}},label(v.name),txt(v.address,14,muted),
 v.distanceKm!=null&&txt('Aprox. '+v.distanceKm.toLocaleString('pt-BR')+' km em linha reta',14,muted),
 ...(v.attributions||[]).map((a,i)=>h(View,{key:a.provider+':'+i},a.url?btn(a.provider,()=>show(a.url)):txt(a.provider,14,muted))),
 btn('Como chegar',()=>show(placeDirections(v)))))),
 box(row,btn('Termos Google Maps',()=>show('https://maps.google.com/help/terms_maps/')),btn('Privacidade Google',()=>show('https://policies.google.com/privacy')))):
 box({gap:8},txt('Agendas oficiais',16,'white',true),box(row,...agendas(near?place:city).map(a=>btn(a.name,()=>show(a.url))))),
 results.length>0&&box({gap:8},txt('Ordenar eventos',14,muted),
 box(row,btn('Para você',()=>{Sort('recommended');Show(10)},sort==='recommended'),
 btn('Em breve',()=>{Sort('upcoming');Show(10)},sort==='upcoming'),
 near&&btn('Mais próximos',()=>{Sort('nearby');Show(10)},sort==='nearby')),
 !reference&&sort==='recommended'&&txt('Priorizamos seus artistas e gêneros favoritos, depois estilos relacionados, distância e data.',13,muted)),
 results.length>0&&field('Filtrar por artista, estilo, local ou evento',query,v=>{Q(v);Show(10)}),
 results.length>0&&!filtered.length&&txt(reference&&!query?'Não encontramos outro show parecido nesta busca. Tente outra cidade ou amplie o raio.':'Nenhum evento corresponde ao filtro.'),
 pins.length>0&&h(RadarEventMap,{pins,region:pinRegion(pins)}),
 ...filtered.slice(0,shown).map(e=>h(View,{key:String(e.id),style:pad},label(e.title),txt([e.venue,e.city].filter(Boolean).join(' · ')),
 txt(e.dateOnly?e.starts_at.slice(0,10).split('-').reverse().join('/'):new Date(e.starts_at).toLocaleString('pt-BR')),
 e.distanceKm!=null&&txt('Aprox. '+e.distanceKm.toLocaleString('pt-BR')+' km em linha reta',14,muted),
 !!e.reasons.length&&txt(e.reasons.join(' · '),15,gold),
 !reference&&(e.artists.length>0||e.genres.length>0)&&btn('Ver shows parecidos',()=>focusShow(e)),
 ...e.offers.map(o=>btn('Ver em '+o.name,()=>show(o.url),true)),
 (!!e.venue||!!e.venuePosition)&&box(row,btn('Abrir no Google Maps',()=>show(mapsLink(e))),btn('Como chegar',()=>show(directionsLink(e)))))),
 filtered.length>shown&&btn('Mostrar mais eventos',()=>Show(n=>n+10)));
}
function Community({me}){
 const [events,E]=useState([]),[msg,S]=useState('Carregando…');
 useEffect(()=>{let active=true;if(me.settings.community)rpc('events').then(r=>{if(active){E(r);S(r.length?'':'Nenhum show ou evento compatível publicado ainda.')}}).catch(e=>S(errorText(e)));return()=>{active=false}},[me]);
 if(!me.settings.community)return txt('Comunidade desativada. Altere essa opção em Privacidade.');
 return box({gap:12},label('Na sua frequência'),txt('Shows e eventos por bandas, artistas e estilos favoritos. Sem usar GPS.',15,muted),
 !!msg&&txt(msg),...eventList(events,'','',me.favorites,me.profile.genres||[]).map(e=>h(View,{key:e.id,style:pad},label(e.title),txt(e.city+' · '+new Date(e.starts_at).toLocaleString('pt-BR')),e.reasons.length>0&&txt(e.reasons.join(' · '),16,gold),
 btn('Ver evento',()=>Linking.openURL(e.source_url).catch(()=>S('Não foi possível abrir o evento.')),true))));
}

async function logout(){await db.auth.signOut({scope:'local'})}
function DeleteAccount(){
 const [pass,P]=useState(''),[confirm,C]=useState(''),[error,E]=useState(''),[busy,B]=useState(false);
 async function remove(){
 B(true);
 try{
 const {data:{session}}=await db.auth.getSession();
 const res=await fetch(url+'/functions/v1/wavia-delete',{method:'POST',redirect:'error',credentials:'omit',cache:'no-store',headers:{apikey:anon,Authorization:'Bearer '+session.access_token,'Content-Type':'application/json'},body:JSON.stringify({password:pass,confirm})});
 if(!res.ok)throw Error();
 await logout();
 }catch{E('Não foi possível excluir. Confira a senha e tente de novo.')}finally{B(false)}
 }
 return box({gap:10},label('Excluir minha conta'),txt('A exclusão apaga perfil, preferências, conexões e mensagens de ambos os lados. Denúncias sem vínculo com a conta podem permanecer. A ação é permanente.',14,muted),
 field('Senha atual',pass,P,{secureTextEntry:true}),field('Digite EXCLUIR para confirmar',confirm,C),
 !!error&&txt(error,15,gold),btn('Excluir permanentemente',remove,false,busy||!pass||confirm!=='EXCLUIR'));
}
function Privacy({me,update}){
 return box({gap:14},label('Privacidade'),
 txt('Comunidade • recomendações musicais. Seu perfil pessoal não aparece automaticamente nas sugestões de pessoas.'),
 btn(me.settings.community?'Desativar Comunidade':'Ativar Comunidade',()=>update('settings',{community:!me.settings.community})),
 ...Object.entries(modes).map(([key,v])=>box(pad,txt(v+(me.modes[key]?.enabled?' • ativo':' • desativado')),me.modes[key]?.enabled&&btn('Pausar '+v,()=>update('mode',{...me.modes[key],enabled:false})))),
 btn(me.settings.radar?'Desativar Radar':'Ativar Radar',()=>update('settings',{radar:!me.settings.radar})),txt('Busque por cidade ou CEP, ou autorize a localização somente ao buscar no Radar.',15,muted),
 label('Bloqueios'),...me.blocked.map(b=>h(View,{key:b.peer},btn('Desbloquear '+b.display_name,()=>update('unblock',{target:b.peer})))),
 btn('Sair da conta',logout),h(DeleteAccount));
}
function PlanScreen({access,refresh}){
 const premium=isPremium(access);
 return box({gap:14},label('Planos WAVIA'),
 box(pad,label(premium?'Seu plano: Premium':'Seu plano: Free'),txt('Comunidade, biblioteca musical, amizades e controles de segurança e privacidade disponíveis sem pagamento.',15,muted)),
 box(pad,label('Premium'),txt('Radar com raio de 25 e 50 km e filtro avançado de sintonia no Namoro. Benefícios sem anúncios e outras funções serão liberados futuramente.',15,muted),
 txt('Assinaturas ainda não disponíveis. Não há cobrança nesta versão.',15,gold)),
 btn('Atualizar meu plano',refresh,true));
}
function accessRequest(){
 let revision=0,active=false;
 return {activate(){active=true},stop(){active=false;revision++},start(){return ++revision},current(n){return active&&revision===n}};
}
function AccessGate({user}){
 const [access,A]=useState(null),[error,E]=useState(''),[busy,B]=useState(false);
 const [requestState]=useState(accessRequest);
 const load=useCallback(async (request=false)=>{
  const n=requestState.start(); if(request)B(true);
  try{
   const value=check(await db.rpc(request?'wavia_request_age_verification':'wavia_access_status'));
   if(!validAccess(value))throw Error('access');
   if(requestState.current(n)){A(value);E('')}
  }catch{if(requestState.current(n)){A(null);E('Não foi possível confirmar o acesso. Tente novamente.')}}
  finally{if(requestState.current(n))B(false)}
 },[requestState]);
 useEffect(()=>{
  requestState.activate();Promise.resolve().then(()=>load());
  const listener=AppState.addEventListener('change',state=>{if(state==='active')load()});
  const timer=setInterval(()=>{if(AppState.currentState==='active')load()},30000);
  return()=>{requestState.stop();clearInterval(timer);listener.remove()};
 },[load,requestState]);
 if(isVerified(access))return h(Home,{user,access,refreshAccess:()=>load()});
 const status=access?.age_status;
 return h(Page,null,h(Logo),box(pad,label('Confirme que você tem 18 anos ou mais'),txt('A data informada no cadastro não substitui a verificação. Ela é necessária para acessar a rede social e não pode ser comprada.',15,muted),
 status==='pending'?txt('Sua solicitação está pendente. O serviço externo de verificação ainda não está habilitado nesta versão.',15,gold):
 ['rejected','revoked'].includes(status)?txt('Não foi possível confirmar sua idade. A conta permanece restrita até revisão.',15,gold):
 status==='expired'?txt('Sua verificação expirou. Solicite uma nova.',15,gold):null,
 !!error&&txt(error,15,gold),
 ['unrequested','expired'].includes(status)&&btn('Solicitar verificação',()=>load(true),true,busy),
 btn('Atualizar situação',()=>load(),false,busy),btn('Sair',logout)),
 h(DeleteAccount));
}
function Home({user,access,refreshAccess}){
 const library=useLibraryImport(user);
 const [me,set]=useState(null),[tab,T]=useState('community'),[pair,A]=useState(null),[err,E]=useState(''),[notice,N]=useState(''),[ch,H]=useState('friends'),[refresh,V]=useState(0);
 const [lock]=useState(createLock),seen=useRef(null);
 const [adaptive,adapt]=useState(false);
 const [newPair,notify]=useState(null);
 const watch=!!(me?.modes?.friends?.enabled||me?.modes?.dating?.enabled);
 useEffect(()=>{
   if(!watch){seen.current=null;return}
   let live=true;
   async function poll(){
     if(AppState.currentState==='background')return;
     try{
       const rows=await rpc('pairs');
       if(!live)return;
       const ids=new Set(rows.map(p=>p.id));
       const fresh=seen.current&&rows.find(p=>!seen.current.has(p.id));
       seen.current=ids;
       notify(old=>fresh||(old&&ids.has(old.id)?old:null));
     }catch{if(live)notify(null)}
   }
   poll();const timer=setInterval(poll,30000);
   return()=>{live=false;clearInterval(timer)};
 },[watch]);
 async function update(op='me',d={}){
 if(!lock.enter())return false;E('');N('');
 try{
 const data=await rpc(op,d);set(data);if(op==='mode')notify(null);
 if(op==='save'){T('music');N('Perfil salvo. Personalize seus favoritos.')}
 else if(op!=='me')N('Alterações salvas.');
 return true;
 }catch(e){E(errorText(e));return false}finally{lock.leave()}
 }
 useEffect(()=>{
 let live=true;
 rpc('me').then(data=>{if(live)set(data)}).catch(e=>{if(live)E(errorText(e))});
 return()=>{live=false};
 },[]);
 function open(p){A(p);T('chat')}
 const ready=!!me?.profile;
 const eventMe=sessionTaste(me,library.choices);
 const nav={community:'Comunidade',...(me?.settings.radar?{radar:'Radar'}:{}),music:'Música',match:'Match',chat:'Chat',profile:'Perfil',plans:'Planos',privacy:'Privacidade'};
 return h(Page,{key:tab,genres:adaptive?(me?.profile?.genres||[]):[]},txt('WAVIA',22,gold,true),ready&&box(row,...Object.entries(nav).map(([k,v])=>btn(v,()=>{T(k);E('');N('');A(null);V(x=>x+1)},tab===k))),
 watch&&!!newPair&&tab!=='chat'&&tab!=='match'&&btn('Novo Match em '+modes[newPair.mode],()=>{notify(null);open(newPair)},true),
 !!err&&txt(err,16,gold,true),!!notice&&txt(notice,15,muted),
 !me?box({},btn('Recarregar perfil',()=>update()),btn('Sair',logout)):
 !ready?box({gap:12},h(Profile,{me,update}),btn('Sair',logout)):
 tab==='radar'&&me.settings.radar?h(Radar,{key:isPremium(access)?'premium':'free',me:eventMe,access}):tab==='community'?h(Community,{me:eventMe}):tab==='profile'?h(Profile,{me,update}):tab==='music'?h(Music,{me,update,library}):
 tab==='plans'?h(PlanScreen,{access,refresh:refreshAccess}):tab==='privacy'?box({gap:14},btn(adaptive?'Usar cores padrão':'Adaptar cores aos meus gêneros nesta sessão',()=>adapt(!adaptive)),h(Privacy,{me,update})):tab==='chat'?h(Chat,{key:pair?.id||'inbox',pair,user,open,update}):
 box({gap:14},box(row,...Object.entries(modes).map(([k,v])=>btn(v,()=>H(k),ch===k))),h(Mode,{key:ch+':'+(isPremium(access)?'premium':'free'),me,ch,open,update,refresh,access})));
}
export default function Wavia(){
 const [user,U]=useState(null),[recover,R]=useState(false),[error,E]=useState('');
 useEffect(()=>{
 if(!db)return;
 const {data:{subscription}}=db.auth.onAuthStateChange((event,session)=>{U(session?.user?.id||null);if(!session)R(false);if(event==='PASSWORD_RECOVERY')R(true)});
 async function receive(link){
 if(!link||!link.startsWith(redirect+'#'))return;
 const params=new URLSearchParams(link.split('#')[1]);
 if(!['signup','recovery'].includes(params.get('type')))return;
 if(params.get('type')==='signup'){E('E-mail confirmado. Entre com sua senha.');return}
 try{
 const access_token=params.get('access_token'),refresh_token=params.get('refresh_token');
 if(!access_token||!refresh_token)throw Error();
 R(true);check(await db.auth.setSession({access_token,refresh_token}));E('');
 }catch{R(false);E('Link inválido ou expirado. Solicite outro.')}
 }
 Linking.getInitialURL().then(receive).catch(()=>{});
 const listen=Linking.addEventListener('url',e=>receive(e.url));
 const app=AppState.addEventListener('change',state=>state==='active'?db.auth.startAutoRefresh():db.auth.stopAutoRefresh());
 return()=>{listen.remove();app.remove();subscription.unsubscribe();db.auth.stopAutoRefresh()};
 },[]);
 if(!db)return h(SafeAreaProvider,null,box({padding:24},txt('WAVIA indisponível. Configure o ambiente de acesso.',16,'#662699')));
 return h(SafeAreaProvider,null,!user&&!!error&&txt(error,15,'#662699'),
 user&&!recover?h(AccessGate,{user,key:user}):h(Auth,{key:recover?'reset':'auth',recovery:recover,finish:()=>R(false)}));
}

