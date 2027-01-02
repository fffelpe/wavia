// The map query contains a public city only. Never accept coordinates, CEP or free text.
const {cities}=require('./cities');
function betaMapLinks(city,apiKey){
 if(!cities.includes(city))return null;
 const q='casas de shows e música ao vivo em '+city+', Brasil';
 const external='https://www.google.com/maps/search/?'+new URLSearchParams({api:'1',query:q});
 const key=typeof apiKey==='string'?apiKey.trim():'';
 const embed=key?'https://www.google.com/maps/embed/v1/search?'+new URLSearchParams({key,q,language:'pt-BR',region:'BR'}):null;
 return {external,embed};
}
module.exports={betaMapLinks};
