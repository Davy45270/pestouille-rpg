import { suivreLesMisesAJour } from '../../apps/web/mise-a-jour';
import { fileSauvegardes } from '../../apps/web/sauvegarde';
import { IDBFactory, IDBObjectStore } from 'fake-indexeddb';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { type GameState, deserialize, maxStats, newGame, serialize, stateHash, step } from '@pestouille/engine';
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

it('recalcule le Moussin depuis sa base au niveau gagné et à la reprise d’un ancien combat', () => {
    let s = newGame(data, 'croissance');
    const foe = data.encounters.forest_intro!.foes[0]!;
    s.party.push({ id: 'mossling#1', name: foe.name, definitionId: foe.definitionId, level: 3, xp: 100,
        hp: 38, mp: 8, creature: { stats: foe.stats, element: foe.element } });
    expect(maxStats(data, s.party[1]!)).toEqual(foe.stats);
    for (const to of ['village.forest_gate', 'forest.entry']) s = step(s, data, { type: 'move', to }).state;
    const ancien = structuredClone(s);
    for (const u of s.battle!.units) if (u.team === 'enemy') u.hp = 1;
    const victoire = step(s, data, { type: 'battle', commands: [
        { type: 'attack', actorId: 'pestouille', targetId: 'mossling-1' },
        { type: 'attack', actorId: 'mossling#1', targetId: 'flameling-2' }
    ] }).state;
    expect(victoire.party[1]!.level).toBe(4);
    const attendu = { hp: 52, mp: 13, attack: 17, defense: 13, magic: 15, resistance: 13, speed: 15, luck: 8 };
    expect.soft(maxStats(data, victoire.party[1]!)).toEqual(attendu);
    Object.assign(ancien.party[1]!, { level: 4, xp: 135 });
    ancien.battle!.units.find(u => u.id === 'mossling#1')!.level = 4;
    const reprise = reprendre(JSON.stringify({ format: 'pestouille-rpg', version: 2, hash: stateHash(ancien), state: ancien }), data).state!;
    expect(reprise.battle).toBeNull();
    expect(reprise.party[1]).toMatchObject({ id: 'mossling#1', hp: 38, mp: 8 });
    expect(maxStats(data, reprise.party[1]!)).toEqual(attendu);
    expect(reprendre(serialize(reprise), data).state).toEqual(reprise);
});

it('la mise à jour attend la dernière transaction, y compris après un refus et pendant un combat', async () => {
    const file = fileSauvegardes();
    let s = newGame(data, 'mise à jour');
    const sw = Object.assign(new EventTarget(), { controller: {}, register: () => Promise.resolve(new EventTarget()) });
    const recharger = vi.fn();
    const verifier = await suivreLesMisesAJour(sw as unknown as ServiceWorkerContainer, recharger, () => file.pointSur(s, false));
    const debut = serialize(s);
    const premiere = file.ajouter(s, () => writeSave(debut, 'auto', null), verifier);
    const suite = step(s, data, { type: 'move', to: 'village.forest_gate' }).state;
    const seconde = file.ajouter(suite, () => writeSave(serialize(suite), 'auto', null), verifier);
    sw.dispatchEvent(new Event('controllerchange'));
    expect(await premiere).toBe(true);
    expect(recharger).not.toHaveBeenCalled();
    s = suite;
    expect(await seconde).toBe(false);
    verifier();
    expect(recharger).not.toHaveBeenCalled();
    expect(await loadSave()).toBe(debut);
    s = step(s, data, { type: 'move', to: 'forest.entry' }).state;
    expect(s.battle).not.toBeNull();
    // Un geste de tutoriel passe directement par la file, sans passer par saveAfter.
    const geste: GameState = { ...s, tutorial: ['map'] };
    expect(await file.ajouter(geste, () => writeSave(serialize(geste)), verifier)).toBe(false);
    expect(await loadSave()).toBe(debut);
    expect(recharger).not.toHaveBeenCalled();
    for (let i = 0; i < 30 && s.battle; i++) {
        s = step(s, data, { type: 'battle', commands: partyCommands(s, data) }).state;
    }
    expect(s.battle).toBeNull();
    expect(await file.ajouter(s, () => writeSave(serialize(s)), verifier)).toBe(true);
    expect(await loadSave()).toBe(serialize(s));
    expect(recharger).toHaveBeenCalledOnce();
});
