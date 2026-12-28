export const errorMessage=e=>{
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

// Shared signup and Google sign-in functions for the homepage and account page.
// Only Firebase holds credentials; the site never stores form passwords.
export async function registerMember(auth,api,{email,password,name}){
  const result=await api.createUserWithEmailAndPassword(auth,email,password);
  let detail='Account created.';
  try{await api.updateProfile(result.user,{displayName:name})}catch{detail+=' You can set your name from the dashboard.'}
  try{await api.sendEmailVerification(result.user);detail+=' Check your inbox to verify your email.'}catch{detail+=' Verification email could not be sent. You can resend it from your dashboard.'}
  return detail;
}
export async function signInGoogle(auth,api){
  const provider=new api.GoogleAuthProvider();
  provider.setCustomParameters({prompt:'select_account'});
  await api.signInWithPopup(auth,provider);
}
