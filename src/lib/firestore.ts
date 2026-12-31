import { getApps, initializeApp, cert, type App } from "firebase-admin/app";
import { getFirestore, type Firestore } from "firebase-admin/firestore";

let cachedApp: App | null = null;
let cachedDb: Firestore | null = null;

function init(): Firestore {
  if (cachedApp && cachedDb) return cachedDb;

  const projectId = process.env.FIREBASE_PROJECT_ID;
  const clientEmail = process.env.FIREBASE_CLIENT_EMAIL;
  const privateKey = process.env.FIREBASE_PRIVATE_KEY;

  if (!projectId || !clientEmail || !privateKey) {
    throw new Error(
      "FIREBASE_PROJECT_ID, FIREBASE_CLIENT_EMAIL, FIREBASE_PRIVATE_KEY wajib di-set (Vercel env vars)"
    );
  }

  const safePrivateKey = privateKey.replace(/\\n/g, "\n");

  const apps = getApps();
  if (!apps.length) {
    cachedApp = initializeApp({
      credential: cert({ projectId, clientEmail, privateKey: safePrivateKey }),
    });
  } else {
    cachedApp = apps[0];
  }

  cachedDb = getFirestore(cachedApp);
  return cachedDb;
}

export function getDb(): Firestore {
  return init();
}
