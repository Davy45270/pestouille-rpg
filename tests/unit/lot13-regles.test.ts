import { describe, expect, it } from 'vitest';
import { canEnter, deserialize, maxStats, memberSkills, newGame, serialize, step } from '@pestouille/engine';
import { graineSlice, journalSlice, rejeu } from '../../apps/web/rejeu';
import { data } from './slice-bot';

function butinForet() {
    let state = newGame(data, graineSlice);
    for (const action of journalSlice.actions) {
        const result = step(state, data, action);
        if (result.state.inventory.bark_charm) return { before: state, result };
        state = result.state;
    }
    throw new Error('Le journal ne rapporte aucun talisman');
}

describe('récompenses du premier combat de forêt', () => {
    it('[E308] apprend une compétence, écrit la ligne du journal et mémorise l’apprentissage', () => {
        const { before, result } = butinForet();
        expect(memberSkills(data, before.party[0]!)).not.toContain('warm_ember');
        expect(memberSkills(data, result.state.party[0]!)).toContain('warm_ember');
        expect(result.lines).toContain('Pestouille apprend Braise douce, une compétence de son métier.');
        expect(memberSkills(data, deserialize(serialize(result.state)).party[0]!)).toContain('warm_ember');

        const forest = rejeu('foret', data);
        expect(forest.lines.slice(-40).filter(line => /apprend/i.test(line))).toHaveLength(1);
        expect(rejeu('victoire', data).state.party[0]?.learned).toEqual(['warm_ember']);
    });

    it('[E047] équipe le butin, applique le bonus en combat puis restitue la pièce au retrait', () => {
        const { before, result } = butinForet();
        const won = result.state;
        const member = won.party[0]!;
        const equip = { type: 'equip', memberId: member.id, itemId: 'bark_charm' } as const;
        expect(before.inventory.bark_charm).toBeUndefined();
        expect(won.inventory.bark_charm).toBe(1);
        expect(step(before, data, equip).state).toBe(before);
        expect(step(won, data, { ...equip, itemId: 'healing_herb' }).state).toBe(won);

        const equipped = step(won, data, equip).state;
        expect(member.equipment).toBeUndefined();
        expect(equipped.inventory.bark_charm ?? 0).toBe(0);
        expect(maxStats(data, equipped.party[0]!).defense).toBe(maxStats(data, member).defense + 3);
        expect(step(equipped, data, { ...equip, memberId: equipped.party[1]!.id }).state).toBe(equipped);
        expect(canEnter(data.world, 'temple.hall', equipped.flags)).toBe(true);
        const fight = step(equipped, data, { type: 'move', to: 'forest.glade' }).state;
        expect(fight.battle?.units.find(unit => unit.id === member.id)?.stats.defense)
            .toBe(maxStats(data, member).defense + 3);

        const restored = step(deserialize(serialize(equipped)), data, { type: 'unequip', memberId: member.id, slot: 'accessory' }).state;
        expect(restored.inventory.bark_charm).toBe(1);
        expect(maxStats(data, restored.party[0]!)).toEqual(maxStats(data, member));
    });
});
