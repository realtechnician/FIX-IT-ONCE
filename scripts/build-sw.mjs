import {readdir,readFile,writeFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
const base='/FIX-IT-ONCE/';
const walk=async dir=>(await Promise.all((await readdir(dir,{withFileTypes:true})).map(e=>e.isDirectory()?walk(`${dir}/${e.name}`):`${dir}/${e.name}`))).flat();
const files=(await walk('dist')).filter(f=>!f.endsWith('/sw.js'));
const hash=createHash('sha256');for(const file of files.sort())hash.update(await readFile(file));
const cache='fix-it-once-shell-'+hash.digest('hex').slice(0,16);
const urls=[base,...files.map(f=>base+f.slice(5))];
const html=await readFile('dist/index.html','utf8');
await writeFile('dist/sw.js',`
const CACHE=${JSON.stringify(cache)};
const BASE=${JSON.stringify(base)};
const ASSETS=${JSON.stringify(urls)};
const HTML=${JSON.stringify(html)};
self.addEventListener('install',event=>event.waitUntil((async()=>{
 const cache=await caches.open(CACHE);
 await cache.addAll(ASSETS.filter(url=>url!==BASE&&!url.endsWith('/index.html')));
 // Embed the exact shell for this release, rather than a possibly older HTTP-cached page.
 await cache.put(BASE,new Response(HTML,{headers:{'Content-Type':'text/html; charset=utf-8'}}));
 await cache.put(BASE+'index.html',new Response(HTML,{headers:{'Content-Type':'text/html; charset=utf-8'}}));
})()));
self.addEventListener('message',event=>{if(event.data==='ACTIVATE_UPDATE')self.skipWaiting()});
self.addEventListener('activate',event=>event.waitUntil((async()=>{
 for(const name of await caches.keys())if(name.startsWith('fix-it-once-shell-')&&name!==CACHE)await caches.delete(name);
 await self.clients.claim();
})()));
self.addEventListener('fetch',event=>{
 const url=new URL(event.request.url);
 if(event.request.method!=='GET'||url.origin!==self.location.origin||!url.pathname.startsWith(BASE))return;
 // No account data, credentials, API responses, or private photos in Cache Storage.
 if(event.request.mode==='navigate'){
  event.respondWith(caches.open(CACHE).then(async cache=>(await cache.match(BASE))||fetch(event.request)));
 }else if(ASSETS.includes(url.pathname)){
  event.respondWith(caches.open(CACHE).then(async cache=>(await cache.match(url.pathname))||fetch(event.request)));
 }
});
`);
console.log(`Offline shell generated: ${cache}, ${urls.length} resources`);
