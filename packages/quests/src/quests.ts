import type { Failure, Result } from '@pestouille/core';
import { failure } from '@pestouille/core';

// Quêtes à étapes ordonnées, idempotentes : un événement déjà appliqué ne fait rien, la récompense tombe une fois.
export interface QuestRewards {
    xp: number;
    items: string[];
    gold?: number;
    itemStacks?: readonly { itemId: string; quantity: number }[];
}
export interface QuestDef { id: string; steps: string[]; rewards: QuestRewards }
export interface QuestState { questId: string; done: string[]; seenEvents: string[]; status: 'active' | 'completed'; rewarded: boolean }
export interface QuestEvent { eventId: string; stepId: string }

export const startQuest = (def: QuestDef): QuestState =>
    ({ questId: def.id, done: [], seenEvents: [], status: 'active', rewarded: false });

export function applyQuestEvent(q: QuestState, def: QuestDef, ev: QuestEvent): { quest: QuestState; rewards: QuestRewards | null } {
    const expected = def.steps[q.done.length];
    if (q.status !== 'active' || q.seenEvents.includes(ev.eventId) || ev.stepId !== expected) return { quest: q, rewards: null };
    const done = [...q.done, ev.stepId];
    const completed = done.length === def.steps.length;
    const rewards = completed && !q.rewarded ? structuredClone(def.rewards) : null;
    return {
        quest: { ...q, done, seenEvents: [...q.seenEvents, ev.eventId], status: completed ? 'completed' : 'active', rewarded: q.rewarded || rewards !== null },
        rewards
    };
}

export type QuestPhase = 'LOCKED' | 'AVAILABLE' | 'ACTIVE' | 'READY' | 'COMPLETED' | 'FAILED';
export type ObjectiveKind = 'kill' | 'collect' | 'talk' | 'explore' | 'solve' | 'recruit';
export interface QuestObjective { id: string; kind: ObjectiveKind; targetId: string; quantity: number }
export interface QuestPlan {
    id: string; dependencies: readonly string[]; objectives: readonly QuestObjective[];
    rewards: QuestRewards;
}
export interface QuestProgress {
    questId: string; phase: QuestPhase; progress: Record<string, number>; seenEvents: string[];
}
export type QuestCommand =
    | { type: 'unlock'; completed: readonly string[] }
    | { type: 'accept' | 'claim' | 'fail'; eventId: string }
    | { type: 'objective'; eventId: string; kind: ObjectiveKind; targetId: string; quantity: number };

export function advanceQuest(
    input: QuestProgress, plan: QuestPlan, command: QuestCommand
): Result<QuestProgress> | Failure {
    if (input.questId !== plan.id) return failure('invalid_quest', 'Quête inconnue');
    const eventId = command.type === 'unlock' ? 'unlock' : command.eventId;
    if (command.type !== 'unlock' && input.seenEvents.includes(eventId)) return { ok: true, value: input, events: [] };
    const value = structuredClone(input);
    switch (command.type) {
        case 'unlock':
            if (value.phase !== 'LOCKED' || !plan.dependencies.every(id => command.completed.includes(id))) {
                return failure('quest_locked', 'Conditions de déblocage non remplies');
            }
            value.phase = 'AVAILABLE';
            break;
        case 'accept':
            if (value.phase !== 'AVAILABLE') return failure('invalid_phase', 'Quête indisponible');
            value.phase = plan.objectives.length === 0 ? 'READY' : 'ACTIVE';
            break;
        case 'objective': {
            if (value.phase !== 'ACTIVE') return failure('invalid_phase', 'Quête inactive');
            if (!Number.isSafeInteger(command.quantity) || command.quantity <= 0) return failure('invalid_quantity', 'Quantité invalide');
            const matched = plan.objectives.filter(o => o.kind === command.kind && o.targetId === command.targetId);
            if (matched.length === 0) return { ok: true, value: input, events: [] };
            for (const o of matched) value.progress[o.id] = Math.min(o.quantity, (value.progress[o.id] ?? 0) + command.quantity);
            if (plan.objectives.every(o => (value.progress[o.id] ?? 0) >= o.quantity)) value.phase = 'READY';
            break;
        }
        case 'claim':
            if (value.phase !== 'READY') return failure('invalid_phase', 'Récompense indisponible');
            value.phase = 'COMPLETED';
            break;
        case 'fail':
            if (value.phase !== 'ACTIVE' && value.phase !== 'READY') return failure('invalid_phase', 'Quête inactive');
            value.phase = 'FAILED';
            break;
    }
    if (command.type !== 'unlock') value.seenEvents.push(eventId);
    const reward = command.type === 'claim' ? { rewards: structuredClone(plan.rewards) } : {};
    return { ok: true, value, events: [{
        id: JSON.stringify([plan.id, command.type === 'unlock' ? null : eventId]), type: 'quest_progress',
        payload: { questId: plan.id, phase: value.phase, ...reward }
    }] };
}

export const evaluateQuest = applyQuestEvent;

export function validateQuestDependencies(plans: readonly { id: string; dependencies: readonly string[] }[]): string[] {
    const byId = new Map(plans.map(plan => [plan.id, plan.dependencies]));
    const visiting = new Set<string>();
    const visited = new Set<string>();
    const errors: string[] = [];
    function visit(id: string): void {
        if (visiting.has(id)) { errors.push(`dépendance cyclique de quête : ${id}`); return; }
        if (visited.has(id)) return;
        const dependencies = byId.get(id);
        if (!dependencies) { errors.push(`dépendance de quête inconnue : ${id}`); return; }
        visiting.add(id);
        for (const dependency of dependencies) visit(dependency);
        visiting.delete(id);
        visited.add(id);
    }
    for (const plan of plans) visit(plan.id);
    return errors;
}
