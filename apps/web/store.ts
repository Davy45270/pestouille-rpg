// Sauvegarde automatique dans IndexedDB. Toute erreur du navigateur (mode privé, quota) est rendue à l'appelant comme
// un message, jamais levée : le jeu reste jouable sans sauvegarde.
// La campagne vit dans l'entrée « auto ». Une carte jouée depuis l'éditeur écrit et efface une entrée à part : elle ne
// peut ni écraser ni effacer la campagne (E348, relecture adverse du 25/11).
const DB = 'pestouille-rpg', STORE = 'saves';
export const CLE_CAMPAGNE = 'auto', CLE_ESSAI_CARTE = 'essai-carte';

function open(): Promise<IDBDatabase> {
    return new Promise((resolve, reject) => {
        const r = indexedDB.open(DB, 1);
        r.onupgradeneeded = () => { r.result.createObjectStore(STORE); };
        r.onsuccess = () => { resolve(r.result); };
        r.onerror = () => { reject(r.error ?? new Error('IndexedDB indisponible')); };
    });
}
function run<T>(mode: IDBTransactionMode, f: (s: IDBObjectStore) => IDBRequest<T>): Promise<T> {
    return open().then(db => new Promise<T>((resolve, reject) => {
        let tx: IDBTransaction;
        try { tx = db.transaction(STORE, mode); }
        catch (error) { db.close(); reject(error instanceof Error ? error : new Error(String(error))); return; }
        tx.onabort = () => { db.close(); reject(tx.error ?? new Error('IndexedDB : transaction abandonnée')); };
        try {
            const req = f(tx.objectStore(STORE));
            tx.oncomplete = () => { db.close(); resolve(req.result); };
        } catch (error) {
            tx.abort();
            reject(error instanceof Error ? error : new Error(String(error)));
        }
    }));
}
// null indique une clé absente, undefined une lecture impossible.
export async function lireEmplacement(cle = CLE_CAMPAGNE): Promise<string | null | undefined> {
    try {
        const v = await run<unknown>('readonly', s => s.get(cle));
        return v === undefined ? null : typeof v === 'string' ? v : undefined;
    } catch { return undefined; }
}
export async function loadSave(cle = CLE_CAMPAGNE): Promise<string | null> {
    return await lireEmplacement(cle) ?? null;
}
export async function writeSave(text: string, cle = CLE_CAMPAGNE, attendu?: string | null): Promise<boolean> {
    try {
        await run<unknown>('readwrite', s => {
            if (attendu === undefined) return s.put(text, cle) as IDBRequest<unknown>;
            // La comparaison et le remplacement partagent le verrou de la transaction.
            const lecture: IDBRequest<unknown> = s.get(cle);
            lecture.onsuccess = () => {
                if (lecture.result !== (attendu ?? undefined)) s.transaction.abort();
                else s.put(text, cle);
            };
            return lecture;
        });
        return true;
    } catch { return false; }
}
export async function clearSave(cle = CLE_CAMPAGNE): Promise<void> {
    try { await run('readwrite', s => s.delete(cle)); } catch { /* rien à effacer */ }
}
