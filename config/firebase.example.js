// Configuración de Firebase - EJEMPLO
// Copia este archivo a firebase.js y completa con tus credenciales
// O usa variables de entorno

export const firebaseConfig = {
  apiKey: process.env.EXPO_PUBLIC_FIREBASE_API_KEY || "tu_api_key_aqui",
  authDomain: process.env.EXPO_PUBLIC_FIREBASE_AUTH_DOMAIN || "tu_app.firebaseapp.com",
  projectId: process.env.EXPO_PUBLIC_FIREBASE_PROJECT_ID || "tu_project_id",
  storageBucket: process.env.EXPO_PUBLIC_FIREBASE_STORAGE_BUCKET || "tu_app.appspot.com",
  messagingSenderId: process.env.EXPO_PUBLIC_FIREBASE_MESSAGING_SENDER_ID || "tu_sender_id",
  appId: process.env.EXPO_PUBLIC_FIREBASE_APP_ID || "tu_app_id",
  measurementId: process.env.EXPO_PUBLIC_FIREBASE_MEASUREMENT_ID || "tu_measurement_id"
};
