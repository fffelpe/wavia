import { createClient } from 'npm:@supabase/supabase-js@2.89.0'
const db=createClient(Deno.env.get('SUPABASE_URL')!,Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!,{auth:{persistSession:false,autoRefreshToken:false}})
const headers={'Access-Control-Allow-Origin':'*','Access-Control-Allow-Headers':'authorization, apikey, content-type, x-client-info','Access-Control-Allow-Methods':'POST, OPTIONS','Cache-Control':'no-store'}
const reply=(data:unknown,status=200)=>Response.json(data,{status,headers})
Deno.serve(async req=>{
 if(req.method==='OPTIONS') return new Response('ok',{headers})
 if(req.method!=='POST')return reply({error:'POST'},405)
 const body=await req.json().catch(()=>null)
 const kind=body?.kind
 const q=typeof body?.q==='string'?body.q.normalize('NFC').trim().replace(/\s+/gu,' '):''
 const artist=kind==='recording'&&typeof body?.artist==='string'?body.artist.normalize('NFC').trim().replace(/\s+/gu,' '):''
 if(body?.artist!==undefined&&(!artist||artist.length>100||!/[\p{L}\p{N}]/u.test(artist)))return reply({error:'Artista inválido'},400)
 if(!['artist','release','recording'].includes(kind)||q.length<(artist?1:2)||q.length>100||!/[\p{L}\p{N}]/u.test(q))return reply({error:'Busca inválida'},400)
 const k=artist?'v2:recording:'+JSON.stringify([q.toLowerCase(),artist.toLowerCase()]):'v1:'+kind+':'+q.toLowerCase()
 try{
 for(let attempt=0;attempt<3;attempt++){
 for(let i=0;i<5;i++){
 const hit=await db.from('musicbrainz_cache').select('response').eq('cache_key',k).gt('expires_at',new Date().toISOString()).maybeSingle()
 if(hit.error)throw hit.error
 if(hit.data)return reply({cache:'hit',items:hit.data.response})
 const slot=await db.rpc('mb_claim')
 if(slot.error)throw slot.error
 if(slot.data)break
 if(i===4)return reply({error:'Tente novamente'},429)
 await new Promise(r=>setTimeout(r,450))
 }
 const url=new URL('https://musicbrainz.org/ws/2/'+kind)
 const phrase=JSON.stringify(artist)
 const query=kind+':'+JSON.stringify(q)+(artist?' AND (artist:'+phrase+' OR artistname:'+phrase+' OR creditname:'+phrase+')':'')
 url.search=new URLSearchParams({query,fmt:'json',limit:artist?'25':'10'}).toString()
 const res=await fetch(url,{headers:{'User-Agent':'WAVIA/1.0 ( https://github.com/fffelpe )','Accept':'application/json'},signal:AbortSignal.timeout(10000)})
 if([503,429].includes(res.status)&&attempt<2){
 const delay=Number(res.headers.get('retry-after')||0)
 if(delay>6||!Number.isFinite(delay))return reply({error:'MusicBrainz ocupado'},503)
 await res.body?.cancel()
 await new Promise(r=>setTimeout(r,Math.max(delay*1000,2200*(attempt+1))+Math.random()*500))
 continue
 }
 if(!res.ok)return reply({error:'MusicBrainz',status:res.status},502)
 const items=(await res.json())[kind+'s']
 if(!Array.isArray(items))return reply({error:'Formato inesperado'},502)
 const saved=await db.rpc('mb_store',{k,kind,items})
 if(saved.error)throw saved.error
 return reply({cache:'miss',items})
 }
 return reply({error:"Tente novamente"},503)
 }catch(e){console.error('mb',e instanceof Error?e.name:'database');return reply({error:'Busca indisponível'},503)}
})