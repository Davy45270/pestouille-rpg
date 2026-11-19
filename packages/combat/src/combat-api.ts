import { failure, hasSchemaVersion, isRuleset } from '@pestouille/core';
import { createBattle, resolveRound } from './combat.ts';
import type { Actor, BattleAction, BattleState, DomainEvent, Failure, Result } from '@pestouille/core';
import type { RngState } from '@pestouille/core';
import type { Battle, BattleEvent, Command, Rules, Unit } from '@pestouille/core';

function command(action: BattleAction): Command {
    if (action.type === 'skill') return { ...action, targetId: action.targetIds[0] ?? '' };
    return action;
}

/** Les données internes nécessaires entre deux rounds sont sérialisées avec la projection. */
export interface CombatSnapshot extends BattleState {
    combat: Battle;
}

function actorFromUnit(unit: Unit): Actor {
    return {
        instanceId: unit.id, definitionId: unit.definitionId, team: unit.team, level: unit.level,
        ...(unit.jobId === undefined ? {} : { jobId: unit.jobId }),
        stats: { ...unit.stats }, currentHp: unit.hp, currentMp: unit.mp, statuses: structuredClone(unit.statuses ?? [])
    };
}

export function projectBattle(
    battle: Battle, encounterId: string, eventIds: string[] = [], pendingActions: BattleAction[] = []
): CombatSnapshot {
    return {
        schemaVersion: 1, rulesetVersion: battle.rulesetVersion, seed: battle.seed,
        rngState: battle.rng.join(','), encounterId, round: battle.round,
        phase: battle.outcome === 'ongoing' ? 'planning' : battle.outcome,
        actors: battle.units.map(actorFromUnit), pendingActions: structuredClone(pendingActions),
        eventIds: [...eventIds], combat: structuredClone(battle)
    };
}

export function restoreBattle(input: BattleState): Result<Battle> | Failure {
    if (!hasSchemaVersion(input) || !isRuleset(input.rulesetVersion)) return failure('invalid_version', 'Version de combat inconnue');
    const numbers = input.rngState.split(',').map(Number);
    if (!/^\d+,\d+,\d+,\d+$/.test(input.rngState) || numbers.every(n => n === 0)
        || numbers.some(n => !Number.isInteger(n) || n < 0 || n > 0xffffffff)) {
        return failure('invalid_rng', 'État du hasard invalide');
    }
    const previous = 'combat' in input ? (input as CombatSnapshot).combat : undefined;
    const priorUnits = new Map(previous?.units.map(unit => [unit.id, unit]));
    const units: Unit[] = input.actors.map(actor => {
        const prior = priorUnits.get(actor.instanceId);
        const { jobId: _job, statuses: priorStatuses, ...details } = prior ?? {};
        return {
            element: 'neutral', recruitable: false, boss: false, affinity: 0, ...details,
            id: actor.instanceId, definitionId: actor.definitionId, team: actor.team, level: actor.level,
            ...(actor.jobId === undefined ? {} : { jobId: actor.jobId }),
            stats: { ...actor.stats }, hp: actor.currentHp, mp: actor.currentMp,
            ...(actor.statuses.length === 0 && priorStatuses === undefined ? {} : {
                statuses: structuredClone(actor.statuses)
            })
        };
    });
    if (new Set(units.map(unit => unit.id)).size !== units.length) return failure('duplicate_actor', 'Identifiant d’acteur en double');
    const battle = previous === undefined
        ? createBattle({ seed: input.seed, rulesetVersion: input.rulesetVersion, units })
        : structuredClone(previous);
    Object.assign(battle, {
        seed: input.seed, rulesetVersion: input.rulesetVersion, round: input.round, units,
        rng: [numbers[0]!, numbers[1]!, numbers[2]!, numbers[3]!] satisfies RngState,
        outcome: input.phase === 'planning' || input.phase === 'resolving' ? 'ongoing' : input.phase
    });
    return { ok: true, value: structuredClone(battle), events: [] };
}

export function battleEvents(encounterId: string, round: number, events: readonly BattleEvent[]): DomainEvent[] {
    return events.map(({ type, ...payload }, index) => ({ id: JSON.stringify([encounterId, round, index]), type, payload }));
}

export function applyCombatAction(
    state: BattleState, action: BattleAction, rules: Rules
): Result<CombatSnapshot> | Failure {
    if (state.phase !== 'planning') return failure('invalid_phase', 'Le combat ne reçoit plus de commandes');
    const restored = restoreBattle(state);
    if (!restored.ok) return restored;
    const actor = state.actors.find(a => a.instanceId === action.actorId);
    if (!actor || actor.currentHp <= 0) return failure('invalid_actor', 'Acteur inconnu ou KO');
    if (state.pendingActions.some(a => a.actorId === actor.instanceId)) return failure('duplicate_actor', 'Acteur déjà prêt');

    const pending = [...state.pendingActions, action];
    if (state.actors.some(a => a.currentHp > 0 && !pending.some(p => p.actorId === a.instanceId))) {
        return { ok: true, value: projectBattle(restored.value, state.encounterId, state.eventIds, pending), events: [] };
    }
    const resolved = resolveRound(restored.value, pending.map(command), rules);
    const events = battleEvents(state.encounterId, state.round, resolved.events);
    return { ok: true, value: projectBattle(resolved.battle, state.encounterId, [...state.eventIds, ...events.map(e => e.id)]), events };
}

export function tryRecruit(
    state: BattleState, action: Extract<BattleAction, { type: 'recruit' }>, rules: Rules
): Result<CombatSnapshot> | Failure {
    return applyCombatAction(state, action, rules);
}
