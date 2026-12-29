import { doc, getDoc, setDoc, serverTimestamp } from 'firebase/firestore';

const emptyLibrary = { watchlist: [], favorites: [], watched: [], presets: [] };
export async function loadLibrary(db, uid) {
  const snap = await getDoc(doc(db, 'users', uid));
  const data = snap.exists() ? snap.data() : {};
  return { ...emptyLibrary, ...data, watchlist: data.watchlist ?? [], favorites: data.favorites ?? [], watched: data.watched ?? [], presets: data.presets ?? [] };
}
export async function saveLibrary(db, uid, library) {
  await setDoc(doc(db, 'users', uid), { ...library, updatedAt: serverTimestamp() }, { merge: true });
}
