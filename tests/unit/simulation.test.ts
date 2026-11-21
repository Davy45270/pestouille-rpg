import fc from 'fast-check';
import { expect, it } from 'vitest';
import { campaignEncounter, createBattle, seedRng, nextU32, resolveRound, simulateEncounter, stateHash, type Command, type GameState } from '@pestouille/engine';
import { campaignRuleset } from '../../apps/web/campaign';
import { rules, unit } from './helpers';
import { data, partyCommands, playSlice } from './slice-bot';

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

const referenceBuilds = [
    ['story', 'mage'], ['story', 'healer'], ['tactical', 'mage'], ['tactical', 'healer']
] as const;

it.each(referenceBuilds)('[E876][E237][E921][E198][E199][E200] mille combats par rencontre du parcours réel en %s avec Lila %s', (difficulty, job) => {
    const seen = new Set<string>();
    const simulate = (game: GameState, strategy: Parameters<typeof partyCommands>[2]): void => {
        const battle = game.battle;
        const event = data.nodes[game.node]?.event;
        const id = event?.kind === 'battle' ? event.encounter : data.boss.unit.definitionId;
        if (!battle || seen.has(id)) return;
        seen.add(id);

        const players = battle.units.filter(unit => unit.team === 'player');
        expect(players.map(unit => unit.id).sort()).toEqual(['borin', 'lila', 'nox', 'pestouille']);
        expect(players.find(unit => unit.id === 'lila')?.skills).toEqual(data.startingJobs?.['lila']?.[job]?.skills);
        expect(battle.inventory).toEqual(game.inventory);
        const { enemies, balance, boss } = campaignEncounter(data, id, game.rulesetVersion, players.length === 4, difficulty);
        const totals = simulateEncounter({
            seed: `${game.rulesetVersion}:${id}:${difficulty}:${job}`, rulesetVersion: game.rulesetVersion, units: [...players, ...enemies],
            inventory: battle.inventory, tutorialRecruitDone: battle.tutorialRecruitDone, difficulty,
            ...(balance === undefined ? {} : { balance })
        }, { ...data.rules, tutorialRecruit: !battle.tutorialRecruitDone, reserveIds: game.reserve.map(member => member.id) }, {
            ...(boss === undefined ? {} : { boss }),
            player: current => partyCommands({ ...game, battle: current }, data, strategy)
        });
        expect(totals.unfinished).toBe(0);
        expect(Object.values(totals).reduce((a, b) => a + b, 0)).toBe(1000);
        const [min, max] = difficulty === 'story' ? [750, 950] : [500, 800];
        const label = `${game.rulesetVersion} · ${id} · ${difficulty} · ${job}`;
        expect.soft(totals.victory, label).toBeGreaterThanOrEqual(min);
        expect.soft(totals.victory, label).toBeLessThanOrEqual(max);
        console.info(label, totals);
    };
    const run = playSlice(`balance:${campaignRuleset}:${difficulty}:${job}`, data, campaignRuleset, false, {
        difficulty, job, useResources: true, restBeforeBattle: true, onBattle: simulate
    });
    expect(run.state.finished).toBe(true);
    expect([...seen].sort()).toEqual(['forest_glade', 'forest_intro', 'forest_spring', 'roncier']);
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
