import { enemyCommands, type BossDef } from '@pestouille/combat';
import { createBattle, resolveRound, type NewBattle } from '@pestouille/combat';
import type { Battle, Command, Rules } from '@pestouille/core';

export type SimulationOutcome = Exclude<Battle['outcome'], 'ongoing'> | 'unfinished';
export interface SimulationOptions {
    trials?: number;
    maxRounds?: number;
    boss?: BossDef;
    player: (battle: Battle) => readonly Command[];
}

export function simulateEncounter(
    init: NewBattle, rules: Rules, options: SimulationOptions
): Record<SimulationOutcome, number> {
    const totals = { victory: 0, defeat: 0, escaped: 0, unfinished: 0 };
    const trials = options.trials ?? 1000;
    const maxRounds = options.maxRounds ?? 100;
    if (!Number.isSafeInteger(trials) || trials < 1 || !Number.isSafeInteger(maxRounds) || maxRounds < 1) {
        throw new RangeError('Limites de simulation invalides');
    }
    for (let trial = 0; trial < trials; trial++) {
        let battle = createBattle({ ...init, seed: JSON.stringify([init.seed, trial]) });
        for (let round = 0; round < maxRounds && battle.outcome === 'ongoing'; round++) {
            const players = new Set(battle.units.filter(u => u.team === 'player' && u.hp > 0).map(u => u.id));
            const commands = options.player(structuredClone(battle)).filter(c => players.has(c.actorId));
            battle = resolveRound(battle, [...commands, ...enemyCommands(battle, rules, options.boss)], rules).battle;
        }
        totals[battle.outcome === 'ongoing' ? 'unfinished' : battle.outcome]++;
    }
    return totals;
}
