import {catalog,preferences,savePreferences} from '/tool-preferences.js';
const $=id=>document.getElementById(id);
// Public Firebase web configuration. No service-account keys or client secrets.
const config={
  apiKey:"AIzaSyCSbPcL8-UYdtEh92j7rO2Ns34sxt29sys",
  authDomain:"smarttools-hub-a5355.firebaseapp.com",
  projectId:"smarttools-hub-a5355",
  storageBucket:"smarttools-hub-a5355.firebasestorage.app",
  messagingSenderId:"227621039140",
  appId:"1:227621039140:web:25e13e9c2fe83ac3713cb1"
};
const sdkRoot='https://www.gstatic.com/firebasejs/13.5.1/';
let auth,api,busy=false;
const notice=(message='',error=false)=>{const box=$('account-notice');box.textContent=message;box.hidden=!message;box.dataset.error=String(error)};
const errorMessage=e=>{
  switch(e?.code){
    case 'auth/invalid-credential':case 'auth/wrong-password':case 'auth/user-not-found':return 'Sign-in failed. Check your email and password, or request a password reset.';
    case 'auth/email-already-in-use':return 'Could not create an account. Try signing in or resetting your password.';
    case 'auth/weak-password':case 'auth/password-does-not-meet-requirements':return 'Choose a stronger password.';
    case 'auth/invalid-email':return 'Enter a valid email address.';
    case 'auth/too-many-requests':return 'Too many requests. Please wait and try again later.';
    case 'auth/popup-blocked':return 'Your browser blocked Google sign-in. Allow pop-ups for this site or use email and password.';
    case 'auth/popup-closed-by-user':case 'auth/cancelled-popup-request':return 'Google sign-in was cancelled. Try again when ready.';
    case 'auth/unauthorized-domain':return 'This website has not been authorized for sign-in. Please report this via Help.';
    case 'auth/operation-not-allowed':return 'This sign-in method is not currently enabled.';
    case 'auth/account-exists-with-different-credential':return 'An account already uses that email. Sign in with the original method.';
    case 'auth/network-request-failed':return 'Connection failed. Check your internet connection and retry.';
    case 'auth/requires-recent-login':return 'For security, sign out and sign back in before trying this action.';
    default:return 'The account action could not be completed. Please try again.';
  }
};
function mode(register){$('login-form').hidden=register;$('register-form').hidden=!register;$('login-tab').setAttribute('aria-pressed',String(!register));$('register-tab').setAttribute('aria-pressed',String(register));$('account-title').textContent=register?'Create your account':'Welcome back';$('account-subtitle').textContent=register?'Register free with your email or Google.':'Sign in to manage your account.';notice()}
function renderUser(user){
  $('guest-account').hidden=!!user;$('member-account').hidden=!user;$('dashboard-tools').hidden=!user;
  if(!user){$('login-form').reset();$('register-form').reset();return}
  $('member-title').textContent=user.displayName?'Hello, '+user.displayName:'Your dashboard';
  $('member-email').textContent=user.email||'';
  $('profile-name').value=user.displayName||'';
  $('member-verification').textContent=user.emailVerified?'✓ Email verified':'Email not verified. Check your inbox.';
  $('verify-actions').hidden=user.emailVerified||!user.email;
  $('login-form').reset();$('register-form').reset();renderPreferences();
}
function setBusy(value){busy=value;document.querySelectorAll('.account-card button').forEach(button=>button.disabled=value)}
async function action(fn){if(!auth||busy)return;setBusy(true);notice();try{await fn()}catch(e){notice(errorMessage(e),true)}finally{setBusy(false)}}
function requireUser(){const user=auth.currentUser;if(!user)throw Error('Not signed in');return user}
function renderPreferences(){
  const state=preferences();$('history-enabled').checked=state.remember;
  for(const [id,items] of [['favorite-list',state.favorites],['history-list',state.recent]]){
    const list=$(id);list.replaceChildren();
    if(!items.length){const li=document.createElement('li');li.textContent=id==='favorite-list'?'No favourites yet.':'No recent visits.';list.append(li)}
    for(const slug of items){const item=document.createElement('li');const link=document.createElement('a');link.href='/'+slug;link.textContent=catalog[slug];item.append(link);
      if(id==='favorite-list'){const remove=document.createElement('button');remove.type='button';remove.textContent='Remove';remove.setAttribute('aria-label','Remove '+catalog[slug]);remove.onclick=()=>{const next=preferences();next.favorites=next.favorites.filter(x=>x!==slug);persist(next)};item.append(remove)}list.append(item)}
  }
}
window.addEventListener('storage',()=>{if(auth?.currentUser)renderPreferences()});
window.addEventListener('pageshow',()=>{if(auth?.currentUser)renderPreferences()});
function persist(state){if(!savePreferences(state)){notice('This browser is blocking local storage. Preferences could not be saved.',true);return}renderPreferences()}
for(const [slug,title] of Object.entries(catalog)){const option=document.createElement('option');option.value=slug;option.textContent=title;$('favorite-select').append(option)}
$('favorite-form').addEventListener('submit',e=>{e.preventDefault();if(!auth?.currentUser)return;const state=preferences(),slug=$('favorite-select').value;if(Object.hasOwn(catalog,slug)&&!state.favorites.includes(slug)){state.favorites.push(slug);persist(state)}});
$('history-enabled').addEventListener('change',()=>{if(!auth?.currentUser)return;const state=preferences();state.remember=$('history-enabled').checked;persist(state)});
$('clear-history').addEventListener('click',()=>{if(!auth?.currentUser)return;const state=preferences();state.recent=[];persist(state)});
$('login-tab').onclick=()=>mode(false);$('register-tab').onclick=()=>mode(true);
$('login-form').addEventListener('submit',e=>{e.preventDefault();const email=$('login-email').value.trim(),password=$('login-password').value;action(async()=>{await api.signInWithEmailAndPassword(auth,email,password);notice('Signed in successfully.')})});
$('register-form').addEventListener('submit',e=>{e.preventDefault();const name=$('register-name').value.trim(),email=$('register-email').value.trim(),password=$('register-password').value;
  if(!name){notice('Enter a display name.',true);return}if(password!==$('register-confirm').value){notice('Passwords do not match.',true);return}
  action(async()=>{const result=await api.createUserWithEmailAndPassword(auth,email,password);let detail='Account created.';
  try{await api.updateProfile(result.user,{displayName:name})}catch{detail+=' You can set your name from the dashboard.'}
  try{await api.sendEmailVerification(result.user);detail+=' Check your inbox to verify your email.'}catch{detail+=' Verification email could not be sent. You can resend it from your dashboard.'}
  renderUser(auth.currentUser);notice(detail)})});
$('google-signin').onclick=()=>action(async()=>{const provider=new api.GoogleAuthProvider();provider.setCustomParameters({prompt:'select_account'});await api.signInWithPopup(auth,provider);notice('Signed in successfully.')});
$('reset-password').onclick=()=>{const field=$('login-email');if(!field.value||!field.checkValidity()){notice('Enter your email address first, then choose Forgot password.',true);field.focus();return}const email=field.value.trim();action(async()=>{try{await api.sendPasswordResetEmail(auth,email)}catch(e){if(e?.code!=='auth/user-not-found')throw e}notice('If an account exists for that email, a password reset message will be sent. Check your inbox.')})};
$('resend-verification').onclick=()=>action(async()=>{const user=requireUser();if(!user.emailVerified)await api.sendEmailVerification(user);notice('Verification email sent. Check your inbox.')});
$('refresh-verification').onclick=()=>action(async()=>{const user=requireUser();await api.reload(user);await user.getIdToken(true);renderUser(user);notice(user.emailVerified?'Your email is verified.':'Not verified yet. Open the link in your inbox, then refresh.')});
$('profile-form').addEventListener('submit',e=>{e.preventDefault();const name=$('profile-name').value.trim();if(!name){notice('Enter a display name.',true);return}action(async()=>{const user=requireUser();await api.updateProfile(user,{displayName:name});renderUser(user);notice('Name updated.')})});
$('logout').onclick=()=>action(async()=>{await api.signOut(auth);notice('You are signed out.')});
$('delete-account').onclick=()=>{if(!auth?.currentUser||!confirm('Permanently delete your SmartTools Hub account? This cannot be undone.'))return;action(async()=>{await api.deleteUser(requireUser());notice('Your account was deleted.')})};
mode(new URLSearchParams(location.search).get('mode')==='register');
try{
  const [appModule,authModule]=await Promise.all([import(sdkRoot+'firebase-app.js'),import(sdkRoot+'firebase-auth.js')]);
  api=authModule;auth=api.getAuth(appModule.initializeApp(config));
  api.onAuthStateChanged(auth,user=>{$('loading-account').hidden=true;renderUser(user)},()=>{$('loading-account').hidden=true;notice('Could not check your sign-in status. Try refreshing.',true)});
}catch{$('loading-account').hidden=true;notice('Could not load Firebase Authentication. Refresh or use the public tools without signing in.',true)}
