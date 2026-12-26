// Preferences stay on this browser; no account credentials or tool inputs are stored here.
export const catalog = Object.freeze({
'image-compressor':'Image compressor','image-converter':'Image converter','image-resizer':'Image resizer','word-counter':'Word counter','case-converter':'Case converter','remove-duplicate-lines':'Remove duplicate lines','json-formatter':'JSON formatter','base64-encoder-decoder':'Base64 encoder / decoder','url-encoder-decoder':'URL encoder / decoder','password-generator':'Password generator','percentage-calculator':'Percentage calculator','text-to-pdf':'Text to PDF','merge-pdf':'Merge PDF','compress-pdf':'Compress PDF','qr-code-generator':'QR code generator','split-pdf':'Split PDF','images-to-pdf':'Images to PDF','text-sorter':'Text sorter','sha-256-hash':'SHA-256 hash','csv-to-json':'CSV to JSON','word-to-pdf-aligner':'Word to PDF & aligner'});
const key='smarttools.preferences.v1';
const validList=value=>Array.isArray(value)?[...new Set(value.filter(x=>typeof x==='string'&&Object.hasOwn(catalog,x)))].slice(0,21):[];
export function preferences(){try{const item=JSON.parse(localStorage.getItem(key)||'{}');return {favorites:validList(item.favorites),recent:validList(item.recent).slice(0,10),remember:item.remember===true}}catch{return {favorites:[],recent:[],remember:false}}}
export function savePreferences(value){try{localStorage.setItem(key,JSON.stringify({favorites:validList(value.favorites),recent:validList(value.recent).slice(0,10),remember:value.remember===true}));return true}catch{return false}}

export function rememberVisit(slug){
  if(!Object.hasOwn(catalog,slug))return;
  const state=preferences();if(state.remember){state.recent=[slug,...state.recent.filter(x=>x!==slug)].slice(0,10);savePreferences(state)}
}
