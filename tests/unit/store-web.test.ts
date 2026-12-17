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

it('Jouer laisse le titre ouvert en cas de refus et ne demande rien sans sauvegarde', () => {
    const confirmer = vi.fn(() => false);
    expect(autoriserPartie(false, confirmer)).toBe(true);
    expect(confirmer).not.toHaveBeenCalled();
    expect(autoriserPartie(true, confirmer)).toBe(false);
    expect(autoriserPartie(true, () => true)).toBe(true);
});
