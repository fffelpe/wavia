const radii = [5,10,25,50];
function point(lat,lon) {
  if (![lat,lon].every(x => typeof x === 'number' || (typeof x === 'string' && /^-?\d+(?:\.\d+)?$/.test(x.trim())))) return null;
  lat = Number(lat); lon = Number(lon);
  if (!(lat >= -34 && lat <= 6 && lon >= -74 && lon <= -28)) return null;
  return {lat,lon};
}
function area(lat,lon,km) {
  const p = point(lat,lon);
  if (!p || !radii.includes(km)) return null;
  return {lat:+p.lat.toFixed(2),lon:+p.lon.toFixed(2),km};
}
// The mobile client rounds before transmission. Reject unexpected precision at ingress.
function parseArea(header) {
  if (typeof header !== 'string' || !/^-?\d{1,2}(?:\.\d{1,2})?,-\d{1,2}(?:\.\d{1,2})?,(?:5|10|25|50)$/.test(header)) return null;
  const [lat,lon,km] = header.split(',');
  return area(lat,lon,Number(km));
}
function distance(a,b) {
  const rad = Math.PI/180;
  const h = Math.sin((a.lat-b.lat)*rad/2)**2 +
    Math.cos(a.lat*rad)*Math.cos(b.lat*rad)*Math.sin((a.lon-b.lon)*rad/2)**2;
  return 12742*Math.asin(Math.sqrt(Math.min(1,h)));
}
async function locate(cep,km,signal,request=fetch) {
  if (signal?.aborted) throw Error('cancelled');
  if (!radii.includes(km) || !/^\d{5}-?\d{3}$/.test(cep)) throw Error('cep');
  const response = await request('https://brasilapi.com.br/api/cep/v2/'+cep.replace('-',''),{signal,credentials:'omit',redirect:'error',cache:'no-store'});
  if (!response.ok) throw Error('cep');
  const data = await response.json();
  if (signal?.aborted) throw Error('cancelled');
  const coords = data?.location?.coordinates;
  const origin = area(coords?.latitude,coords?.longitude,km);
  if (!origin || typeof data.city !== 'string' || !data.city.trim()) throw Error('cep');
  return {origin,city:data.city};
}
module.exports = {radii,area,parseArea,point,distance,locate};
