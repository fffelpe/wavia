// Last.fm Web Authentication. Only the provider-confirmed username is used.
const {createHash}=require('node:crypto');
const endpoint='https://ws.audioscrobbler.com/2.0/';
async function lastfmLibrary({client,secret,code},request=fetch){
 if(!client||!secret||!code||!/^[a-zA-Z0-9_-]{8,128}$/.test(code))throw Error('authorization');
 // The signature format is prescribed by Last.fm and is not used for WAVIA login.
 const fields={api_key:client,method:'auth.getSession',token:code};
 const str=Object.keys(fields).sort().map(k=>k+fields[k]).join('');
 const api_sig=createHash('md5').update(str+secret,'utf8').digest('hex');
 const call=async(url,options={})=>{
  const res=await request(url,{...options,redirect:'error',signal:AbortSignal.timeout(8500)});
  if(!res.ok)throw Error('provider unavailable');
  const data=await res.json();
  if(!data||data.error)throw Error('provider data');
  return data;
 };
 const session=(await call(endpoint,{method:'POST',body:new URLSearchParams({...fields,api_sig,format:'json'})})).session;
 if(!session?.key||typeof session.name!=='string'||!session.name.trim())throw Error('session');
 const url=new URL(endpoint);
 url.search=new URLSearchParams({method:'user.getTopTracks',api_key:client,user:session.name,period:'3month',limit:'50',format:'json'});
 const {toptracks}=await call(url);
 if(!Array.isArray(toptracks?.track))throw Error('provider data');
 const items=new Map();
 for(const row of toptracks.track.slice(0,50)){
  const artist=typeof row?.artist?.name==='string'?row.artist.name.trim():'';
  const title=typeof row?.name==='string'?row.name.trim():'';
  if(!artist||!title||artist.length>100||title.length>100)continue;
  const key=JSON.stringify([artist,title]).normalize('NFC').toLowerCase();
  if(!items.has(key))items.set(key,{id:String(items.size+1),artist,title});
 }
 return {tracks:[...items.values()],limited:Number(toptracks['@attr']?.totalPages)>1};
}
module.exports={lastfmLibrary};
