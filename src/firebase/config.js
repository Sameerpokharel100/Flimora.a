// Firebase is initialized in src/main.jsx from VITE_FIREBASE_* build-time variables.
export const firebaseServices = () => window.__FLIMORA_SERVICES__ ?? { auth: null, db: null, configured: false };
