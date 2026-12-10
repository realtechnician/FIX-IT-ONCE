import {useEffect,useState} from 'react';
type InstallEvent=Event&{prompt:()=>Promise<void>;userChoice:Promise<{outcome:string}>};
let installPrompt:InstallEvent|null=null;
window.addEventListener('beforeinstallprompt',e=>{e.preventDefault();installPrompt=e as InstallEvent;window.dispatchEvent(new Event('installavailable'))});
export default function Pwa(){
 const [available,setAvailable]=useState(!!installPrompt),[help,setHelp]=useState(false),[ready,setReady]=useState(false),[failure,setFailure]=useState(false),[update,setUpdate]=useState<ServiceWorker|null>(null),[installed,setInstalled]=useState(matchMedia('(display-mode: standalone)').matches||!!(navigator as Navigator&{standalone?:boolean}).standalone);
 useEffect(()=>{
  const show=()=>setAvailable(true),done=()=>setInstalled(true);window.addEventListener('installavailable',show);window.addEventListener('appinstalled',done);
  let live=true;
  if('serviceWorker' in navigator&&import.meta.env.PROD){
   navigator.serviceWorker.register('/FIX-IT-ONCE/sw.js',{scope:'/FIX-IT-ONCE/'}).then(reg=>{
    const check=()=>{if(live)setUpdate(reg.waiting??null)};check();
    reg.addEventListener('updatefound',()=>reg.installing?.addEventListener('statechange',check));
    void reg.update().catch(()=>{});
    navigator.serviceWorker.ready.then(()=>{if(live)setReady(true)});
   }).catch(()=>{if(live)setFailure(true)});
  }
  return()=>{live=false;window.removeEventListener('installavailable',show);window.removeEventListener('appinstalled',done)};
 },[]);
 return <section className="pwa-bar" aria-label="Install and offline availability"><span role="status">{failure?'Offline setup could not finish. Reopen online to retry.':ready?'Ready to open offline':import.meta.env.PROD?'Preparing offline access…':'Offline access is enabled in the production app.'}</span><div>{!installed&&<button className="text-button" onClick={async()=>{if(available&&installPrompt){await installPrompt.prompt();const choice=await installPrompt.userChoice;installPrompt=null;setAvailable(false);if(choice.outcome==='accepted')setInstalled(true)}else setHelp(!help)}}>Install app</button>}{update&&<button className="text-button" onClick={()=>{navigator.serviceWorker.addEventListener('controllerchange',()=>location.reload(),{once:true});update.postMessage('ACTIVATE_UPDATE')}}>Update app</button>}</div>{help&&<p className="install-help">iPhone: open in Safari, tap Share, then Add to Home Screen. Android: open the browser menu and choose Install app or Add to Home screen. Open once online until “Ready to open offline” appears.</p>}</section>;
}
