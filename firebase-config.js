// IMPORTANT: Copy your existing Firebase project's config values into this file.
// Keep the same Firebase project and Realtime Database that your current site uses.
const firebaseConfig = {
  apiKey: "PASTE_YOUR_EXISTING_API_KEY",
  authDomain: "PASTE_YOUR_PROJECT.firebaseapp.com",
  databaseURL: "https://PASTE_YOUR_PROJECT-default-rtdb.firebaseio.com",
  projectId: "PASTE_YOUR_PROJECT",
  storageBucket: "PASTE_YOUR_PROJECT.appspot.com",
  messagingSenderId: "PASTE_YOUR_MESSAGING_SENDER_ID",
  appId: "PASTE_YOUR_APP_ID"
};

// This UID is used for owner-only interface features.
// Database rules also enforce owner permissions; frontend checks alone are not security.
const OWNER_UID = "0BhZZ7gcwwfZbkXyZTjhqMeMRIl2";
