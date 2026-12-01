import { create } from 'zustand';
import type { LibraryEntry } from '../types';

let dbPromise: Promise<IDBDatabase> | undefined;
function database() {
  return dbPromise ??= new Promise<IDBDatabase>((resolve, reject) => {
    const request = indexedDB.open('mexdl-library', 1);
    request.onupgradeneeded = () => {
      request.result.createObjectStore('entries', { keyPath: 'id' });
      request.result.createObjectStore('meta');
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
    request.onblocked = () => reject(new Error('Library upgrade is blocked by another tab.'));
  });
}
function transactionDone(tx: IDBTransaction) {
  return new Promise<void>((resolve,reject) => { tx.oncomplete = () => resolve(); tx.onerror = tx.onabort = () => reject(tx.error || new Error('Library storage failed')); });
}
async function persist(entry: LibraryEntry) {
  try {
    const db = await database(), tx = db.transaction('entries', 'readwrite');
    tx.objectStore('entries').put({ ...entry, saved: true });
    await transactionDone(tx);
    useLibraryStore.setState(s => ({ entries: s.entries.map(e => e === entry ? { ...e, saved: true } : e) }));
  } catch { useLibraryStore.setState({ storageError: 'Not saved to Library. Keep this page open and copy your results.' }); }
}
interface LibraryState {
  entries: LibraryEntry[];
  storageError: string | null;
  ready: boolean;
  addEntry: (entry: LibraryEntry) => void;
  updateEntry: (id: string, patch: Partial<LibraryEntry>) => void;
  removeEntry: (id: string) => void;
  clearAll: () => void;
}
// Serialize writes so old progress cannot overwrite a later result or resurrect a removed entry.
let writes: Promise<unknown> = Promise.resolve();
function enqueue(action: () => Promise<unknown>) { writes = writes.then(action).catch(() => useLibraryStore.setState({ storageError: 'Library changes could not be saved.' })); }
export const useLibraryStore = create<LibraryState>((set, get) => ({
  entries: [], ready: false, storageError: null,
  addEntry: entry => { set(s => ({ entries: [entry, ...s.entries.filter(e => e.id !== entry.id)] })); enqueue(() => persist(entry)); },
  updateEntry: (id, patch) => {
    const current = get().entries.find(e => e.id === id);
    if (!current) return;
    const entry = { ...current, ...patch, saved: false };
    set(s => ({ entries: s.entries.map(e => e.id === id ? entry : e) }));
    enqueue(() => persist(entry));
  },
  removeEntry: id => {
    set(s => ({ entries: s.entries.filter(e => e.id !== id) }));
    enqueue(async () => { const db = await database(), tx = db.transaction('entries','readwrite'); tx.objectStore('entries').delete(id); await transactionDone(tx); });
  },
  clearAll: () => {
    if (!window.confirm('Remove all saved video details and transcripts from this browser?')) return;
    set({ entries: [] });
    enqueue(async () => { const db = await database(), tx = db.transaction('entries','readwrite'); tx.objectStore('entries').clear(); await transactionDone(tx); });
  },
}));
let initialization: Promise<void> | undefined;
export function initializeLibrary() {
  return initialization ??= (async () => {
    try {
      const db = await database();
      const tx = db.transaction(['entries','meta'],'readwrite');
      const done = transactionDone(tx), store = tx.objectStore('entries'), meta = tx.objectStore('meta');
      const migrated = meta.get('migrated');
      migrated.onsuccess = () => {
        if (!migrated.result) {
          let old: LibraryEntry[] = [];
          try { const parsed = JSON.parse(localStorage.getItem('mexdl-library') || '[]'); if (Array.isArray(parsed)) old = parsed; } catch { /* Keep the original recovery copy. */ }
          for (const entry of old) if (entry && typeof entry.id === 'string') { const existing = store.get(entry.id); existing.onsuccess = () => { if (!existing.result) store.put({ ...entry, saved: true }); }; }
          meta.put(true,'migrated');
        }
      };
      await done;
      const read = db.transaction('entries'), request = read.objectStore('entries').getAll();
      const entries = await new Promise<LibraryEntry[]>((resolve,reject) => { request.onsuccess = () => resolve(request.result); request.onerror = () => reject(request.error); });
      useLibraryStore.setState({ entries: entries.sort((a,b) => b.downloadedAt - a.downloadedAt), ready: true });
      for (const entry of entries) if (entry.includeDetails && entry.jobId && !['complete','error','interrupted'].includes(entry.details?.stage || '')) void monitorDetails(entry.id, entry.jobId);
    } catch {
      let entries: LibraryEntry[] = [];
      try { const parsed = JSON.parse(localStorage.getItem('mexdl-library') || '[]'); if (Array.isArray(parsed)) entries = parsed; } catch { /* unavailable */ }
      useLibraryStore.setState({ entries, ready: true, storageError: 'Library storage is unavailable. Results will remain copyable on this page.' });
    }
  })();
}
import { PROXY_BASE } from '../constants';
import type { VideoDetails } from '../types/details';
const monitoring = new Set<string>();
export async function monitorDetails(id: string, jobId: string) {
  if (monitoring.has(id)) return;
  monitoring.add(id);
  let failures = 0;
  try {
    while (useLibraryStore.getState().entries.some(e => e.id === id)) {
      try {
        const response = await fetch(`${PROXY_BASE}/api/x/jobs/${encodeURIComponent(jobId)}/details`, { signal: AbortSignal.timeout(15000) });
        if (response.status === 404 || response.status === 410) throw new Error('expired');
        if (!response.ok) throw new Error('network');
        const details = await response.json() as VideoDetails;
        const entry = useLibraryStore.getState().entries.find(e => e.id === id);
        if (!entry) break;
        if (entry.details?.revision !== details.revision) useLibraryStore.getState().updateEntry(id, { details });
        failures = 0;
        if (['complete','error','not-requested'].includes(details.stage)) break;
      } catch (error) {
        failures++;
        if ((error instanceof Error && error.message === 'expired') || failures >= 4) {
          const entry = useLibraryStore.getState().entries.find(e => e.id === id);
          useLibraryStore.getState().updateEntry(id, { details: { ...entry?.details, stage: 'interrupted', metadata: entry?.details?.metadata || null, transcript: entry?.details?.transcript || null, error: 'Processing interrupted or job expired. Download again if the server no longer has the media.' } });
          break;
        }
      }
      await new Promise(resolve => setTimeout(resolve, 1500));
    }
  } finally { monitoring.delete(id); }
}
export async function retryDetails(id: string) {
  const entry = useLibraryStore.getState().entries.find(e => e.id === id);
  if (!entry?.jobId) return;
  const response = await fetch(`${PROXY_BASE}/api/x/jobs/${encodeURIComponent(entry.jobId)}/details/retry`, { method: 'POST', signal: AbortSignal.timeout(15000) });
  if (!response.ok) { const body = await response.json(); throw new Error(body.error || 'Retry failed'); }
  useLibraryStore.getState().updateEntry(id, { details: { ...entry.details!, revision: -1, stage: 'queued', error: null } });
  void monitorDetails(id, entry.jobId);
}
