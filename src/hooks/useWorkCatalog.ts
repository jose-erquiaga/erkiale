import { useEffect, useMemo, useState } from 'react';
import { doc, onSnapshot, setDoc } from 'firebase/firestore';
import { db, isFirebaseConfigured, OperationType, handleFirestoreError } from '../lib/firebase';
import { DEFAULT_WORKS, type Work } from '../data/works';

// Lista de trabajos = la de serie (data/works.ts) + los cambios guardados en
// settings/works, un campo por trabajo para que dos personas puedan editar a la vez.
export function useWorkCatalog(user: unknown) {
  const [saved, setSaved] = useState<Record<string, Partial<Work>>>({});
  const [ready, setReady] = useState(false);

  useEffect(() => {
    if (!user || !isFirebaseConfigured || !db) return;
    return onSnapshot(doc(db, 'settings', 'works'), snap => {
      setSaved((snap.data()?.works as Record<string, Partial<Work>>) ?? {});
      setReady(true);
    }, err => handleFirestoreError(err, OperationType.GET, 'settings/works'));
  }, [user]);

  const works = useMemo(() => {
    const defaults = DEFAULT_WORKS.map(w => ({ ...w, ...saved[w.id] }));
    const added = Object.entries(saved)
      .filter(([id]) => !DEFAULT_WORKS.some(w => w.id === id))
      .map(([id, w]) => ({ ...w, id } as Work));
    return [...defaults, ...added].sort((a, b) => a.order - b.order);
  }, [saved]);

  const saveWork = async (work: Work) => {
    const { id, ...rest } = work;
    const data = { ...rest, description: rest.description ?? '', general: rest.general ?? false, hidden: rest.hidden ?? false };
    try {
      await setDoc(doc(db, 'settings', 'works'), { works: { [id]: data } }, { merge: true });
      return true;
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, 'settings/works');
      return false;
    }
  };

  return { works, ready, saveWork };
}
