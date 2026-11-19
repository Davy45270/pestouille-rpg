import fc from 'fast-check';
import { expect, it } from 'vitest';
import { campaignEncounter, createBattle, newGame, seedRng, nextU32, resolveRound, simulateEncounter, stateHash, statsAt, type Command, type Unit } from '@pestouille/engine';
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

it('[E198][E199][E200] mille combats par rencontre, version, mode et composition de référence', () => {
    const game = newGame(data, 'balance');
    const party: Unit[] = Object.entries(data.heroes).map(([id, hero]) =>
        unit(id, 'player', { level: hero.level, element: hero.element,
            s: statsAt(hero.baseStats, hero.growth, hero.level) }));
    const encounterIds = [...Object.keys(data.encounters), data.boss.unit.definitionId].sort();
    expect(encounterIds).toEqual(['forest_glade', 'forest_intro', 'forest_spring', 'roncier']);
    for (const rulesetVersion of ['slice-1.1', 'v1.0'] as const) {
        const recruit = rulesetVersion === 'slice-1.1'
            ? data.encounters.forest_intro?.foes.find(foe => foe.definitionId === 'mossling')
            : data.encounters.forest_spring?.foes.find(foe => foe.definitionId === 'dewdrop');
        if (!recruit) throw new Error('Recrue attendue');
        const withRecruit = party.map(hero => hero.id === 'borin' ? unit(`${recruit.definitionId}#1`, 'player', {
            definitionId: recruit.definitionId, level: recruit.level, element: recruit.element, s: recruit.stats
        }) : hero);
        for (const id of encounterIds) for (const [build, group] of [['sans recrue', party], ['recrue active', withRecruit]] as const) {
            const tutorial = rulesetVersion === 'slice-1.1' && id === 'forest_intro';
            for (const difficulty of ['story', 'tactical'] as const) {
                const { enemies, balance, boss } = campaignEncounter(data, id, rulesetVersion, true, difficulty);
                const totals = simulateEncounter({
                    seed: `${rulesetVersion}:${id}:${difficulty}:${build}`, rulesetVersion, units: [...group, ...enemies],
                    tutorialRecruitDone: !tutorial, difficulty, ...(balance === undefined ? {} : { balance })
                }, { ...data.rules, tutorialRecruit: tutorial }, {
                    ...(boss === undefined ? {} : { boss }),
                    player: battle => partyCommands({ ...game, battle }, data)
                });
                expect(Object.values(totals).reduce((a, b) => a + b, 0)).toBe(1000);
                const [min, max] = difficulty === 'story' ? [750, 950] : [500, 800];
                const label = `${rulesetVersion} · ${id} · ${difficulty} · ${build}`;
                expect.soft(totals.victory, label).toBeGreaterThanOrEqual(min);
                expect.soft(totals.victory, label).toBeLessThanOrEqual(max);
                console.info(label, totals);
            }
        }
    }
}, 90000);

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
