import { IDBFactory, IDBObjectStore } from 'fake-indexeddb';
import { afterEach, expect, it, vi } from 'vitest';
import { autoriserPartie } from '../../apps/web/sauvegarde';
import { loadSave, writeSave } from '../../apps/web/store';

afterEach(() => { vi.restoreAllMocks(); vi.unstubAllGlobals(); });

it('IndexedDB ne confirme pas une requête réussie si sa transaction est ensuite abandonnée', async () => {
    vi.stubGlobal('indexedDB', new IDBFactory());
    expect(await writeSave('précédente')).toBe(true);
    const put = Object.getOwnPropertyDescriptor(IDBObjectStore.prototype, 'put')?.value as IDBObjectStore['put'];
    vi.spyOn(IDBObjectStore.prototype, 'put').mockImplementation(function (this: IDBObjectStore, value, key) {
        const request = put.call(this, value, key);
        request.addEventListener('success', () => { this.transaction.abort(); });
        return request;
    });
    expect(await writeSave('suivante')).toBe(false);
    expect(await loadSave()).toBe('précédente');
});

it('Jouer laisse le titre ouvert en cas de refus et ne demande rien sans sauvegarde', async () => {
    vi.stubGlobal('indexedDB', new IDBFactory());
    const confirmer = vi.fn(() => false);
    expect(await autoriserPartie('auto', confirmer)).toBeNull();
    expect(confirmer).not.toHaveBeenCalled();
    await writeSave('partie');
    expect(await autoriserPartie('auto', confirmer)).toBeUndefined();
    expect(await autoriserPartie('auto', () => true)).toBe('partie');
});

it('Jouer relit la sauvegarde apparue après le titre avant de décider', async () => {
    vi.stubGlobal('indexedDB', new IDBFactory());
    expect(await loadSave()).toBeNull();
    await writeSave('autre onglet');
    const confirmer = vi.fn(() => false);
    expect(await autoriserPartie('auto', confirmer)).toBeUndefined();
    expect(confirmer).toHaveBeenCalledOnce();
});

it.each([null, 'confirmée'])('la transaction protège une progression apparue pendant l’introduction après %s', async attendu => {
    vi.stubGlobal('indexedDB', new IDBFactory());
    if (attendu) await writeSave(attendu);
    await writeSave('progression concurrente');
    expect(await writeSave('nouvelle partie', 'auto', attendu)).toBe(false);
    expect(await loadSave()).toBe('progression concurrente');
});

it('si la lecture échoue, Jouer peut démarrer mais ne peut remplacer aucun contenu inconnu', async () => {
    const db = new IDBFactory();
    vi.stubGlobal('indexedDB', db);
    await writeSave('partie à préserver');
    vi.stubGlobal('indexedDB', undefined);
    const attendu = await autoriserPartie('auto', () => true);
    expect(attendu).toBeNull();
    vi.stubGlobal('indexedDB', db);
    expect(await writeSave('nouvelle partie', 'auto', attendu)).toBe(false);
    expect(await loadSave()).toBe('partie à préserver');
});
