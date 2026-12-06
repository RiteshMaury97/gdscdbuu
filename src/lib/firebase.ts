import { initializeApp, getApps, getApp } from "firebase/app";
import { getFirestore } from "firebase/firestore";
import { getAuth } from "firebase/auth";

const publicConfig = {
  apiKey: process.env.NEXT_PUBLIC_FIREBASE_API_KEY,
  authDomain: process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN,
  projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID,
  messagingSenderId: process.env.NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID,
  appId: process.env.NEXT_PUBLIC_FIREBASE_APP_ID,
};

export const isFirebaseConfigured = Object.values(publicConfig).every(
  (value) => typeof value === "string" && value.trim().length > 0,
);

// Keep public pages renderable when deployment variables are missing. Firebase
// calls remain disabled until the real project configuration is supplied.
const config = {
  apiKey: publicConfig.apiKey || "firebase-not-configured",
  authDomain: publicConfig.authDomain || "localhost",
  projectId: publicConfig.projectId || "firebase-not-configured",
  messagingSenderId: publicConfig.messagingSenderId || "0",
  appId: publicConfig.appId || "1:0:web:not-configured",
};

const app = getApps().length ? getApp() : initializeApp(config);
export const db = getFirestore(app);
export const auth = getAuth(app);
