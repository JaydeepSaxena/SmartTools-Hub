// Optional browser-local history; tool functionality never depends on Firebase.
import {rememberVisit} from '/tool-preferences.js';
rememberVisit(location.pathname.split('/').filter(Boolean).pop()?.replace(/\.html$/,''));
