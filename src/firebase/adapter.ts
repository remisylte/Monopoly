import { initializeApp } from 'firebase/app';
import { getAuth, signInAnonymously } from 'firebase/auth';
import { get, getDatabase, onDisconnect, onValue, ref, remove, runTransaction, set } from 'firebase/database';
import type { Room, RoomAdapter } from '../online/rooms';
import { firebaseConfig } from './config';

export async function createFirebaseAdapter(): Promise<RoomAdapter> {
  const app = initializeApp(firebaseConfig);
  const { user } = await signInAnonymously(getAuth(app));
  const node = (code: string) => ref(getDatabase(app), `rooms/${code}`);
  return {
    uid: () => user.uid,
    async transact(code, fn) {
      let written = false;
      // Con el nodo en caché, la transacción parte de los datos reales y no de null.
      const off = onValue(node(code), () => {});
      await get(node(code));
      const result = await runTransaction(node(code), (current: Room | null) => {
        const next = fn(current);
        written = next !== undefined;
        // El primer intento puede llegar con null sin serlo: devolver null fuerza el reintento.
        return next ?? (current === null ? null : undefined);
      });
      off();
      return result.committed && written;
    },
    presence(code) {
      const db = getDatabase(app);
      const mine = ref(db, `rooms/${code}/online/${user.uid}`);
      const off = onValue(ref(db, '.info/connected'), (snap) => {
        if (snap.val()) onDisconnect(mine).remove().then(() => set(mine, true));
      });
      return () => { off(); onDisconnect(mine).cancel(); remove(mine); };
    },
    subscribe: (code, cb) => onValue(node(code), (snap) => cb(snap.val())),
  };
}
