import {createClient} from '@supabase/supabase-js';
import type {Fix} from './db';
// Publishable browser key; database and private Storage enforce account ownership.
export const cloud=createClient('https://fsvbkpiotonvqyichjiw.supabase.co','sb_publishable_Iua6MMoSmRCRW4vGVP-fWQ_C3rP6P8I');
const bucket='fix-it-once-photos';
const conflict='This fix changed on another device. Close this window, refresh your library, and edit the latest version.';
export async function cloudLoad(owner:string):Promise<Fix[]>{
 const rows=[];
 for(let offset=0;;offset+=500){const {data,error}=await cloud.from('fix_it_once_fixes').select('*').eq('owner_id',owner).order('id').range(offset,offset+499);if(error)throw error;rows.push(...data);if(data.length<500)break}
 return Promise.all(rows.map(async r=>{let photo:Blob|undefined;if(r.photo_path){const {data,error}=await cloud.storage.from(bucket).download(r.photo_path);if(error)throw error;photo=data}return {id:r.id,problem:r.problem,solution:r.solution,phrases:r.phrases,folder:r.folder,updated:r.updated,revision:r.revision,photoPath:r.photo_path,photo}}));
}
export async function cloudSave(owner:string,fix:Fix):Promise<Fix>{
 let path=fix.photoPath??null;let uploaded:string|null=null;
 // Immutable photo versions keep edits on other devices from replacing each other's photos.
 if(fix.photo){uploaded=`${owner}/${crypto.randomUUID()}`;const {error}=await cloud.storage.from(bucket).upload(uploaded,fix.photo,{contentType:fix.photo.type||'image/jpeg'});if(error)throw error;path=uploaded}else path=null;
 const row={owner_id:owner,id:fix.id,problem:fix.problem,solution:fix.solution,phrases:fix.phrases,folder:fix.folder,updated:Date.now(),photo_path:path,revision:(fix.revision||0)+1};
 const result=fix.revision?await cloud.from('fix_it_once_fixes').update(row).eq('owner_id',owner).eq('id',fix.id).eq('revision',fix.revision).select('revision').maybeSingle():await cloud.from('fix_it_once_fixes').insert(row).select('revision').single();
 if(result.error||!result.data){if(uploaded)await cloud.storage.from(bucket).remove([uploaded]);throw new Error(result.error?.code==='23505'||!result.error?conflict:result.error.message)}
 if(fix.photoPath&&fix.photoPath!==path)await cloud.storage.from(bucket).remove([fix.photoPath]);
 return {...fix,example:false,updated:row.updated,revision:row.revision,photoPath:path??undefined};
}
export async function cloudDelete(owner:string,fix:Fix){const {data,error}=await cloud.from('fix_it_once_fixes').delete().eq('owner_id',owner).eq('id',fix.id).eq('revision',fix.revision).select('id');if(error)throw error;if(!data.length)throw new Error(conflict);if(fix.photoPath)await cloud.storage.from(bucket).remove([fix.photoPath])}
