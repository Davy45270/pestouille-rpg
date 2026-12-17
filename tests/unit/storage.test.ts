import { IDBFactory, IDBObjectStore } from 'fake-indexeddb';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { deserialize, newGame, serialize, stateHash, step } from '@pestouille/engine';
import { reprendre } from '../../apps/web/sauvegarde';
import { loadSave, writeSave } from '../../apps/web/store';
import { data, partyCommands } from './slice-bot';

beforeEach(() => vi.stubGlobal('indexedDB', new IDBFactory()));
afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
});

it('[E876][E132][E512] IndexedDB conserve un instantané complet après abandon de la transaction suivante', async () => {
    const initial = newGame(data, 'persistance');
    const encoded = serialize(initial);
    expect(await writeSave(encoded)).toBe(true);
    expect(await loadSave()).toBe(encoded);

    const put = Reflect.get(IDBObjectStore.prototype, 'put');
    const abort = vi.fn();
    vi.spyOn(IDBObjectStore.prototype, 'put').mockImplementationOnce(function (this: IDBObjectStore, value: unknown, key?: IDBValidKey) {
        const request = put.call(this, value, key);
        request.addEventListener('success', () => {
            this.transaction.abort();
            abort();
        });
        return request;
    });
    await writeSave(serialize({ ...initial, gold: 25, inventory: { healing_herb: 2 } }));
    expect(await loadSave()).toBe(encoded);
    expect(abort).toHaveBeenCalledOnce();

    const corrupt = encoded.replace('"gold":0', '"gold":25');
    expect(corrupt).not.toBe(encoded);
    expect(await writeSave(corrupt)).toBe(true);
    const stored = await loadSave();
    expect(stored).toBe(corrupt);
    if (stored === null) throw new Error('Sauvegarde absente');
    expect(() => deserialize(stored)).toThrow('empreinte différente');
});

it('[E338][E511] IndexedDB restitue l’état en plein combat et la version future est refusée à la reprise', async () => {
    let state = newGame(data, 'reprise');
    for (const to of ['village.inn', 'village.place', 'village.forest_gate', 'forest.entry']) {
        state = step(state, data, { type: 'move', to }).state;
    }
    expect(state.battle).not.toBeNull();
    const legacy = JSON.stringify({ format: 'pestouille-rpg', version: 2, hash: stateHash(state), state });
    expect(await writeSave(legacy)).toBe(true);
    const previous = await loadSave();
    if (previous === null) throw new Error('Sauvegarde absente');
    const restored = deserialize(previous);
    expect(restored).toEqual(state);
    const action = { type: 'battle', commands: partyCommands(state, data) } as const;
    expect(step(restored, data, action)).toEqual(step(state, data, action));

    const latest = serialize(restored);
    expect(await writeSave(latest)).toBe(true);
    expect(await loadSave()).toBe(latest);
    const future = JSON.stringify({ ...JSON.parse(latest) as Record<string, unknown>, version: 99 });
    expect(await writeSave(future)).toBe(true);
    const unsupported = await loadSave();
    if (unsupported === null) throw new Error('Sauvegarde absente');
    expect(() => deserialize(unsupported)).toThrow('version 99, plus récente que le jeu');
});

it('une reprise impossible laisse le titre sans partie susceptible de sauvegarder', async () => {
    const future = JSON.stringify({ format: 'pestouille-rpg', version: 99 });
    await writeSave(future);
    for (const saved of [await loadSave(), null, '']) {
        const result = reprendre(saved, data);
        expect(result.state).toBeUndefined();
        expect(result.message).toMatch(/refusée|introuvable/);
    }
    expect(await loadSave()).toBe(future);
});

it('à la reprise, vérifie la carte et ses bornes avant de recaler les anciennes façades', () => {
    const s = newGame(data, 'carte');
    const village = data.maps!.village_lucioles_overworld!;
    const charger = (mapId: string, x: number, y: number) =>
        reprendre(serialize({ ...s, grid: { mapId, at: { x, y } } }), data);
    expect.soft(charger('absente', 1, 1).state).toBeUndefined();
    expect.soft(charger(village.id, village.width, 1).state).toBeUndefined();
    expect.soft(charger(village.id, 1, village.height).state).toBeUndefined();
    expect(charger(village.id, 16, 10).state?.grid?.at).toEqual({ x: 15, y: 12 });
});
