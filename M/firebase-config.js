// ============================================================
// حط هون بيانات مشروعك من Firebase Console
// Project Settings > General > Your apps > SDK setup and configuration
// ============================================================
const firebaseConfig = {
  apiKey: "AIzaSyCiEla8zJjmJGmNc7qTHZrFaT9X6rCsF4I",
  authDomain: "calculation-app-ff045.firebaseapp.com",
  projectId: "calculation-app-ff045",
  storageBucket: "calculation-app-ff045.firebasestorage.app",
  messagingSenderId: "615443581110",
  appId: "1:615443581110:web:9b3bbe1ed005ae12f83e17",
  measurementId: "G-KC3E6F5Q5F"
};

firebase.initializeApp(firebaseConfig);
const auth = firebase.auth();
const db = firebase.firestore();
