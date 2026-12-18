import fc from 'fast-check';
import { expect, it } from 'vitest';
import { createBattle, seedRng, nextU32, resolveRound, simulateEncounter, stateHash, type Command } from '@pestouille/engine';
import { rules, unit } from './helpers';

it('[E394][E530] simulateur rejoue mille combats de référence par défaut', () => {
    const init = { seed: 'simulation', rulesetVersion: 'v1.0' as const, units: [
        unit('hero', 'player', { s: { speed: 100 } }), unit('enemy', 'enemy', { hp: 1 })
    ] };
    const player = (): Command[] => [{ type: 'attack', actorId: 'hero', targetId: 'enemy' }];
    expect(simulateEncounter(init, rules, { player })).toEqual({ victory: 1000, defeat: 0, escaped: 0, unfinished: 0 });
    const weak = { ...init, units: [unit('hero', 'player', { hp: 1 }), unit('enemy', 'enemy', { s: { speed: 100 } })] };
    expect(simulateEncounter(weak, rules, { player, trials: 3 })).toEqual({ victory: 0, defeat: 3, escaped: 0, unfinished: 0 });
    const stalemate = { ...init, units: [unit('hero', 'player', { s: { hp: 20000 } }), unit('enemy', 'enemy')] };
    expect(simulateEncounter(stalemate, rules, { player: () => [], trials: 3, maxRounds: 1 }).unfinished).toBe(3);
    expect(init.units[1]?.hp).toBe(1);
});

it('la variation de rencontre est bornée, rejouable et découplée des statistiques du groupe', () => {
    fc.assert(fc.property(fc.string(), fc.integer({ min: -10, max: 10 }), fc.nat(20), (seed, min, width) => {
        const shared = { hp: 35, mp: 20, attack: 30, defense: 10, magic: 20, resistance: 10, speed: 12, luck: 5 };
        const init = {
            seed, units: [unit('hero', 'player', { stats: shared, hp: shared.hp }), unit('mossling', 'enemy', { stats: shared, hp: shared.hp })],
            difficulty: 'tactical' as const, balance: { offense: [min, min + width] as const, health: [3] }
        };
        const original = structuredClone(init);
        const battle = createBattle(init);
        const [word, rng] = nextU32(seedRng(seed));
        const bonus = min + word % (width + 1);
        expect(battle.rng).toEqual(rng);
        expect(battle.units[0]?.stats).toEqual(shared);
        expect(battle.units[1]).toMatchObject({ hp: 38, stats: { hp: 38, attack: Math.floor((30 + bonus) * 1.2), magic: Math.floor((20 + bonus) * 1.2) } });
        const commands: Command[] = [{ type: 'attack', actorId: 'hero', targetId: 'mossling' }];
        expect(stateHash(resolveRound(battle, commands, rules))).toBe(stateHash(resolveRound(createBattle(init), commands, rules)));
        expect(init).toEqual(original);
    }));
});
