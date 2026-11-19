import type { GameData, GameState } from './game.ts';
import { advanceQuest, type ObjectiveKind, type QuestProgress } from '@pestouille/quests';

export function observeLocation(state: GameState, data: GameData, action: 'visit' | { collect: string; eventId: string }): Record<string, QuestProgress> | undefined {
    const location = data.mapLocations?.[state.node];
    if (!location || !data.sideQuests) return state.sideQuests;
    const event = data.nodes[state.node]?.event;
    const played = data.nodes[state.node]?.questEvents?.filter(entry => state.questEventsPlayed?.includes(entry.id)) ?? [];
    const cleared = state.cleared.includes(state.node);
    const observed = (kind: ObjectiveKind, targetId: string): boolean => {
        if (action !== 'visit') return kind === 'collect' && action.collect === targetId;
        switch (kind) {
            case 'collect': return false;
            case 'explore': return true;
            case 'talk': return played.some(entry => entry.event.kind === 'talk' && entry.targetId === targetId) || cleared && (event?.kind === 'join' && event.hero === targetId || event?.kind === 'talk' && !data.nodes[state.node]?.questEvents?.some(entry => entry.targetId === targetId));
            case 'kill': return played.some(({ event }) => event.kind === 'battle' && event.encounter === targetId) || cleared && event?.kind === 'battle' && event.encounter === targetId;
            case 'solve': return played.some(({ event }) => event.kind === 'puzzle' && (event.layout ?? event.puzzle) === targetId) || cleared && event?.kind === 'puzzle' && event.puzzle === targetId;
            case 'recruit': return cleared && state.bestiary.includes(targetId);
        }
    };
    const completed = [
        ...Object.values(state.sideQuests ?? {}).filter(q => q.phase === 'COMPLETED').map(q => q.questId),
        ...(state.quest.status === 'completed' ? ['quest_first_flame', state.quest.questId] : [])
    ];
    const ledger = { ...state.sideQuests };
    for (const plan of data.sideQuests) {
        let progress: QuestProgress = ledger[plan.id] ?? { questId: plan.id, phase: 'LOCKED', progress: {}, seenEvents: [] };
        const acceptId = `${plan.id}:accept`;
        const unlock = advanceQuest(progress, plan, { type: 'unlock', completed });
        if (unlock.ok) {
            const accept = advanceQuest(unlock.value, plan, { type: 'accept', eventId: acceptId });
            if (accept.ok) progress = accept.value;
        }
        if (progress.phase === 'ACTIVE') {
            for (const { kind, targetId, questId, afterEvent } of location.objectives) {
                if (questId !== undefined && questId !== plan.id || !observed(kind, targetId)
                    || afterEvent !== undefined && !state.questEventsPlayed?.includes(afterEvent)) continue;
                if (action !== 'visit' && !plan.objectives.some(objective => objective.kind === 'collect'
                    && objective.targetId === targetId && (progress.progress[objective.id] ?? 0) < objective.quantity)) continue;
                const result = advanceQuest(progress, plan, {
                    type: 'objective', eventId: action === 'visit' ? JSON.stringify([state.node, kind, targetId]) : action.eventId,
                    kind, targetId, quantity: 1
                });
                if (result.ok) progress = result.value;
            }
        }
        ledger[plan.id] = progress;
    }
    return ledger;
}

/** Calcule les collectes disponibles et leur progression, sans modifier le journal de la partie. */
export function questItemCollections(state: GameState, data: GameData): Map<string, Record<string, QuestProgress>> {
    const collections = new Map<string, Record<string, QuestProgress>>();
    const location = data.mapLocations?.[state.node];
    if (state.battle || !location || state.grid && (state.grid.mapId !== location.mapId
        || state.grid.at.x !== location.at.x || state.grid.at.y !== location.at.y)) return collections;
    const seen = new Set(Object.values(state.sideQuests ?? {}).flatMap(quest => quest.seenEvents));
    const targets = new Set(location.objectives.filter(objective => objective.kind === 'collect').map(objective => objective.targetId));
    for (const target of targets) {
        const key = [state.node, 'collect', target];
        // Le premier identifiant est aussi celui que portent les sauvegardes antérieures.
        let eventId = JSON.stringify(key);
        for (let ordinal = 2; seen.has(eventId); ordinal++) eventId = JSON.stringify([...key, ordinal]);
        const ledger = observeLocation(state, data, { collect: target, eventId });
        if (ledger && Object.values(ledger).some(quest => quest.seenEvents.includes(eventId))) collections.set(target, ledger);
    }
    return collections;
}

export function collectibleQuestItems(state: GameState, data: GameData): string[] {
    return [...questItemCollections(state, data).keys()];
}
