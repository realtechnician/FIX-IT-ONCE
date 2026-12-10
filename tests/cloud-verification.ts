import assert from 'node:assert/strict';
import {createClient} from '@supabase/supabase-js';
import {cloud,cloudSave,cloudLoad,cloudDelete} from '../src/cloud.ts';
const password=process.env.SYNC_TEST_PASSWORD;
if(!password)throw new Error('Set SYNC_TEST_PASSWORD for the temporary test accounts.');
const url='https://fsvbkpiotonvqyichjiw.supabase.co';
const key='sb_publishable_Iua6MMoSmRCRW4vGVP-fWQ_C3rP6P8I';
const deviceB=createClient(url,key,{auth:{persistSession:false}});
const outsider=createClient(url,key,{auth:{persistSession:false}});
const anon=createClient(url,key,{auth:{persistSession:false}});
for(const [client,email] of [[cloud,'fix-sync-a@example.invalid'],[deviceB,'fix-sync-a@example.invalid'],[outsider,'fix-sync-b@example.invalid']] as const){const {error}=await client.auth.signInWithPassword({email,password});assert.equal(error,null,error?.message)}
const owner=(await cloud.auth.getUser()).data.user!.id;
const other=(await outsider.auth.getUser()).data.user!.id;
const bytes=Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jRZkAAAAASUVORK5CYII=','base64');
const fix=await cloudSave(owner,{id:crypto.randomUUID(),problem:'Verification lamp flickers',solution:'Tighten bulb',phrases:'disco desk verification',folder:'Unfiled',updated:Date.now(),photo:new Blob([bytes],{type:'image/png'})});
try{
 const {data,error}=await deviceB.from('fix_it_once_fixes').select('*').eq('id',fix.id).single();assert.equal(error,null);assert.equal(data.phrases,'disco desk verification');
 const image=await deviceB.storage.from('fix-it-once-photos').download(data.photo_path);assert.equal(image.error,null);assert.deepEqual(Buffer.from(await image.data!.arrayBuffer()),bytes);
 console.log('PASS: separate device session sees saved fix, alternate phrase, and identical photo bytes');
 const {data:updated,error:editError}=await deviceB.from('fix_it_once_fixes').update({solution:'Unplug, then tighten bulb',revision:2}).eq('id',fix.id).eq('revision',1).select('*').single();assert.equal(editError,null);assert.equal(updated.revision,2);
 const refreshed=(await cloudLoad(owner)).find(f=>f.id===fix.id)!;assert.equal(refreshed.solution,'Unplug, then tighten bulb');assert.deepEqual(Buffer.from(await refreshed.photo!.arrayBuffer()),bytes);
 console.log('PASS: edited solution and photo survive a fresh account load');
 await assert.rejects(()=>cloudSave(owner,{...fix,solution:'stale overwrite'}),/changed on another device/);
 console.log('PASS: stale edits are rejected instead of silently overwriting another device');
 const hidden=await outsider.from('fix_it_once_fixes').select('*').eq('id',fix.id);assert.equal(hidden.error,null);assert.equal(hidden.data!.length,0);
 const stolen=await outsider.storage.from('fix-it-once-photos').download(fix.photoPath!);assert.ok(stolen.error);
 const overwrite=await outsider.from('fix_it_once_fixes').update({solution:'attack'}).eq('id',fix.id).select();assert.equal(overwrite.data!.length,0);
 const forged=await outsider.from('fix_it_once_fixes').insert({owner_id:owner,id:'forged',problem:'x',solution:'x',updated:1});assert.ok(forged.error);
 const photoForgery=await outsider.from('fix_it_once_fixes').insert({owner_id:other,id:'forged-photo',problem:'x',solution:'x',updated:1,photo_path:fix.photoPath});assert.ok(photoForgery.error);
 const anonRead=await anon.from('fix_it_once_fixes').select('*');assert.ok(anonRead.error||anonRead.data?.length===0);
 console.log('PASS: unrelated and anonymous accounts cannot read or overwrite fixes or photos');
 await cloudDelete(owner,refreshed);
 const deleted=await deviceB.from('fix_it_once_fixes').select('*').eq('id',fix.id);assert.equal(deleted.data!.length,0);
 const removedPhoto=await deviceB.storage.from('fix-it-once-photos').list(owner);assert.equal(removedPhoto.error,null);assert.ok(!removedPhoto.data!.some(x=>x.name===fix.photoPath!.split('/')[1]));
 console.log('PASS: delete is visible on the second device and removes the photo');
}finally{
 await cloud.from('fix_it_once_fixes').delete().eq('id',fix.id);
 if(fix.photoPath)await cloud.storage.from('fix-it-once-photos').remove([fix.photoPath]);
 await Promise.all([cloud.auth.signOut(),deviceB.auth.signOut(),outsider.auth.signOut()]);
}
