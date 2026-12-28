import {connectFirebase} from '/firebase-client.js';
const $=id=>document.getElementById(id);
const workspace=$('workspace'),gate=$('workspace-gate'),status=$('workspace-status');
let activeUser=null;
function lock(message){workspace.hidden=true;workspace.inert=true;gate.hidden=false;status.textContent=message}
window.addEventListener('pageshow',event=>{if(event.persisted){lock('Checking your session…');location.reload()}});
try{
  const {auth,api}=await connectFirebase();
  api.onAuthStateChanged(auth,user=>{
    if(!user||user.isAnonymous){lock('Sign in to continue.');location.replace(activeUser?'/':'/account?mode=login&next=tools');return}
    if(activeUser&&activeUser!==user.uid){lock('Checking your session…');location.reload();return}
    activeUser=user.uid;
    $('workspace-heading').textContent=user.displayName?'Welcome, '+user.displayName+'.':'Welcome to SmartTools Hub.';
    workspace.hidden=false;workspace.inert=false;gate.hidden=true;
    try{const message=sessionStorage.getItem('smarttools.welcome.notice');if(message){$('workspace-notice').textContent=message;$('workspace-notice').hidden=false;sessionStorage.removeItem('smarttools.welcome.notice')}}catch{}
  },()=>lock('Unable to verify your session. Refresh the page or sign in again.'));
  $('workspace-logout').onclick=async()=>{
    $('workspace-logout').disabled=true;
    try{await api.signOut(auth);location.replace('/')}catch{$('workspace-logout').disabled=false;$('workspace-notice').textContent='Could not sign out. Try again.';$('workspace-notice').hidden=false}
  };
}catch{lock('Unable to connect to authentication. Refresh the page to try again.')}
