import fc from 'fast-check';
import { beforeAll, describe, expect, it } from 'vitest';
import { newGame, step, createBattle, seedRng, nextU32, resolveRound, simulateEncounter, stateHash, type Command } from '@pestouille/engine';
import { rules, unit } from './helpers';
import { campaignRuleset } from '../../apps/web/campaign';
import { data, playSlice, simulerRencontre } from './slice-bot';

it('[E394][E530] simulateur rejoue mille combats de référence par défaut', () => {
    const init = { seed: 'simulation', rulesetVersion: 'v1.0' as const, units: [
        unit('hero', 'player', { s: { speed: 100 } }), unit('enemy', 'enemy', { hp: 1 })
    ] };
    const seeds = new Set<string>();
    const player = ({ seed }: { seed: string }): Command[] => {
        seeds.add(seed);
        return [{ type: 'attack', actorId: 'hero', targetId: 'enemy' }];
    };
    expect(simulateEncounter(init, rules, { player })).toEqual({ victory: 1000, defeat: 0, escaped: 0, unfinished: 0 });
    expect(seeds.size).toBe(1000);
    const weak = { ...init, units: [unit('hero', 'player', { hp: 1 }), unit('enemy', 'enemy', { s: { speed: 100 } })] };
    expect(simulateEncounter(weak, rules, { player, trials: 3 })).toEqual({ victory: 0, defeat: 3, escaped: 0, unfinished: 0 });
    const stalemate = { ...init, units: [unit('hero', 'player', { s: { hp: 20000 } }), unit('enemy', 'enemy')] };
    expect(simulateEncounter(stalemate, rules, { player: () => [], trials: 3, maxRounds: 1 }).unfinished).toBe(3);
    expect(init.units[1]?.hp).toBe(1);
});

it('au deuxième tour chaque graine a consommé ses propres tirages', () => {
    const init = { seed: 'deux-tours', rulesetVersion: 'v1.0' as const, units: [
        unit('hero', 'player', { s: { hp: 2000 } }), unit('enemy', 'enemy', { s: { hp: 2000 } })
    ] };
    const avant = new Map<string, string>();
    const apres = new Set<string>();
    const bilan = simulateEncounter(init, rules, { trials: 8, maxRounds: 2, player: ({ seed, round, rng }) => {
        const etat = rng.join(',');
        if (round === 1) avant.set(seed, etat);
        else {
            expect(round).toBe(2);
            expect(avant.has(seed)).toBe(true);
            expect(etat).not.toBe(avant.get(seed));
            apres.add(etat);
        }
        return [{ type: 'attack', actorId: 'hero', targetId: 'enemy' }];
    } });
    expect(bilan.unfinished).toBe(8);
    expect(avant.size).toBe(8);
    expect(apres.size).toBe(8);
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

// Une rencontre du parcours réel, avec les mêmes graines que les quatorze de G4.
describe.each(['story', 'tactical'] as const)('campagne en %s', difficulty => {
    const job = 'mage';
    const seed = `balance:${campaignRuleset}:${difficulty}:${job}`;
    let parcours: ReturnType<typeof playSlice>;
    let bilan: ReturnType<typeof simulerRencontre>;
    beforeAll(() => {
        let premiere = true;
        parcours = playSlice(seed, data, campaignRuleset, false, {
            difficulty, job, useResources: true, restBeforeBattle: true,
            onBattle(game, strategy) {
                if (game.node !== 'forest.entry' || !premiere) return;
                premiere = false;
                bilan = simulerRencontre(game, strategy, 'forest_intro', job);
            }
        });
    }, 30000);

    it('[E198] mille combats complets avec le groupe de référence', () => {
        expect(bilan.victory + bilan.defeat).toBe(1000);
        expect(bilan.unfinished + bilan.escaped).toBe(0);
    });

    it('[E199] respecte la plage de victoires du mode choisi', () => {
        const [min, max] = difficulty === 'story' ? [750, 950] : [500, 800];
        expect(bilan.victory).toBeGreaterThanOrEqual(min);
        expect(bilan.victory).toBeLessThanOrEqual(max);
    });

    it('[E237] mesure des victoires et des défaites sur des tirages distincts', () => {
        expect(bilan.victory).toBeGreaterThan(0);
        expect(bilan.defeat).toBeGreaterThan(0);
        console.info('forest_intro', difficulty, job, bilan);
    });

    it('[E921] le bot termine le parcours dont provient la simulation', () => {
        expect(parcours.state.finished).toBe(true);
        expect(parcours.state.rewardedEncounters).toContain('forest_intro');
        expect(bilan.victory).toBeGreaterThan(0);
    });

    it('[E200] le groupe peut vaincre Roncier avec Moussin à la place de Borin', () => {
        const avecCapture = playSlice('graine-3', data, campaignRuleset, false, { difficulty, job, recruitMossling: true });
        let s = newGame(data, 'graine-3', campaignRuleset, difficulty);
        for (const action of avecCapture.actions) {
            s = step(s, data, action).state;
            if (s.node === 'forest.camp' && s.party.some(m => m.id === 'borin')) {
                const moussin = s.reserve.find(m => m.definitionId === 'mossling')!;
                s = step(s, data, { type: 'swap', activeId: 'borin', reserveId: moussin.id }).state;
            }
            if (s.node === 'temple.boss' && s.battle) break;
        }
        expect(s.battle?.units.some(u => u.team === 'player' && u.definitionId === 'mossling')).toBe(true);
        const boss = simulerRencontre(s, { useResources: true }, data.boss.unit.definitionId, job);
        expect(boss.victory + boss.defeat).toBe(1000);
        expect(boss.victory).toBeGreaterThan(0);
    }, 30000);
});
