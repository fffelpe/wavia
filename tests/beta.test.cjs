const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const m = require('../src/beta/model');
const step=(s,type,value,extra={})=>m.reduce(s,{type,value,...extra});
const enter=()=>m.reduce(m.initial(),{type:'enter',adult:true});
const events=m.catalog(new Date('2026-12-21T12:00:00'));
test('18+ demo gate and independent default modes',()=>{
 const s=m.initial();
 assert.strictEqual(m.reduce(s,{type:'enter',adult:false}),s);
 assert.strictEqual(step(s,'toggle','radar'),s);
 const n=enter();assert.equal(n.entered,true);
 assert.equal(n.community,true);assert.equal(n.radar,false);assert.equal(n.friends,false);assert.equal(n.dating,false);
 const f=step(n,'toggle','friends');assert.equal(f.friends,true);assert.equal(f.dating,false);
 const regional=step(f,'region','friends');assert.equal(regional.regions.friends,true);assert.equal(regional.regions.dating,false);
 assert.equal(step(regional,'toggle','friends').regions.friends,false);
 assert.deepEqual(step(regional,'reset'),m.initial());
});
test('actual event ranking changes with music preferences, favorite and save',()=>{
 let s=enter();assert.equal(m.community(s,events)[0].id,'e1');
 s=step(step(s,'favorite','Delano Smith'),'favorite','Chic');
 s=step(step(s,'genre','Deep House'),'genre','Soulful House');
 s=step(s,'favorite','Nina Simone');
 assert.equal(m.community(s,events)[0].id,'e2');
 s=step(s,'save','e2');assert.deepEqual(s.saved,['e2']);
 s=step(s,'stream','YouTube Music');assert.deepEqual(s.connected,['YouTube Music']);
 assert.deepEqual(step(s,'stream','YouTube Music').connected,[]);
});
test('Radar requires opt-in, validates test CEP, restricts radius and supports denial',()=>{
 let s=enter();assert.deepEqual(m.radarResults(step(s,'search'),events),[]);
 s=step(s,'toggle','radar');s=step(s,'area','cep');s=step(s,'cep','12345-678');s=step(s,'search');
 assert.equal(s.radarStatus,'invalid');assert.deepEqual(m.radarResults(s,events),[]);
 s=step(s,'cep','01000-000');s=step(s,'search');
 assert.deepEqual(m.radarResults(s,events).map(x=>x.id).sort(),['e1','e2']);
 s=step(s,'radius',50);assert.equal(s.radius,10);
 s=step(step(s,'plan','premium'),'radius',50);s=step(s,'search');assert.equal(m.radarResults(s,events).length,4);
 s=step(s,'plan','free');assert.equal(s.radius,10);assert.equal(s.radarStatus,'idle');
 s=step(s,'area','gps');s=step(s,'deny');assert.equal(s.radarStatus,'denied');assert.deepEqual(m.radarResults(s,events),[]);
 s=step(s,'area','city');s=step(s,'search');assert.equal(m.radarResults(s,events).length,4);
 s=step(s,'city','Rio de Janeiro');s=step(s,'search');assert.deepEqual(m.radarResults(s,events).map(x=>x.id),['e5']);
 s=step(s,'radarKind','venues');s=step(s,'search');assert.deepEqual(m.radarResults(s,events).map(x=>x.id),['v5']);
 assert.equal(m.radarResults(step(s,'category','Clubes'),events).length,0);
});
test('matches, blocked profiles, chats and separate regional preferences',()=>{
 let s=enter();
 assert.deepEqual(m.suggestions(s),[]);
 s=step(s,'toggle','friends');assert.equal(m.suggestions(s)[0].id,'p1');
 s=step(s,'vote','p1',{vote:'like'});assert.equal(m.canChat(s,'p1','friends'),true);assert.equal(m.canChat(s,'p1','dating'),false);
 s=step(s,'message','Texto privado simulado',{id:'p1',mode:'friends'});
 assert.deepEqual(s.messages['p1|friends'],['Texto privado simulado']);
 s=step(s,'toggle','dating');s=step(s,'mode','dating');assert.ok(m.suggestions(s).some(p=>p.id==='p1'));
 s=step(s,'vote','p1',{vote:'block'});assert.equal(m.canChat(s,'p1','friends'),false);assert.equal(m.canChat(s,'p1','dating'),false);assert.deepEqual(s.messages,{});assert.ok(s.blocked.includes('p1'));
 assert.strictEqual(step(s,'message','Não permitido',{id:'p1',mode:'friends'}),s);
});
test('feedback omits chat, location, favorites, and account identifiers',()=>{
 let s=enter();s=step(s,'toggle','friends');s=step(s,'vote','p1',{vote:'like'});s=step(s,'message','PRIVATE_CHAT',{id:'p1',mode:'friends'});
 s=step(s,'toggle','radar');s=step(s,'area','cep');s=step(s,'cep','01000-000');
 assert.equal(m.feedback(s,0,'ok'),null);assert.equal(m.feedback(s,5,''),null);
 const report=m.feedback(s,5,'Radar está claro');
 assert.match(report,/5\/5/);assert.match(report,/Radar está claro/);
 for(const value of ['PRIVATE_CHAT','01000-000','Delano Smith','p1'])assert.ok(!report.includes(value));
});
test('beta EAS profiles and isolated native identifiers',()=>{
 const app=require('../app.json').expo, config=require('../app.config');
 const oldA=process.env.WAVIA_APP_VARIANT,oldB=process.env.EXPO_PUBLIC_WAVIA_BETA,oldMap=process.env.WAVIA_MAPS_ANDROID;
 try{
  process.env.WAVIA_APP_VARIANT='beta';process.env.EXPO_PUBLIC_WAVIA_BETA='1';process.env.WAVIA_MAPS_ANDROID='test';
  const b=config({config:app});
  assert.equal(b.ios.bundleIdentifier,'social.joinwavia.beta');assert.equal(b.android.package,'social.joinwavia.beta');
  assert.equal(b.extra.radarGoogle.android,false);assert.ok(b.android.blockedPermissions.includes('android.permission.ACCESS_FINE_LOCATION'));
  assert.ok(!JSON.stringify(b.plugins).includes('expo-location'));assert.ok(!JSON.stringify(b.plugins).includes('react-native-maps'));
  assert.ok(fs.existsSync(b.icon));assert.equal(b.updates.enabled,false);
  delete process.env.EXPO_PUBLIC_WAVIA_BETA;assert.throws(()=>config({config:app}));
  delete process.env.WAVIA_APP_VARIANT;
  assert.equal(config({config:app}).extra.radarGoogle.android,true);
  const eas=require('../eas.json');for(const name of ['beta-preview','beta-store'])assert.deepEqual(eas.build[name].env,{WAVIA_APP_VARIANT:'beta',EXPO_PUBLIC_WAVIA_BETA:'1'});
  assert.equal(eas.build['beta-preview'].android.buildType,'apk');assert.equal(eas.build['beta-store'].android.buildType,'app-bundle');
  assert.equal(eas.submit['beta-store'].android.track,'internal');
 }finally{
  for(const[k,v]of Object.entries({WAVIA_APP_VARIANT:oldA,EXPO_PUBLIC_WAVIA_BETA:oldB,WAVIA_MAPS_ANDROID:oldMap}))v===undefined?delete process.env[k]:process.env[k]=v;
 }
});

test('beta map is optional, city-only and consent is cleared when leaving Radar or changing area',()=>{
 let s=enter();
 assert.equal(s.radarMap,false);
 assert.strictEqual(step(s,'radarMap',true),s);
 s=step(step(s,'toggle','radar'),'tab','radar');
 s=step(s,'radarMap',true);assert.equal(s.radarMap,true);
 s=step(s,'city','Curitiba');assert.equal(s.radarMap,false);
 s=step(s,'radarMap',true);s=step(s,'area','gps');assert.equal(s.radarMap,false);
 assert.strictEqual(step(s,'radarMap',true),s);
 s=step(step(s,'area','city'),'radarMap',true);
 assert.equal(step(s,'tab','library').radarMap,false);
 assert.equal(step(s,'toggle','radar').radarMap,false);
 assert.equal(step(s,'reset').radarMap,false);
});
test('map transmits only a selected public city and uses a safe fallback without a configured key',()=>{
 const {betaMapLinks}=require('../src/beta/map');
 const links=betaMapLinks('São Paulo','public-fixture');
 const map=new URL(links.embed);
 assert.equal(map.origin,'https://www.google.com');
 assert.equal(map.pathname,'/maps/embed/v1/search');
 assert.equal(map.searchParams.get('q'),'casas de shows e música ao vivo em São Paulo, Brasil');
 assert.deepEqual([...map.searchParams.keys()].sort(),['key','language','q','region']);
 assert.equal(betaMapLinks('Curitiba','').embed,null);
 assert.equal(betaMapLinks('01000-000','public-fixture'),null);
 assert.equal(betaMapLinks('-23.551,-46.631','public-fixture'),null);
});
