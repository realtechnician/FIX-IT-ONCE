import 'fake-indexeddb/auto';
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readOffline,queueChange,displayed,syncOffline,resolvePending} from '../src/offline.ts';
import {cloudSave,SyncConflict} from '../src/cloud.ts';
import {writeAccountCache,type Fix} from '../src/db.ts';
const fix=(id=crypto.randomUUID()):Fix=>({id,problem:'Offline black screen',solution:'Reconnect HDMI',phrases:'no signal offline',folder:'Unfiled',updated:1,photo:new Blob(['photo-bytes'],{type:'image/png'})});
function server(){
 const rows=new Map<string,Fix>();let fail=false;
 const transport={load:async()=>[...rows.values()],save:async(_owner:string,f:Fix,token:string=crypto.randomUUID())=>{
  const old=rows.get(f.id);if(old?.mutationToken===token)return old;
  if(old?.revision!==f.revision)throw new SyncConflict('conflict');
  const saved={...f,revision:(f.revision||0)+1,mutationToken:token};rows.set(f.id,saved);
  if(fail){fail=false;throw new Error('response lost after commit')}return saved;
 },remove:async(_owner:string,f:Fix)=>{const old=rows.get(f.id);if(old&&old.revision!==f.revision)throw new SyncConflict('conflict');rows.delete(f.id)}};
 return {rows,transport,loseResponse:()=>{fail=true}};
}
test('offline save and photo survive reopening storage, repeated edits coalesce, and sync retries lost replies once',async()=>{
 const owner=crypto.randomUUID(),s=server(),f=fix();
 await queueChange(owner,'save',f);
 await queueChange(owner,'save',{...f,solution:'Reconnect both HDMI ends'});
 let state=await readOffline(owner);assert.equal(state.pending.length,1);assert.equal(await displayed(state)[0].photo!.text(),'photo-bytes');
 s.loseResponse();await assert.rejects(syncOffline(owner,()=>true,s.transport),/response lost/);
 state=await readOffline(owner);assert.equal(state.pending.length,1);assert.equal(s.rows.size,1);
 state=await syncOffline(owner,()=>true,s.transport);assert.equal(state.pending.length,0);assert.equal(s.rows.size,1);assert.equal(state.base[0].revision,1);assert.equal(state.base[0].solution,'Reconnect both HDMI ends');
 await queueChange(owner,'delete',state.base[0]);assert.equal(displayed(await readOffline(owner)).length,0);
 await syncOffline(owner,()=>true,s.transport);assert.equal(s.rows.size,0);
});
test('offline changes remain separated by account and migrate legacy cached photos',async()=>{
 const a=crypto.randomUUID(),b=crypto.randomUUID(),f=fix();await writeAccountCache(a,[f]);
 assert.equal((await readOffline(a)).base.length,1);assert.equal(displayed(await readOffline(b)).length,0);
 await queueChange(a,'save',{...f,solution:'personal edit'});assert.equal((await readOffline(b)).pending.length,0);
});
test('concurrent devices preserve conflicts, with explicit keep-as-copy and use-account decisions',async()=>{
 const owner=crypto.randomUUID(),s=server(),f=fix();await queueChange(owner,'save',f);let state=await syncOffline(owner,()=>true,s.transport);
 const initial=state.base[0];s.rows.set(f.id,{...initial,solution:'Other device',revision:2,mutationToken:crypto.randomUUID()});
 await queueChange(owner,'save',{...initial,solution:'Offline personal change'});
 await assert.rejects(syncOffline(owner,()=>true,s.transport),SyncConflict);state=await readOffline(owner);assert.equal(state.pending[0].conflict,true);assert.equal(displayed(state)[0].solution,'Offline personal change');
 await resolvePending(owner,state.pending[0].token,true);state=await syncOffline(owner,()=>true,s.transport);
 assert.equal(state.base.length,2);assert.ok(state.base.some(f=>f.solution==='Other device'));assert.ok(state.base.some(f=>f.solution==='Offline personal change'));
 const original=state.base.find(x=>x.id===f.id)!;await queueChange(owner,'save',{...original,revision:1,solution:'discard me',mutationToken:undefined});await assert.rejects(syncOffline(owner,()=>true,s.transport),SyncConflict);
 await resolvePending(owner,(await readOffline(owner)).pending[0].token,false);state=await syncOffline(owner,()=>true,s.transport);assert.ok(!state.base.some(f=>f.solution==='discard me'));
});
test('an edit arriving during an upload is rebased without losing its contents',async()=>{
 const owner=crypto.randomUUID(),s=server(),f=fix();await queueChange(owner,'save',f);
 let first=true;const transport={...s.transport,save:async(o:string,x:Fix,t?:string)=>{const saved=await s.transport.save(o,x,t);if(first){first=false;await queueChange(owner,'save',{...x,solution:'Edited during upload'})}return saved}};
 const state=await syncOffline(owner,()=>true,transport);assert.equal(state.pending.length,0);assert.equal(state.base[0].solution,'Edited during upload');assert.equal(state.base[0].revision,2);
});
test('real cloud adapter retries an acknowledged mutation without uploading or writing it again',async()=>{
 const original=globalThis.fetch;let writes=0;const token=crypto.randomUUID();
 globalThis.fetch=async(_input,init)=>{if(init?.method&&init.method!=='GET')writes++;return Response.json({revision:3,updated:10,photo_path:'owner/photo',mutation_id:token})};
 try{const saved=await cloudSave('owner',fix(),token);assert.equal(saved.revision,3);assert.equal(writes,0)}finally{globalThis.fetch=original}
});
test('delete during first upload rebases the queued deletion, leaving no resurrected fix',async()=>{
 const owner=crypto.randomUUID(),s=server(),f=fix();await queueChange(owner,'save',f);
 let first=true;const transport={...s.transport,save:async(o:string,x:Fix,t?:string)=>{const saved=await s.transport.save(o,x,t);if(first){first=false;await queueChange(owner,'delete',x)}return saved}};
 const state=await syncOffline(owner,()=>true,transport);assert.equal(state.pending.length,0);assert.equal(state.base.length,0);assert.equal(s.rows.size,0);
});
test('a stale detail view cannot borrow a newer remote revision and overwrite it',async()=>{
 const owner=crypto.randomUUID(),s=server(),f=fix();await queueChange(owner,'save',f);let state=await syncOffline(owner,()=>true,s.transport);const opened=state.base[0];
 s.rows.set(f.id,{...opened,solution:'remote update',revision:2,mutationToken:crypto.randomUUID()});await syncOffline(owner,()=>true,s.transport);
 state=await queueChange(owner,'save',{...opened,solution:'stale form edit'});assert.equal(state.pending[0].fix.revision,1);await assert.rejects(syncOffline(owner,()=>true,s.transport),SyncConflict);assert.equal(s.rows.get(f.id)!.solution,'remote update');
});
