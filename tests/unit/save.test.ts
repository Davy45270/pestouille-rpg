import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { computeStats, deserialize, loadSnapshot, newGame, SaveError, saveSnapshot, seedRng, serialize, stateHash, step, type GameSave, type GameState } from '@pestouille/engine';
import { data, partyCommands } from './slice-bot';

function midBattle(): GameState {
    let s = newGame(data, 'sauvegarde');
    for (const to of ['village.inn', 'village.place', 'village.forest_gate', 'forest.entry']) s = step(s, data, { type: 'move', to }).state;
    return step(s, data, { type: 'battle', commands: partyCommands(s, data) }).state;
}

describe('sauvegarde', () => {
    it('T15 reprise : état RNG, inventaire et combat en cours conservés ; la suite est identique', () => {
        const s = midBattle();
        expect(s.battle).not.toBeNull();
        const back = deserialize(serialize(s));
        expect(back.battle?.rng).toEqual(s.battle?.rng);
        expect(back.inventory).toEqual(s.inventory);
        expect(stateHash(back)).toBe(stateHash(s));
        const next = (x: GameState): string => stateHash(step(x, data, { type: 'battle', commands: partyCommands(x, data) }).state);
        expect(next(back)).toBe(next(s));
    });
    it('T16 version future : erreur explicite', () => {
        const env = JSON.parse(serialize(midBattle())) as { version: number };
        env.version = 3;
        expect(() => deserialize(JSON.stringify(env))).toThrow(SaveError);
        expect(() => deserialize(JSON.stringify(env))).toThrow('plus récente que le jeu');
    });
    it('sauvegarde altérée, illisible ou étrangère : refusée', () => {
        const env = JSON.parse(serialize(midBattle())) as { state: GameState };
        env.state.gold = 9999;
        expect(() => deserialize(JSON.stringify(env))).toThrow('altérée');
        expect(() => deserialize('{')).toThrow('illisible');
        expect(() => deserialize('{"format":"autre"}')).toThrow('pas une sauvegarde');
    });
});

it('[E391] ancienne enveloppe migrée après contrôle, en conservant les tirages suivants', () => {
    const original = midBattle();
    const legacyState = structuredClone(original) as unknown as Record<string, unknown>;
    delete legacyState.rulesetVersion;
    delete legacyState.difficulty;
    delete legacyState.bestiary;
    delete legacyState.rewardedEncounters;
    delete legacyState.dialogueChoices;
    const previousBattle = legacyState.battle as Record<string, unknown>;
    delete previousBattle.rulesetVersion;
    delete previousBattle.seed;
    const migrated = deserialize(JSON.stringify({ format: 'pestouille-rpg', version: 1, hash: stateHash(legacyState), state: legacyState }));
    expect(migrated).toEqual(original);
    expect(step(migrated, data, { type: 'battle', commands: partyCommands(migrated, data) })).toEqual(
        step(original, data, { type: 'battle', commands: partyCommands(original, data) }));
});

it('propriété d’aller-retour du contrat GameSave dans les deux règles', () => {
    fc.assert(fc.property(fc.string(), fc.constantFrom('v1.0', 'slice-1.1'), fc.nat(1000), (seed, rulesetVersion, quantity) => {
        const save: GameSave = {
            schemaVersion: 1, rulesetVersion, contentVersion: '1', seed, rngState: seedRng(seed).join(','),
            world: { mapId: 'village', x: 1, y: 2, flags: ['first_flame'] }, party: [], reserve: [],
            inventory: [{ itemId: 'healing_herb', quantity }], quests: [], playtimeTicks: 10
        };
        const before = structuredClone(save);
        const snapshot = saveSnapshot(save);
        if (!snapshot.ok) throw new Error(snapshot.error.message);
        expect(loadSnapshot(snapshot.value)).toEqual({ ok: true, value: save, events: [] });
        expect(save).toEqual(before);
        const altered = JSON.parse(snapshot.value) as { state: GameSave };
        altered.state.playtimeTicks++;
        expect(loadSnapshot(JSON.stringify(altered))).toMatchObject({ ok: false, error: { code: 'invalid_checksum' } });
    }));
});

it('[E075] les statistiques restent bornées et la version des formules survit à la sauvegarde', () => {
    const game = newGame(data, 'v1', 'v1.0');
    const next = (initial: GameState) => ['village.forest_gate', 'forest.entry'].reduce(
        (state, to) => step(state, data, { type: 'move', to }).state, initial);
    const original = next(game);
    const restored = deserialize(serialize(original));
    expect(restored.rulesetVersion).toBe('v1.0');
    expect(restored.battle?.rulesetVersion).toBe('v1.0');
    expect(restored).toEqual(original);
    const computed = computeStats({ hp: 9990, mp: 0, attack: 9999, defense: 0, magic: 0, resistance: 0, speed: 0, luck: 0 },
        { hp: 5, mp: -1, attack: 5, defense: 0, magic: 0, resistance: 0, speed: 0, luck: 0 }, 50);
    expect(computed).toMatchObject({ ok: true, value: { hp: 9999, mp: 0, attack: 9999 } });
});
