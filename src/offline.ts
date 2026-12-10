import {mutateAccount,type Fix} from './db.ts';
import {cloudLoad,cloudSave,cloudDelete,SyncConflict} from './cloud.ts';
export type Pending={token:string;kind:'save'|'delete';fix:Fix;conflict?:boolean};
export type AccountState={base:Fix[];pending:Pending[]};
export const displayed=(state:AccountState):Fix[]=>{
 const entries=new Map(state.base.map(f=>[f.id,f]));
 for(const op of state.pending){if(op.kind==='delete')entries.delete(op.fix.id);else entries.set(op.fix.id,op.fix)}
 return [...entries.values()];
};
export async function readOffline(owner:string){return mutateAccount(owner,s=>s)}
export async function queueChange(owner:string,kind:Pending['kind'],fix:Fix){
 return mutateAccount(owner,s=>{
  const previous=s.pending.find(p=>p.fix.id===fix.id);
  const base=s.base.find(f=>f.id===fix.id);
  const token=crypto.randomUUID();
  const revision=previous?previous.fix.revision:fix.mutationToken&&fix.mutationToken===base?.mutationToken?base.revision:fix.revision;
  const op:Pending={token,kind,fix:{...fix,mutationToken:token,revision,photoPath:previous?.fix.photoPath??base?.photoPath}};
  return {...s,pending:[...s.pending.filter(p=>p.fix.id!==fix.id),op]};
 });
}
// Only one tab performs network synchronization; IndexedDB transactions also protect
// edits made while an upload is in flight, including browsers without Web Locks.
const running=new Map<string,Promise<AccountState>>();
type Transport={load:typeof cloudLoad;save:typeof cloudSave;remove:typeof cloudDelete};
export async function syncOffline(owner:string,active:()=>boolean=()=>true,transport:Transport={load:cloudLoad,save:cloudSave,remove:cloudDelete}):Promise<AccountState>{
 const existing=running.get(owner);if(existing)return existing;
 const run=async()=>{
  let state=await readOffline(owner);
  while(state.pending.length){
   if(!active())return state;
   const op=state.pending[0];if(op.conflict)throw new SyncConflict('A pending change needs your decision.');
   let saved:Fix|undefined;
   try{if(op.kind==='save')saved=await transport.save(owner,op.fix,op.token);else await transport.remove(owner,op.fix)}
   catch(e){if(e instanceof SyncConflict)await mutateAccount(owner,s=>({...s,pending:s.pending.map(p=>p.token===op.token?{...p,conflict:true}:p)}));throw e}
   state=await mutateAccount(owner,s=>{
    const base=s.base.filter(f=>f.id!==op.fix.id);if(saved)base.push(saved);
    const pending=s.pending.filter(p=>p.token!==op.token).map(p=>p.fix.id===op.fix.id?{...p,fix:{...p.fix,revision:saved?.revision,photoPath:saved?.photoPath}}:p);
    return {base,pending};
   });
  }
  if(!active())return state;
  const remote=await transport.load(owner,state.base);
  return mutateAccount(owner,s=>({...s,base:remote}));
 };
 const task=(async()=>{if(typeof navigator!=='undefined'&&navigator.locks)return await navigator.locks.request('fix-it-once-sync:'+owner,run);return await run()})().finally(()=>running.delete(owner));
 running.set(owner,task);return task;
}
export async function resolvePending(owner:string,token:string,keepCopy:boolean){
 return mutateAccount(owner,s=>{
  const op=s.pending.find(p=>p.token===token);if(!op)return s;
  const pending=s.pending.filter(p=>p.token!==token);
  if(keepCopy)pending.push({token:crypto.randomUUID(),kind:'save',fix:{...op.fix,id:crypto.randomUUID(),revision:undefined,photoPath:undefined}});
  return {...s,pending};
 });
}
