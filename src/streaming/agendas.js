const cities = {
  "sao paulo": "sao-paulo-943",
  "fortaleza": "fortaleza-1638",
  "salvador": "salvador-1143",
  "belo horizonte": "belo-horizonte-1139",
  "recife": "recife-1141",
  "santos": "santos-1723",
  "rio de janeiro": "rio-de-janeiro-1672",
  "curitiba": "curitiba-1796",
  "porto alegre": "porto-alegre-1140",
  "brasilia": "brasilia-1142",
  "campinas": "campinas-1664"
};
function agendas(city) {
  const key = city.trim().normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
  const slug = Object.prototype.hasOwnProperty.call(cities,key) && cities[key];
  return [
    {name:'Ticketmaster', url:'https://www.ticketmaster.com.br/'},
    {name:slug?'Eventim · '+city.trim():'Eventim', url:slug?'https://www.eventim.com.br/city/'+slug+'/shows-musica-175/':'https://www.eventim.com.br/'},
    {name:'Ingresso.com', url:'https://www.ingresso.com/eventos'}
  ];
}
module.exports = {agendas};
