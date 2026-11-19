import { failure } from '@pestouille/core';
import type { Actor, Failure, Result, Stats } from '@pestouille/core';
import { computeStats } from '@pestouille/characters';

export interface EvolutionBranch {
    targetId: string; minLevel: number; minAffinity: number; questFlag?: string; requiredItem?: string;
}
export interface EvolutionSpecies {
    baseStats: Stats; growth: Stats; evolutions: readonly EvolutionBranch[];
}
export interface EvolutionState {
    actor: Actor; affinity: number; flags: readonly string[]; inventory: Record<string, number>;
    history: { from: string; to: string; level: number }[];
}

export function evolveCreature(
    input: EvolutionState, targetId: string, species: Readonly<Record<string, EvolutionSpecies>>
): Result<EvolutionState> | Failure {
    const from = input.actor.definitionId;
    const branch = species[from]?.evolutions.find(candidate => candidate.targetId === targetId);
    const target = species[targetId];
    if (!branch || !target || from === targetId) return failure('invalid_branch', 'Branche d’évolution inconnue');
    if (input.actor.level < branch.minLevel) return failure('low_level', 'Niveau insuffisant');
    if (input.affinity < branch.minAffinity) return failure('low_affinity', 'Affinité insuffisante');
    if (branch.questFlag !== undefined && !input.flags.includes(branch.questFlag)) return failure('missing_flag', 'Quête requise');
    const item = branch.requiredItem;
    if (item !== undefined && (input.inventory[item] ?? 0) < 1) return failure('missing_item', 'Objet requis');
    const computed = computeStats(target.baseStats, target.growth, input.actor.level);
    if (!computed.ok) return computed;

    const value = structuredClone(input);
    value.actor.definitionId = targetId;
    value.actor.stats = computed.value;
    value.actor.currentHp = Math.min(value.actor.currentHp, computed.value.hp);
    value.actor.currentMp = Math.min(value.actor.currentMp, computed.value.mp);
    if (item !== undefined) value.inventory[item] = (value.inventory[item] ?? 0) - 1;
    const entry = { from, to: targetId, level: value.actor.level };
    value.history.push(entry);
    return { ok: true, value, events: [{
        id: JSON.stringify([value.actor.instanceId, 'evolution', value.history.length]), type: 'evolved',
        payload: { actorId: value.actor.instanceId, ...entry }
    }] };
}
