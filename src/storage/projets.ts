/** Seul point d'accès à IndexedDB : l'éditeur ne le connaît pas. */
import { exporter, importer, type Projet } from '../circuit/modele';

export interface Fiche { id: string; maj: number; projet: Projet }

function operation<T>(mode: IDBTransactionMode, faire: (s: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  return new Promise((ok, ko) => {
    const ouverture = indexedDB.open('hydraulab', 1);
    ouverture.onupgradeneeded = () => ouverture.result.createObjectStore('projets', { keyPath: 'id' });
    ouverture.onerror = () => ko(ouverture.error);
    ouverture.onsuccess = () => {
      const base = ouverture.result;
      const tx = base.transaction('projets', mode);
      const requete = faire(tx.objectStore('projets'));
      tx.oncomplete = () => { base.close(); ok(requete.result); };
      tx.onabort = () => { base.close(); ko(tx.error); };
    };
  });
}

export async function lister(): Promise<Fiche[]> {
  const fiches = await operation<Fiche[]>('readonly', (s) => s.getAll());
  // Une fiche illisible est ignorée mais reste dans la base.
  return fiches.filter((f) => importer(exporter(f.projet)).ok).sort((a, b) => b.maj - a.maj);
}
export const enregistrer = (id: string, projet: Projet) =>
  operation('readwrite', (s) => s.put({ id, projet, maj: Date.now() }));
export const effacer = (id: string) => operation('readwrite', (s) => s.delete(id));
