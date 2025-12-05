import { initializeApp } from "firebase/app";
import { getAuth } from "firebase/auth";
import { getFirestore, collection } from "firebase/firestore";
import { getStorage } from "firebase/storage";

// Safely access environment variables.
// We cast import.meta to any to avoid TS errors, and default to {} if env is missing.
const meta = import.meta as any;
const env = meta.env || {};

const firebaseConfig = {
  // Use env var if available, otherwise fallback to hardcoded (development/demo) keys
  apiKey: env.VITE_FIREBASE_API_KEY || "AIzaSyA1XnvMd3SvByk61Iij1Qdg9EoxUEWO9LI",
  authDomain: env.VITE_FIREBASE_AUTH_DOMAIN || "salesflowaiid.firebaseapp.com",
  projectId: env.VITE_FIREBASE_PROJECT_ID || "salesflowaiid",
  storageBucket: env.VITE_FIREBASE_STORAGE_BUCKET || "salesflowaiid.firebasestorage.app",
  messagingSenderId: env.VITE_FIREBASE_MESSAGING_SENDER_ID || "164578843366",
  appId: env.VITE_FIREBASE_APP_ID || "1:164578843366:web:6dcbecfcad1f86c0817927",
  measurementId: env.VITE_FIREBASE_MEASUREMENT_ID || "G-9MZ9H2GTXE"
};

const app = initializeApp(firebaseConfig);
export const auth = getAuth(app);
export const db = getFirestore(app);
export const storage = getStorage(app);

// Helper to create collection references based on user
export const getUserCollection = (userId: string, collectionName: string) => {
  return collection(db, `users/${userId}/${collectionName}`);
};