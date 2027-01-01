import {connectFirebase} from '/firebase-client.js';
const $=id=>document.getElementById(id);
const logout=$('workspace-logout');
try{
 const {auth,api}=await connectFirebase();
 api.onAuthStateChanged(auth,user=>{
  const signedIn=!!user&&!user.isAnonymous;
  $('workspace-heading').textContent=signedIn&&user.displayName?'Welcome, '+user.displayName+'.':'Welcome to SmartTools Hub.';
  logout.hidden=!signedIn;
  if(signedIn){try{const message=sessionStorage.getItem('smarttools.welcome.notice');if(message){$('workspace-notice').textContent=message;$('workspace-notice').hidden=false;sessionStorage.removeItem('smarttools.welcome.notice')}}catch{}}
 },()=>{logout.hidden=true});
 logout.onclick=async()=>{logout.disabled=true;try{await api.signOut(auth);$('workspace-heading').textContent='Welcome to SmartTools Hub.';logout.hidden=true}catch{$('workspace-notice').textContent='Could not sign out. Try again.';$('workspace-notice').hidden=false}finally{logout.disabled=false}};
}catch{logout.hidden=true}
