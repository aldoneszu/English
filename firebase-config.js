// =========================================================
// FIREBASE CONFIG
// =========================================================

import { initializeApp } from "https://www.gstatic.com/firebasejs/10.12.0/firebase-app.js";
import {
  getAuth,
  setPersistence,
  browserLocalPersistence
} from "https://www.gstatic.com/firebasejs/10.12.0/firebase-auth.js";
import { getDatabase } from "https://www.gstatic.com/firebasejs/10.12.0/firebase-database.js";
import { getFirestore } from "https://www.gstatic.com/firebasejs/10.12.0/firebase-firestore.js";
import { getStorage } from "https://www.gstatic.com/firebasejs/10.12.0/firebase-storage.js";

const firebaseConfig = {
  apiKey: "AIzaSyDtyoR3uh3Cb9jPy2nAvw2_4Ine6KVeewa",
  authDomain: "adminscriptstarko.firebaseapp.com",
  databaseURL: "https://adminscriptstarko-default-rtdb.firebaseio.com",
  projectId: "adminscriptstarko",
  storageBucket: "adminscriptstarko.appspot.com",
  messagingSenderId: "310036534754",
  appId: "1:310036534754:android:ba27e270c322f0164e15bb"
};

export const app = initializeApp(firebaseConfig);
export const auth = getAuth(app);
export const rtdb = getDatabase(app);
export const db = getFirestore(app);
export const storage = getStorage(app);

setPersistence(auth, browserLocalPersistence).catch((err) => {
  console.error("Auth persistence error:", err);
});