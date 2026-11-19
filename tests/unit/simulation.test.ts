import { expect, it } from 'vitest';
import { enemyStatsForDifficulty, newGame, simulateEncounter, statsAt, type Command, type Unit } from '@pestouille/engine';
import { rules, unit } from './helpers';
import { data, partyCommands } from './slice-bot';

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

it('[E198] mille combats par rencontre du slice pour le groupe de référence', () => {
    const game = newGame(data, 'balance');
    const party: Unit[] = Object.entries(data.heroes).map(([id, hero]) =>
        unit(id, 'player', { level: hero.level, element: hero.element,
            s: statsAt(hero.baseStats, hero.growth, hero.level) }));
    const encounters = [
        ...Object.entries(data.encounters).map(([id, encounter]) => ({
            id, enemies: encounter.foes.map((foe, i) => unit(`${foe.definitionId}-${i + 1}`, 'enemy', {
                level: foe.level, element: foe.element, s: foe.stats
            })), boss: undefined
        })),
        { id: data.boss.unit.definitionId, enemies: [data.boss.unit], boss: data.boss.def }
    ];
    expect(encounters.map(encounter => encounter.id).sort()).toEqual(['forest_glade', 'forest_intro', 'forest_spring', 'roncier']);
    for (const encounter of encounters) {
        for (const difficulty of ['story', 'tactical'] as const) {
            const totals = simulateEncounter({
                seed: `${encounter.id}:${difficulty}`, units: [...party, ...encounter.enemies.map(e =>
                    ({ ...e, stats: enemyStatsForDifficulty(e.stats, difficulty) }))],
                rulesetVersion: 'slice-1.1', tutorialRecruitDone: true
            }, data.rules, {
                ...(encounter.boss === undefined ? {} : { boss: encounter.boss }),
                player: battle => partyCommands({ ...game, battle }, data)
            });
            expect(Object.values(totals).reduce((a, b) => a + b, 0)).toBe(1000);
            expect(totals.victory, `${encounter.id} · ${difficulty}`).toBeGreaterThan(0);
            console.info(encounter.id, difficulty, totals);
        }
    }
}, 30000);
