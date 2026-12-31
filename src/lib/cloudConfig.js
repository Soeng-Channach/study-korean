// The Firebase project that holds accounts. These values come from .env.local
// (see .env.example). They identify the project and are not secrets: access is
// controlled by firestore.rules. Without them the app works as before, with
// progress kept only on the device.

const env = import.meta.env;

export const firebaseConfig = {
  apiKey: env.VITE_FIREBASE_API_KEY,
  authDomain: env.VITE_FIREBASE_AUTH_DOMAIN,
  projectId: env.VITE_FIREBASE_PROJECT_ID,
  appId: env.VITE_FIREBASE_APP_ID
};

export const accountsEnabled = Boolean(firebaseConfig.apiKey && firebaseConfig.projectId);

// Local testing against `firebase emulators:start`.
export const emulatorEnabled = env.VITE_FIREBASE_EMULATOR === 'true';
