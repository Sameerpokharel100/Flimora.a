import React from 'react';
import { createRoot } from 'react-dom/client';
import { initializeApp } from 'firebase/app';
import { getAuth } from 'firebase/auth';
import { getFirestore } from 'firebase/firestore';
import { FirebaseAuthentication } from '@capacitor-firebase/authentication';
import App from './App.jsx';
import './styles.css';

const env = import.meta.env;
const firebaseConfig = {
  apiKey: env.VITE_FIREBASE_API_KEY || "AIzaSyD2ZoiE9y7h0dnuubnOzYcA4rNGH9htiVM",
  authDomain: env.VITE_FIREBASE_AUTH_DOMAIN || "prayan-pharmacy-daily-cash.firebaseapp.com",
  projectId: env.VITE_FIREBASE_PROJECT_ID || "prayan-pharmacy-daily-cash",
  storageBucket: env.VITE_FIREBASE_STORAGE_BUCKET || "prayan-pharmacy-daily-cash.firebasestorage.app",
  messagingSenderId: env.VITE_FIREBASE_MESSAGING_SENDER_ID || "980002112583",
  appId: env.VITE_FIREBASE_APP_ID || "1:980002112583:web:940dd8d78ca778693e9d62"
};
const configured = Object.values(firebaseConfig).every(Boolean);
let auth = null, db = null;
if (configured) {
  const app = initializeApp(firebaseConfig);
  auth = getAuth(app);
  db = getFirestore(app);
}
window.__FLIMORA_SERVICES__ = { auth, db, configured, FirebaseAuthentication };
createRoot(document.getElementById('root')).render(<React.StrictMode><App /></React.StrictMode>);
