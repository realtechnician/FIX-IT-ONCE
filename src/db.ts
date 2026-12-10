export type Fix = {id:string; problem:string; solution:string; phrases:string; folder:string; photo?:Blob; updated:number; example?:boolean; revision?:number; photoPath?:string; mutationToken?:string};
const examples:Fix[] = [
{id:'display',problem:'Monitor has a black screen',solution:'1. Turn off the monitor and unplug its power cable.\n2. Disconnect and firmly reconnect the HDMI cable at both ends.\n3. Plug the monitor back in and select the correct HDMI input.\n\nThe loose HDMI connection was the culprit. No need to restart the computer.',phrases:'no signal, display not working, blank monitor',folder:'Tech & devices',updated:3,example:true},
{id:'wifi',problem:'Wi-Fi connected, but nothing loads',solution:'Unplug the router for 30 seconds, then reconnect it. Wait two minutes before connecting again. This cleared the stuck connection.',phrases:'internet down, offline, router',folder:'Tech & devices',updated:2,example:true},
{id:'sink',problem:'Kitchen sink draining slowly',solution:'Remove and clean the sink strainer. Use a sink plunger to clear the remaining blockage, then flush with hot tap water.',phrases:'blocked drain, clogged sink',folder:'Around the house',updated:1,example:true},
{id:'bread',problem:'Bread dough won’t rise',solution:'Move the covered bowl to a warm, draft-free spot. My kitchen was too cold. Give it another hour and look for the dough to double in size.',phrases:'flat dough, yeast',folder:'Everyday life',updated:0,example:true}
];
const dbPromise = new Promise<IDBDatabase>((resolve,reject)=>{const r=indexedDB.open('fix-it-once',1);r.onupgradeneeded=()=>{r.result.createObjectStore('fixes',{keyPath:'id'});r.result.createObjectStore('settings');};r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error)});
export async function loadFixes():Promise<Fix[]>{const db=await dbPromise;return new Promise((resolve,reject)=>{const t=db.transaction(['fixes','settings'],'readwrite');const s=t.objectStore('fixes');const r=t.objectStore('settings').get('initialized');r.onsuccess=()=>{if(!r.result){examples.forEach(x=>s.put(x));t.objectStore('settings').put(true,'initialized')}const all=s.getAll();all.onsuccess=()=>{t.oncomplete=()=>resolve(all.result)}};t.onerror=()=>reject(t.error)})}
export async function writeFix(fix:Fix){const db=await dbPromise;await new Promise<void>((resolve,reject)=>{const t=db.transaction('fixes','readwrite');t.objectStore('fixes').put(fix);t.oncomplete=()=>resolve();t.onerror=()=>reject(t.error);t.onabort=()=>reject(t.error)})}
export async function removeFix(id:string){const db=await dbPromise;await new Promise<void>((resolve,reject)=>{const t=db.transaction('fixes','readwrite');t.objectStore('fixes').delete(id);t.oncomplete=()=>resolve();t.onerror=()=>reject(t.error)})}

export async function readAccountCache(owner:string):Promise<Fix[]>{const db=await dbPromise;return new Promise((resolve,reject)=>{const t=db.transaction('settings');const r=t.objectStore('settings').get('account:'+owner);r.onsuccess=()=>resolve(r.result||[]);r.onerror=()=>reject(r.error)})}
export async function writeAccountCache(owner:string,fixes:Fix[]){const db=await dbPromise;return new Promise<void>((resolve,reject)=>{const t=db.transaction('settings','readwrite');t.objectStore('settings').put(fixes,'account:'+owner);t.oncomplete=()=>resolve();t.onerror=()=>reject(t.error)})}

// Upgrade each account cache lazily. Queue and cached fixes commit atomically.
export async function mutateAccount(owner:string,change:(state:import('./offline').AccountState)=>import('./offline').AccountState):Promise<import('./offline').AccountState>{
 const db=await dbPromise;
 return new Promise((resolve,reject)=>{
  const tx=db.transaction('settings','readwrite');const store=tx.objectStore('settings');
  let result:import('./offline').AccountState;
  const apply=(state:import('./offline').AccountState)=>{try{result=change(state);store.put(result,'offline:'+owner)}catch(e){tx.abort();reject(e)}};
  const request=store.get('offline:'+owner);
  request.onsuccess=()=>{if(request.result)apply(request.result);else{const legacy=store.get('account:'+owner);legacy.onsuccess=()=>apply({base:legacy.result||[],pending:[]})}};
  tx.oncomplete=()=>resolve(result);tx.onerror=()=>reject(tx.error);tx.onabort=()=>reject(tx.error||new Error('Local save was interrupted.'));
 });
}
