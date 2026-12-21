// Build the browser demo's pure recommendation module from the actual app modules.
const fs=require('node:fs'),path=require('node:path');
const root=path.resolve(__dirname,'../src/streaming');
const files=['area','geo-engine','recommendations','mobile'];
const entries=files.map(n=>JSON.stringify('./'+n)+':function(module,exports,require){\n'+fs.readFileSync(path.join(root,n+'.js'),'utf8')+'\n}');
fs.writeFileSync(path.resolve(__dirname,'../preview/engine.js'),'// WAVIA real client ranking, bundled without dependencies.\n(function(){const modules={'+entries.join(',\n')+'};const cache={};function require(id){id=id.replace(/\\.js$/,"");if(!modules[id])throw Error("Unknown module");if(!cache[id]){const module={exports:{}};cache[id]=module;modules[id](module,module.exports,require)}return cache[id].exports}window.WaviaEngine=Object.freeze({...require("./mobile"),...require("./recommendations")})})();\n');
// Binary preview assets are transported as base64 text so the source can be regenerated reliably.
for(const name of ['club.webp','favicon.png']){
 const out=path.resolve(__dirname,'../preview',name);
 fs.writeFileSync(out,Buffer.from(fs.readFileSync(out+'.b64','utf8').trim(),'base64'));
}
