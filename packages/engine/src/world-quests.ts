import type { GameData, GameState } from './game.ts';
import { advanceQuest, type ObjectiveKind, type QuestProgress } from './quests.ts';

export function observeLocation(state: GameState, data: GameData, action: 'visit' | { collect: string }): Record<string, QuestProgress> | undefined {
    const location = data.mapLocations?.[state.node];
    if (!location || !data.sideQuests) return state.sideQuests;
    const event = data.nodes[state.node]?.event;
    const cleared = state.cleared.includes(state.node);
    const observed = (kind: ObjectiveKind, targetId: string): boolean => {
        if (action !== 'visit') return kind === 'collect' && action.collect === targetId;
        switch (kind) {
            case 'collect': return false;
            case 'explore': return true;
            case 'talk': return cleared && (event?.kind === 'join' && event.hero === targetId || event?.kind === 'talk');
            case 'kill': return cleared && event?.kind === 'battle' && event.encounter === targetId;
            case 'solve': return cleared && event?.kind === 'puzzle' && event.puzzle === targetId;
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
            for (const { kind, targetId, questId } of location.objectives) {
                if (questId !== undefined && questId !== plan.id || !observed(kind, targetId)) continue;
                const result = advanceQuest(progress, plan, {
                    type: 'objective', eventId: JSON.stringify([state.node, kind, targetId]),
                    kind, targetId, quantity: 1
                });
                if (result.ok) progress = result.value;
            }
        }
        ledger[plan.id] = progress;
    }
    return ledger;
}
