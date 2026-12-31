# Korean TOPIK II Learning PWA

React PWA for TOPIK II grammar, reading, vocabulary quizzes, mock tests, progress tracking, bookmarks, dark/light mode, and offline study.

## Stack

- React + Vite
- React Router
- Context API + `useReducer`
- Tailwind CSS
- `vite-plugin-pwa`
- IndexedDB through `idb`
- Local storage for theme preference

## Scripts

```bash
npm install
npm run dev
npm run build
npm run preview
```

## Architecture

- `src/app`: app shell, providers, routes
- `src/components`: reusable layout, UI, and learning components
- `src/context`: theme and learning state
- `src/data`: bundled offline mock learning data
- `src/features`: page-level feature modules
- `src/hooks`: reusable browser and page hooks
- `src/lib`: constants, SEO helpers, IndexedDB helpers

## Accounts

Logging in is optional. Without an account, progress stays in the browser. With one, it is also saved online and
follows the learner between devices. Accounts and saved progress use Firebase Authentication and Cloud Firestore.

1. Create a project at https://console.firebase.google.com (the free Spark plan is enough).
2. Authentication > Sign-in method: turn on Email/Password and Google. Under Settings > Authorized domains, add every
   address the app is opened from (Google log in needs it).
3. Firestore Database: create a database in production mode, then publish the contents of `firestore.rules` under Rules.
4. Project settings > Your apps: add a web app. Copy `.env.example` to `.env.local` and fill in its four values. Set the
   same values wherever the app is deployed.

To test locally without a project, run the Firebase emulators for Auth (port 9099) and Firestore (port 8085) and set
`VITE_FIREBASE_EMULATOR=true`.

- `src/lib/cloud.js`: the only file that talks to Firebase
- `src/lib/mergeProgress.js`: combines progress from two devices
- `src/hooks/useProgressSync.js`: decides when to save

## PWA Notes

The production build generates a service worker and manifest. Run `npm run build` and `npm run preview` to test installability and offline behavior.
