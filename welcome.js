import {connectFirebase} from '/firebase-client.js';
import {errorMessage,registerMember,signInGoogle} from '/auth-actions.js';
const $=id=>document.getElementById(id);
const root=$('welcome'),guest=$('welcome-guest'),member=$('welcome-member'),fields=$('welcome-fields'),form=$('welcome-form');
let auth,api,busy=false;
function notice(message='',error=false){
  const status=$('welcome-status');status.textContent=message;status.hidden=!message;status.dataset.error=String(error);
}
function showSession(user){
  const signedIn=!!user&&!user.isAnonymous;
  root.dataset.member=String(signedIn);guest.hidden=signedIn;member.hidden=!signedIn;
  if(signedIn)form.reset();
  if(!busy)fields.disabled=false;
}
function dashboard(message){
  try{sessionStorage.setItem('smarttools.welcome.notice',message)}catch{}
  location.assign('/account');
}
async function action(fn){
  if(!auth||!api||busy)return;
  busy=true;fields.disabled=true;notice('Please wait…');
  try{await fn()}catch(error){notice(errorMessage(error),true);busy=false;fields.disabled=false}
}
form.addEventListener('submit',event=>{
  event.preventDefault();
  const name=$('welcome-name').value.trim(),email=$('welcome-email').value.trim(),password=$('welcome-password').value;
  if(!name){notice('Enter a display name.',true);return}
  if(password!==$('welcome-confirm').value){notice('Passwords do not match.',true);return}
  action(async()=>{const detail=await registerMember(auth,api,{email,password,name});dashboard(detail)})
});
$('welcome-google').addEventListener('click',()=>action(async()=>{await signInGoogle(auth,api);dashboard('Signed in successfully.')}));
try{
  ({auth,api}=await connectFirebase());
  api.onAuthStateChanged(auth,user=>{showSession(user);if(!busy)notice()},()=>{
    fields.disabled=true;notice('Unable to verify your session. Refresh or use the account page.',true)
  });
}catch{
  fields.disabled=true;notice('Unable to connect to authentication. Refresh or use the sign-in page. Public tool information is still available.',true)
}
