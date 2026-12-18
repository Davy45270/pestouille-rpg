import { expect, it } from 'vitest';
import { campaignEncounter, simulateEncounter, type GameState } from '@pestouille/engine';
import { campaignRuleset } from '../../apps/web/campaign';
import { data, partyCommands, playSlice } from '../unit/slice-bot';

const referenceBuilds = [
    ['story', 'mage'], ['story', 'healer'], ['tactical', 'mage'], ['tactical', 'healer']
] as const;

it.each(referenceBuilds)('[E876][E237][E921][E198][E199][E200] mille combats par rencontre du parcours réel en %s avec Lila %s', (difficulty, job) => {
    const seen = new Set<string>();
    const simulate = (game: GameState, strategy: Parameters<typeof partyCommands>[2], id: string): void => {
        const battle = game.battle;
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
    let apresTutoriel: GameState | undefined;
    const run = playSlice(`balance:${campaignRuleset}:${difficulty}:${job}`, data, campaignRuleset, false, {
        difficulty, job, useResources: true, restBeforeBattle: true, onBattle(game, strategy) {
            const event = data.nodes[game.node]?.event;
            const id = event?.kind === 'battle' ? event.encounter : data.boss.unit.definitionId;
            simulate(game, strategy, id);
            if (id === 'forest_glade') apresTutoriel = game;
        }
    });
    // Les détours partent du même groupe après le tutoriel, avant tout gain facultatif.
    if (!apresTutoriel) throw new Error('Groupe de référence absent à la clairière');
    for (const id of Object.keys(data.encounters)) simulate(apresTutoriel, { useResources: true }, id);
    expect(run.state.finished).toBe(true);
    expect(seen.size).toBe(14);
    expect(seen).toEqual(new Set([...Object.keys(data.encounters), data.boss.unit.definitionId]));
}, 90000);
