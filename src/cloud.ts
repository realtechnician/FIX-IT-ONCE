import {createClient} from '@supabase/supabase-js';
import type {Fix} from './db';
// Publishable browser key; database and private Storage enforce account ownership.
export const cloud=createClient('https://fsvbkpiotonvqyichjiw.supabase.co','sb_publishable_Iua6MMoSmRCRW4vGVP-fWQ_C3rP6P8I',{global:{fetch:(input,init)=>fetch(input,{...init,signal:init?.signal?AbortSignal.any([init.signal,AbortSignal.timeout(15000)]):AbortSignal.timeout(15000)})}});
const bucket='fix-it-once-photos';
export class SyncConflict extends Error {}
const conflict='This fix changed on another device. Close this window, refresh your library, and edit the latest version.';
export async function cloudLoad(owner:string,cached:Fix[]=[]):Promise<Fix[]>{
 const rows=[];
 for(let offset=0;;offset+=500){const {data,error}=await cloud.from('fix_it_once_fixes').select('*').eq('owner_id',owner).order('id').range(offset,offset+499);if(error)throw error;rows.push(...data);if(data.length<500)break}
 return Promise.all(rows.map(async r=>{let photo:Blob|undefined;if(r.photo_path&&cached.find(f=>f.id===r.id)?.photoPath===r.photo_path)photo=cached.find(f=>f.id===r.id)?.photo; if(r.photo_path&&!photo){const {data,error}=await cloud.storage.from(bucket).download(r.photo_path);if(error)throw error;photo=data}return {id:r.id,problem:r.problem,solution:r.solution,phrases:r.phrases,folder:r.folder,updated:r.updated,revision:r.revision,photoPath:r.photo_path,mutationToken:r.mutation_id,photo}}));
}
export async function cloudSave(owner:string,fix:Fix,token:string=crypto.randomUUID()):Promise<Fix>{
 const existing=await cloud.from('fix_it_once_fixes').select('revision,photo_path,updated,mutation_id').eq('owner_id',owner).eq('id',fix.id).maybeSingle();
 if(existing.error)throw existing.error;
 if(existing.data?.mutation_id===token)return {...fix,mutationToken:token,revision:existing.data.revision,photoPath:existing.data.photo_path??undefined,updated:existing.data.updated};
 let path=fix.photoPath??null;let uploaded:string|null=null;
 // Immutable photo versions keep edits on other devices from replacing each other's photos.
 if(fix.photo){uploaded=`${owner}/${token}`;const {error}=await cloud.storage.from(bucket).upload(uploaded,fix.photo,{contentType:fix.photo.type||'image/jpeg',upsert:true,cacheControl:'0'});if(error)throw error;path=uploaded}else path=null;
 const row={mutation_id:token,owner_id:owner,id:fix.id,problem:fix.problem,solution:fix.solution,phrases:fix.phrases,folder:fix.folder,updated:Date.now(),photo_path:path,revision:(fix.revision||0)+1};
 const result=fix.revision?await cloud.from('fix_it_once_fixes').update(row).eq('owner_id',owner).eq('id',fix.id).eq('revision',fix.revision??0).select('revision').maybeSingle():await cloud.from('fix_it_once_fixes').insert(row).select('revision').single();
 if(result.error||!result.data){
  const isConflict=result.error?.code==='23505'||!result.error;
  // A lost response may follow a committed write. Keep the immutable photo for retry.
  if(isConflict){const check=await cloud.from('fix_it_once_fixes').select('revision,photo_path,updated,mutation_id').eq('owner_id',owner).eq('id',fix.id).maybeSingle();if(check.data?.mutation_id===token)return {...fix,mutationToken:token,revision:check.data.revision,photoPath:check.data.photo_path??undefined,updated:check.data.updated};if(check.error)throw check.error;}
  if(isConflict&&uploaded)await cloud.storage.from(bucket).remove([uploaded]);
  if(isConflict)throw new SyncConflict(conflict);
  throw new Error(result.error?.message||'Could not sync.');
 }
 if(fix.photoPath&&fix.photoPath!==path)await cloud.storage.from(bucket).remove([fix.photoPath]);
 return {...fix,mutationToken:token,example:false,updated:row.updated,revision:row.revision,photoPath:path??undefined};
}
export async function cloudDelete(owner:string,fix:Fix){const {data,error}=await cloud.from('fix_it_once_fixes').delete().eq('owner_id',owner).eq('id',fix.id).eq('revision',fix.revision??0).select('id');if(error)throw error;if(!data.length){const check=await cloud.from('fix_it_once_fixes').select('id').eq('owner_id',owner).eq('id',fix.id).maybeSingle();if(check.error)throw check.error;if(check.data)throw new SyncConflict(conflict);}if(fix.photoPath)await cloud.storage.from(bucket).remove([fix.photoPath])}
