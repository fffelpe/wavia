// Only approximate search coordinates leave the device. No location history.
const {area,point,radii}=require('./area');
function cancelled(signal){if(signal?.aborted)throw Error('cancelled')}
async function readPosition(location,signal,maxAccuracy){
 cancelled(signal);
 const permission=await location.requestForegroundPermissionsAsync();
 cancelled(signal);
 if(permission.status!=='granted')throw Error('permission');
 if(!await location.hasServicesEnabledAsync())throw Error('services');
 cancelled(signal);
 const current=await location.getCurrentPositionAsync({accuracy:location.Accuracy.Balanced});
 cancelled(signal);
 const p=point(current?.coords?.latitude,current?.coords?.longitude);
 if(!p)throw Error('region');
 const {accuracy}=current.coords;
 if(!Number.isFinite(accuracy)||accuracy<0||accuracy>maxAccuracy)throw Error('accuracy');
 if(!Number.isFinite(current.timestamp))throw Error('stale');
 const age=Date.now()-current.timestamp;
 if(age>120000||age< -30000)throw Error('stale');
 return p;
}
async function locateDevice(location,km,signal){
 if(!radii.includes(km))throw Error('region');
 const p=await readPosition(location,signal,Math.min(5000,km*500));
 const origin=area(p.lat,p.lon,km);
 if(!origin)throw Error('region');
 return {origin,city:''};
}
// Fixed 0.25-degree cells (~25 km in Brazil). Raw GPS never leaves this helper.
function regionCell(lat,lon){
 const p=point(lat,lon);
 return p?{latCell:Math.floor(p.lat*4),lonCell:Math.floor(p.lon*4)}:null;
}
async function locateRegion(location,signal){
 const p=await readPosition(location,signal,5000);
 return regionCell(p.lat,p.lon);
}
function venuePosition(event){
 const p=event?.venuePosition;
 return p&&point(p.lat,p.lon)||null;
}
// Public event coordinates only; never a user's location.
function venuePins(events,fromPlaces=false){
 return events.flatMap(e=>{
  const p=venuePosition(e);
  return p?[{id:String(e.id),...(fromPlaces?{placeId:e.id}:{}),title:e.title,venue:e.venue,latitude:p.lat,longitude:p.lon}]:[];
 }).slice(0,100);
}
function pinRegion(pins){
 if(!pins.length)return null;
 const lat=pins.map(p=>p.latitude),lon=pins.map(p=>p.longitude);
 const bottom=Math.min(...lat),top=Math.max(...lat),left=Math.min(...lon),right=Math.max(...lon);
 return {latitude:(top+bottom)/2,longitude:(right+left)/2,
  latitudeDelta:Math.max(0.025,(top-bottom)*1.35),longitudeDelta:Math.max(0.025,(right-left)*1.35)};
}
function directionsLink(event){
 const p=venuePosition(event);
 const destination=p?p.lat+','+p.lon:[event.venue,event.city,'Brasil'].filter(Boolean).join(', ');
 return 'https://www.google.com/maps/dir/?api=1&destination='+encodeURIComponent(destination);
}
module.exports={locateDevice,locateRegion,regionCell,venuePosition,venuePins,pinRegion,directionsLink};
