// ====================================
// Firebase Configuration & Initialization (Compat SDK)
// ====================================
// This file is loaded AFTER the Firebase compat SDK scripts in HTML.
// It initializes Firebase and exposes auth/db as window globals.

const firebaseConfig = {
  apiKey: "AIzaSyDJzvJIHdRU9pM9Zsr01sJuUObXAu4TEGs",
  authDomain: "e-wallet-363ac.firebaseapp.com",
  projectId: "e-wallet-363ac",
  storageBucket: "e-wallet-363ac.firebasestorage.app",
  messagingSenderId: "561758445457",
  appId: "1:561758445457:web:1fd7c17c4f5c9ae2fac430",
  measurementId: "G-RHVJ132L0Z"
};

// Initialize Firebase
firebase.initializeApp(firebaseConfig);

// Expose globally for other scripts
window.auth = firebase.auth();
window.db = firebase.firestore();

// Initialize analytics (optional, won't break if blocked)
try {
  window.analytics = firebase.analytics();
} catch (e) {
  console.warn("Analytics not available:", e.message);
}

console.log("✅ Firebase initialized successfully");
