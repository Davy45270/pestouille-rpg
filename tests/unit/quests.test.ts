import { describe, expect, it } from 'vitest';
import { advanceQuest, applyQuestEvent, startQuest, stateHash, type QuestCommand, type QuestDef, type QuestPlan, type QuestProgress, type QuestState } from '@pestouille/engine';
import firstFlame from '../../content/quests/first_flame.json';

const def: QuestDef = firstFlame;

const playAll = (q: QuestState) => def.steps.reduce<{ quest: QuestState; rewards: unknown[] }>((acc, stepId, i) => {
    const r = applyQuestEvent(acc.quest, def, { eventId: `e${i}`, stepId });
    return { quest: r.quest, rewards: r.rewards ? [...acc.rewards, r.rewards] : acc.rewards };
}, { quest: q, rewards: [] });

describe('quête de la première flamme', () => {
    it('[E405] neuf étapes dans l\'ordre : terminée, récompense versée une fois (T20)', () => {
        const { quest, rewards } = playAll(startQuest(def));
        expect(quest.status).toBe('completed');
        expect(quest.done).toEqual(['meet_lila', 'meet_borin', 'meet_nox', 'recruit_mossling', 'solve_blocks',
            'solve_switches', 'find_root_key', 'defeat_roncier', 'claim_first_flame']);
        expect(applyQuestEvent(startQuest(def), def, { eventId: 'before', stepId: 'claim_first_flame' }).quest.done).toEqual([]);
        expect(rewards).toEqual([{ xp: 180, items: ['first_flame'] }]);
    });
    it('[E352][E363][E406] T10 événement rejoué : ni avance ni récompense', () => {
        const { quest } = playAll(startQuest(def));
        const again = applyQuestEvent(quest, def, { eventId: 'e8', stepId: 'claim_first_flame' });
        expect(again.rewards).toBeNull();
        expect(stateHash(again.quest)).toBe(stateHash(quest));
        const fresh = applyQuestEvent(quest, def, { eventId: 'nouveau', stepId: 'claim_first_flame' });
        expect(fresh.rewards).toBeNull();
    });
    it('étape hors ordre : ignorée, l\'identifiant d\'événement reste utilisable', () => {
        const q = startQuest(def);
        const r = applyQuestEvent(q, def, { eventId: 'x', stepId: 'defeat_roncier' });
        expect(r.quest.done).toEqual([]);
        expect(applyQuestEvent(r.quest, def, { eventId: 'x', stepId: 'meet_lila' }).quest.done).toEqual(['meet_lila']);
    });
    it('l\'argument n\'est pas modifié', () => {
        const q = startQuest(def);
        const before = stateHash(q);
        applyQuestEvent(q, def, { eventId: 'a', stepId: 'meet_lila' });
        expect(stateHash(q)).toBe(before);
    });
});

it('[E495][E076][E077][E078][E151][E190][E191][E383][E445][E446][E496] machine de quête, objectifs typés et récompense unique', () => {
    const kinds = ['kill', 'collect', 'talk', 'explore', 'solve'] as const;
    const plan: QuestPlan = { id: 'forest', dependencies: ['village'], objectives: kinds.map(kind => ({
        id: kind, kind, targetId: `target:${kind}`, quantity: 2
    })), rewards: { xp: 10, items: ['root_key'] } };
    const input: QuestProgress = { questId: 'forest', phase: 'LOCKED', progress: {}, seenEvents: [] };
    let state = input;
    const ids: string[] = [];
    function apply(command: QuestCommand, phase: QuestProgress['phase']) {
        const result = advanceQuest(state, plan, command);
        if (!result.ok) throw new Error(result.error.message);
        expect(result.value.phase).toBe(phase);
        state = result.value;
        ids.push(...result.events.map(e => e.id));
        return result.events;
    }
    expect(advanceQuest(state, plan, { type: 'unlock', completed: [] })).toMatchObject({ ok: false });
    expect(advanceQuest(state, plan, { type: 'accept', eventId: 'accept' })).toMatchObject({ ok: false });
    apply({ type: 'unlock', completed: ['village'] }, 'AVAILABLE');
    apply({ type: 'accept', eventId: 'accept' }, 'ACTIVE');
    expect(advanceQuest(state, plan, { type: 'fail', eventId: 'failed' })).toMatchObject({ ok: true, value: { phase: 'FAILED' } });
    for (const kind of kinds) {
        const cmd = { type: 'objective', kind, eventId: kind, targetId: `target:${kind}`, quantity: 1 } as const;
        expect(apply({ ...cmd, targetId: 'unrelated' }, 'ACTIVE')).toEqual([]);
        apply(cmd, 'ACTIVE');
        expect(apply(cmd, 'ACTIVE')).toEqual([]);
        expect(state.progress[kind]).toBe(1);
        apply({ ...cmd, quantity: 10, eventId: `${kind}:2` }, kind === 'solve' ? 'READY' : 'ACTIVE');
        expect(state.progress[kind]).toBe(2);
    }
    expect(apply({ type: 'claim', eventId: 'claim' }, 'COMPLETED')[0]?.payload.rewards).toEqual(plan.rewards);
    expect(apply({ type: 'claim', eventId: 'claim' }, 'COMPLETED')).toEqual([]);
    expect(advanceQuest(state, plan, { type: 'claim', eventId: 'new' })).toMatchObject({ ok: false });
    expect(new Set(ids).size).toBe(ids.length);
    expect(input).toEqual({ questId: 'forest', phase: 'LOCKED', progress: {}, seenEvents: [] });
});
