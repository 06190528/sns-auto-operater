// auto-twitter-server/src/firebase.ts
import { initializeApp } from "firebase/app";
import { getFunctions, httpsCallable } from "firebase/functions";
import { getFirestore } from "firebase/firestore";

const firebaseConfig = {
  apiKey: "AIzaSyApV2VqzKIqEfJTXKnf3ExNuuJ5D1v32JQ",
  authDomain: "sns-auto-operater.firebaseapp.com",
  projectId: "sns-auto-operater",
  storageBucket: "sns-auto-operater.firebasestorage.app",
  messagingSenderId: "605006087758",
  appId: "1:605006087758:web:b53fed7ad0d9da6733a51f",
  measurementId: "G-YHZESSD6T0",
};

const app = initializeApp(firebaseConfig);
const functions = getFunctions(app); // 必要なら地域指定
const db = getFirestore(app);

export { app, functions, httpsCallable, db };
