import { betaMapLinks } from '../beta/map';

export default function BetaRadarMap({city}) {
 const links=betaMapLinks(city,process.env.EXPO_PUBLIC_GOOGLE_MAPS_EMBED_KEY);
 if(!links)return null;
 return <section aria-label={'Mapa de espaços musicais em '+city} style={{background:'#392755',padding:14,borderRadius:18,display:'grid',gap:10,color:'white',minWidth:0}}>
  <strong>Locais musicais reais · {city}</strong>
  <span style={{color:'#d4c8ee',fontSize:14}}>Explore o mapa e toque nos locais. Os resultados fictícios do teste não são marcadores deste mapa.</span>
  {links.embed?<iframe title={'Google Maps · '+city} src={links.embed}
   referrerPolicy="strict-origin-when-cross-origin"
   allow="geolocation 'none'; camera 'none'; microphone 'none'"
   style={{width:'100%',height:320,border:0,borderRadius:12}}/>:
   <span role="status" style={{color:'#ffd165',fontSize:14}}>Mapa integrado ainda não configurado. Você pode abrir a busca no Google Maps.</span>}
  <a href={links.external} rel="noreferrer" target="_blank" style={{color:'#91e4ff'}}>Abrir no Google Maps</a>
 </section>;
}
