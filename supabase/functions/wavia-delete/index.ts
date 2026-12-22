import {createClient} from 'npm:@supabase/supabase-js@2.89.0'
const headers={'Access-Control-Allow-Origin':'*','Access-Control-Allow-Headers':'authorization, apikey, content-type, x-client-info','Access-Control-Allow-Methods':'POST, OPTIONS','Cache-Control':'no-store'}
Deno.serve(async req=>{
 if(req.method==='OPTIONS')return new Response('ok',{headers})
 const fail=(status:number)=>Response.json({error:'Operação recusada'},{status,headers})
 if(req.method!=='POST')return fail(405)
 const jwt=req.headers.get('authorization')?.replace(/^Bearer /i,'')
 if(!jwt)return fail(401)
 const url=Deno.env.get('SUPABASE_URL')!
 const opts={auth:{persistSession:false,autoRefreshToken:false}}
 const admin=createClient(url,Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!,opts)
 const {data:{user}}=await admin.auth.getUser(jwt)
 if(!user?.email)return fail(401)
 const body=await req.json().catch(()=>null)
 if(body?.confirm!=='EXCLUIR'||typeof body?.password!=='string'||!body.password)return fail(400)
 const auth=createClient(url,Deno.env.get('SUPABASE_ANON_KEY')!,opts)
 const check=await auth.auth.signInWithPassword({email:user.email,password:body.password})
 if(check.error||check.data.user?.id!==user.id)return fail(403)
 const revoked=await admin.auth.admin.signOut(jwt,'global')
 if(revoked.error)return fail(503)
 const {error}=await admin.auth.admin.deleteUser(user.id)
 if(error)return fail(500)
 return Response.json({deleted:true},{headers})
})