// Shared fixed categories: never forward arbitrary search terms or URLs.
const venueCategories={
 shows:{label:'Casas de shows',query:'casas de shows',type:'concert_hall'},
 clubs:{label:'Clubes',query:'clubes de música e dança',type:'night_club'},
 live:{label:'Música ao vivo',query:'bares com música ao vivo',type:'bar'}
};
function venueCategory(k){return Object.hasOwn(venueCategories,k)?venueCategories[k]:null}
function venueSearchLink(category,city){
 const c=venueCategory(category);
 if(!c||typeof city!=='string'||!city.trim())return null;
 return 'https://www.google.com/maps/search/?api=1&query='+encodeURIComponent(c.query+' em '+city.trim()+', Brasil');
}
function placeDirections(p){
 return 'https://www.google.com/maps/dir/?api=1&destination='+encodeURIComponent(p.name+' '+p.address)+'&destination_place_id='+encodeURIComponent(p.id);
}
module.exports={venueCategories,venueCategory,venueSearchLink,placeDirections};
