import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile,readdir} from 'node:fs/promises';
import vm from 'node:vm';
test('production worker precaches app, loads it when network is unavailable, and avoids account API caching',async()=>{
 const events={},stores=new Map();let activeCache;
 const caches={open:async name=>{if(!stores.has(name))stores.set(name,new Map());const values=stores.get(name);return {put:async(url,response)=>values.set(url,response),addAll:async urls=>{for(const url of urls){const path=url==='/FIX-IT-ONCE/'?'index.html':url.replace('/FIX-IT-ONCE/','');values.set(url,new Response(await readFile('dist/'+path))) }activeCache=values},match:async url=>values.get(url)?.clone()}},keys:async()=>[...stores.keys()],delete:async name=>stores.delete(name)};
 let networkCalls=0;
 const context={self:{location:{origin:'https://realtechnician.github.io'},clients:{claim:async()=>{}},addEventListener:(name,fn)=>events[name]=fn,skipWaiting:()=>{}},caches,URL,Response,fetch:async()=>{networkCalls++;throw new Error('offline')}};
 vm.runInNewContext(await readFile('dist/sw.js','utf8'),context);
 await new Promise((resolve,reject)=>events.install({waitUntil:p=>p.then(resolve,reject)}));
 assert.ok(activeCache.size>5);await new Promise((resolve,reject)=>events.activate({waitUntil:p=>p.then(resolve,reject)}));
 let response;
 events.fetch({request:{url:'https://realtechnician.github.io/FIX-IT-ONCE/?offline-test',method:'GET',mode:'navigate'},respondWith:p=>response=p});
 assert.match(await (await response).text(),/Fix It Once/);
 for(const [url] of activeCache){if(!url.includes('/assets/'))continue;events.fetch({request:{url:'https://realtechnician.github.io'+url,method:'GET'},respondWith:p=>response=p});assert.ok((await (await response).arrayBuffer()).byteLength>0)}
 let intercepted=false;events.fetch({request:{url:'https://fsvbkpiotonvqyichjiw.supabase.co/rest/v1/fix_it_once_fixes',method:'GET'},respondWith:()=>intercepted=true});assert.equal(intercepted,false);assert.equal(networkCalls,0);
 const manifest=JSON.parse(await readFile('dist/manifest.webmanifest','utf8'));assert.equal(manifest.display,'standalone');assert.equal(manifest.start_url,'/FIX-IT-ONCE/');
 for(const icon of manifest.icons)assert.ok((await readFile('dist/'+icon.src)).byteLength>0);
 assert.ok((await readdir('dist/assets')).some(f=>f.endsWith('.js')));
});
