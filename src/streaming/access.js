// A UI convenience only: all paid and age-restricted operations are checked by the server.
function validAccess(value){
 return value && ['unrequested','pending','verified','expired','rejected','revoked'].includes(value.age_status)
  && ['free','premium'].includes(value.plan) && typeof value.radar_enabled==='boolean'
  && (value.age_status==='verified'||(value.plan==='free'&&!value.radar_enabled));
}
function isVerified(value){return !!validAccess(value)&&value.age_status==='verified'}
function isPremium(value){return isVerified(value)&&value.plan==='premium'}
function radiusAllowed(value,km){
 return isVerified(value)&&[5,10,25,50].includes(km)&&(km<=10||isPremium(value));
}
module.exports={validAccess,isVerified,isPremium,radiusAllowed};
