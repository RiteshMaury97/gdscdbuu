"use client";

import { initializeApp, getApps, getApp } from "firebase/app";
import { getFirestore } from "firebase/firestore";
import { getAuth } from "firebase/auth";
import { clientEnv } from "@/lib/env";

const publicConfig = {
  apiKey: clientEnv.firebaseApiKey,
  authDomain: clientEnv.firebaseAuthDomain,
  projectId: clientEnv.firebaseProjectId,
  messagingSenderId: clientEnv.firebaseMessagingSenderId,
  appId: clientEnv.firebaseAppId,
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
