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
let connection;
export function connectFirebase(){
  connection ??= Promise.all([import(sdkRoot+'firebase-app.js'),import(sdkRoot+'firebase-auth.js')])
    .then(([app,api])=>({api,auth:api.getAuth(app.initializeApp(config))}));
  return connection;
}
