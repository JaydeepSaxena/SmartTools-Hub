import {connectFirebase} from '/firebase-client.js';
import {catalog,rememberVisit} from '/tool-preferences.js';
const panel=document.getElementById('panel'),gate=document.getElementById('tool-auth-gate');
const slug=location.pathname.replace(/^\//,'').replace(/\.html$/,'').replace(/\/$/,'');
if(panel&&gate&&Object.hasOwn(catalog,slug)){
  const next=encodeURIComponent(slug);
  document.getElementById('gate-register').href='/account?mode=register&next='+next;
  document.getElementById('gate-login').href='/account?next='+next;
  const message=document.getElementById('gate-message'),title=document.getElementById('gate-title');
  let activeUser=null;
  function lock(error=false){
    panel.removeAttribute('data-member-ready');panel.inert=true;gate.hidden=false;
    title.textContent=error?'Unable to verify your session':'Unlock this free tool';
    message.textContent=error?'Check your connection and refresh to try again.':'Sign in or create a free account to use this tool. Your files stay on your device.';
  }
  try{
    const {auth,api}=await connectFirebase();
    api.onAuthStateChanged(auth,user=>{
      if(user&&!user.isAnonymous){
        if(activeUser&&activeUser!==user.uid){lock();location.reload();return}
        activeUser=user.uid;panel.dataset.memberReady='true';panel.inert=false;gate.hidden=true;window.dispatchEvent(new Event('smarttools:unlocked'));rememberVisit(slug);
      }else{
        lock();if(activeUser){activeUser=null;location.reload()}
      }
    },()=>lock(true));
  }catch{lock(true)}
}
