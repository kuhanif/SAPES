// firebaseConfig.js
import { initializeApp, getApps, getApp } from 'firebase/app';
import { getFirestore } from 'firebase/firestore';
import {
  initializeAuth,
  getAuth,
  getReactNativePersistence,
} from 'firebase/auth';
import AsyncStorage from '@react-native-async-storage/async-storage';

const firebaseConfig = {
  apiKey: 'AIzaSyCN-UlP7gyxwF7EDnIGbrck6Fkp7YkuANs',
  authDomain: 'my-sapes-app.firebaseapp.com',
  projectId: 'my-sapes-app',
  storageBucket: 'my-sapes-app.appspot.com',
  messagingSenderId: '859476843405',
  appId: '1:859476843405:web:2718a69a8c986fc5f47bc4',
};

// ✅ reuse existing app instance to avoid duplicate-app errors
const app = getApps().length ? getApp() : initializeApp(firebaseConfig);

// ✅ initialize Auth with RN persistence (try/catch in case already initialized)
let auth;
try {
  auth = initializeAuth(app, {
    persistence: getReactNativePersistence(AsyncStorage),
  });
} catch {
  auth = getAuth(app);
}

// ✅ Firestore instance
const db = getFirestore(app);

export { app, auth, db };
