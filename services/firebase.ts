
import { initializeApp } from "firebase/app";
import { initializeFirestore } from "firebase/firestore";

// Your web app's Firebase configuration
const firebaseConfig = {
  apiKey: "AIzaSyBZyIXiuZMZ51UjBL2j-Qr9Unz5StKAUU0",
  authDomain: "invent-bar.firebaseapp.com",
  projectId: "invent-bar",
  storageBucket: "invent-bar.firebasestorage.app",
  messagingSenderId: "722888460672",
  appId: "1:722888460672:web:025c6851456953c59a5965"
};

// Initialize Firebase
export const app = initializeApp(firebaseConfig);

// Utilisation de initializeFirestore avec experimentalForceLongPolling pour éviter les timeouts
// "Could not reach Cloud Firestore backend" dans certains environnements réseaux.
export const db = initializeFirestore(app, {
  experimentalForceLongPolling: true,
});
