const fs=require('node:fs'),assert=require('node:assert/strict'),vm=require('node:vm');
const source=fs.readFileSync(__dirname+'/src/components/Wavia.js','utf8');
const ctx={...require('./src/streaming/session-taste.js'),...require('./src/streaming/agendas.js'),...require('./src/streaming/area.js'),...require('./src/streaming/mobile.js'),...require('./src/streaming/geo-engine.js'),...require('./src/streaming/access.js'),...require('./src/streaming/places.js'),process:{env:{}},CachedImage:'CachedImage',useWindowDimensions:()=>({width:360,fontScale:1}),createClient:()=>({}),useState:v=>[v,()=>{}],useEffect:()=>{},useRef:()=>({}),useCallback:f=>f,useMemo:f=>f(),Platform:{OS:'android'},h:(type,...args)=>({type,args}),console};
for(const x of ['View','Image','Pressable','LinearGradient','Text','TextInput','SafeAreaProvider','SafeAreaView','KeyboardAvoidingView','ScrollView'])ctx[x]=x;
vm.runInNewContext(source.replace(/^import .*;$/gm,'').replace('export default function','function'),ctx);
assert.equal(ctx.birthday('28/02/1996'),'1996-02-28');
for(const value of ['31/02/1996','01/01/2020','30/03/1890','XX','01/01/2100'])assert.throws(()=>ctx.birthday(value));
assert.ok(!source.includes('service_role'));
assert.ok(!/requestBackgroundPermissionsAsync|startLocationUpdatesAsync|watchPositionAsync/.test(source));
const me={settings:{gender:'',community:true},modes:{},profile:{genres:['house']},blocked:[],favorites:[]};
for(const name of ['Auth','Photo','Logo','Cover','Profile','Music','Mode','Chat','Privacy','DeleteAccount','AccessGate','PlanScreen','Community','Home','Wavia','Streams','Radar','Page']){
 const out=ctx[name]({me,ch:'dating',user:'test',uri:'',id:'test'});assert.ok(out.type,name);
}
assert.equal(ctx.errorText({message:'Invalid login credentials'}),'E-mail ou senha inválidos.');
console.log('PASS: calendar checks, component first-render smoke tests with mocks, auth error and no service key / background GPS');
