import {connectFirebase} from '/firebase-client.js';
import {catalog,rememberVisit} from '/tool-preferences.js';
const panel=document.getElementById('panel'),gate=document.getElementById('tool-auth-gate'),main=document.getElementById('member-tool-main');
const slug=location.pathname.replace(/^\/use\//,'').replace(/\/$/,'').replace(/\.html$/,'');
if(panel&&gate&&main&&Object.hasOwn(catalog,slug)){
  const next=encodeURIComponent(slug);
  document.getElementById('gate-register').href='/account?mode=register&next='+next;
  document.getElementById('gate-login').href='/account?mode=login&next='+next;
  const message=document.getElementById('gate-message'),title=document.getElementById('gate-title');
  let activeUser=null;
  function lock(error=false){
    panel.removeAttribute('data-member-ready');panel.inert=true;main.hidden=true;main.inert=true;gate.hidden=false;
    title.textContent=error?'Unable to verify your session':'Unlock this free tool';
    message.textContent=error?'Check your connection and refresh to try again.':'Sign in or create a free account to use this tool. Your files stay on your device.';
  }
  window.addEventListener('pageshow',event=>{if(event.persisted){lock();location.reload()}});
  try{
    const {auth,api}=await connectFirebase();
    api.onAuthStateChanged(auth,user=>{
      if(user&&!user.isAnonymous){
        if(activeUser&&activeUser!==user.uid){lock();location.reload();return}
        activeUser=user.uid;panel.dataset.memberReady='true';panel.inert=false;main.hidden=false;main.inert=false;gate.hidden=true;window.dispatchEvent(new Event('smarttools:unlocked'));rememberVisit(slug);
      }else{
        lock();activeUser=null;location.replace('/account?mode=login&next='+next)
      }
    },()=>lock(true));
  }catch{lock(true)}
}
