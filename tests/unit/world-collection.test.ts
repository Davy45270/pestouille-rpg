import { compileSourceQuest } from '@pestouille/content';
import { deserialize, newGame, serialize, step, type GameData, type GameState } from '@pestouille/engine';
import { expect, it } from 'vitest';
import { data } from './slice-bot';
import source from '../../content/v1.0/quests/quest_provisions.json';

const node = 'village.clinic';
const plan = (count: number, second = false) => compileSourceQuest({
    ...source, prerequisites: [], objectives: [
        { id: 'pick_herbs', kind: 'collect', targetId: 'healing_herb', count },
        ...(second ? [{ id: 'pick_key', kind: 'collect', targetId: 'root_key', count: 1 }] : [])
    ]
});
function visit(count: number, second = false): { game: GameData; state: GameState } {
    const quest = plan(count, second);
    const game = { ...data, sideQuests: [quest], mapLocations: { ...data.mapLocations, [node]: {
        ...data.mapLocations![node]!,
        objectives: quest.objectives.map(({ kind, targetId }) => ({ kind, targetId, questId: quest.id }))
    } } };
    return { game, state: step(newGame(game, 'collecte'), game, { type: 'move', to: node }).state };
}

it('deux cueillettes au même point comptent chacune, après sauvegarde et retour au lieu', () => {
    const { game, state } = visit(2);
    const collect = { type: 'collect_quest_item' } as const;
    const first = step(state, game, collect).state;
    expect(first.sideQuests?.[source.id]).toMatchObject({ phase: 'ACTIVE', progress: { pick_herbs: 1 } });
    const loaded = deserialize(serialize(first));
    const away = step(loaded, game, { type: 'move', to: 'village.place' }).state;
    const back = step(away, game, { type: 'move', to: node }).state;
    const second = step(back, game, collect).state;
    expect(second.sideQuests?.[source.id]).toMatchObject({ phase: 'READY', progress: { pick_herbs: 2 } });
    expect(new Set(second.sideQuests?.[source.id]?.seenEvents).size).toBe(3);
    expect(second.inventory.healing_herb).toBe((state.inventory.healing_herb ?? 0) + 2);
    expect(step(second, game, collect).state).toBe(second);
});

it('le même point donne accès à deux objets différents et cesse de donner le premier une fois son quota atteint', () => {
    const { game, state } = visit(1, true);
    const collect = { type: 'collect_quest_item' } as const;
    const first = step(state, game, collect).state;
    expect(first.sideQuests?.[source.id]).toMatchObject({ phase: 'ACTIVE', progress: { pick_herbs: 1 } });
    const explicit = step(state, game, { ...collect, itemId: 'root_key' }).state;
    expect(explicit.sideQuests?.[source.id]).toMatchObject({ phase: 'ACTIVE', progress: { pick_key: 1 } });
    expect(explicit.inventory.root_key).toBe((state.inventory.root_key ?? 0) + 1);
    const second = step(first, game, collect).state;
    expect(second.sideQuests?.[source.id]).toMatchObject({ phase: 'READY', progress: { pick_herbs: 1, pick_key: 1 } });
    expect(second.inventory.healing_herb).toBe(first.inventory.healing_herb);
    expect(second.inventory.root_key).toBe((first.inventory.root_key ?? 0) + 1);
    expect(step(second, game, collect).state).toBe(second);
});
