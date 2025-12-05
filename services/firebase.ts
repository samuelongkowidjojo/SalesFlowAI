import { initializeApp } from "firebase/app";
import { getAuth } from "firebase/auth";
import { getFirestore, collection, addDoc, updateDoc, deleteDoc, doc, onSnapshot, query, where } from "firebase/firestore";
import { getStorage, ref, uploadBytes, getDownloadURL } from "firebase/storage";

const firebaseConfig = {
  apiKey: "AIzaSyA1XnvMd3SvByk61Iij1Qdg9EoxUEWO9LI",
  authDomain: "salesflowaiid.firebaseapp.com",
  projectId: "salesflowaiid",
  storageBucket: "salesflowaiid.firebasestorage.app",
  messagingSenderId: "164578843366",
  appId: "1:164578843366:web:6dcbecfcad1f86c0817927",
  measurementId: "G-9MZ9H2GTXE"
};

const app = initializeApp(firebaseConfig);
export const auth = getAuth(app);
export const db = getFirestore(app);
export const storage = getStorage(app);

// Helper to create collection references based on user
export const getUserCollection = (userId: string, collectionName: string) => {
  return collection(db, `users/${userId}/${collectionName}`);
};