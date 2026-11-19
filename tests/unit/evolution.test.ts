import { expect, it } from 'vitest';
import { evolveCreature, gainXp, type EvolutionSpecies, type EvolutionState } from '@pestouille/engine';
import { stats } from './helpers';

const species: Record<string, EvolutionSpecies> = {
    leaf: { baseStats: stats(), growth: stats(), evolutions: [
        { targetId: 'tree', minLevel: 4, minAffinity: 50, questFlag: 'forest_blessing', requiredItem: 'root_stone' }
    ] },
    tree: { baseStats: stats({ hp: 60, mp: 10 }), growth: stats({ hp: 5, mp: 1 }), evolutions: [] }
};
const creature: EvolutionState = {
    actor: { instanceId: 'leaf#8', definitionId: 'leaf', team: 'player', level: 4, stats: stats(),
        currentHp: 90, currentMp: 15, statuses: [] }, affinity: 50, flags: ['forest_blessing'],
    inventory: { root_stone: 1 }, history: []
};

it('[E180][E440][E441] les quatre prérequis sont nécessaires, aucun effet en cas de refus', () => {
    for (const [invalid, code] of [[{ ...creature, actor: { ...creature.actor, level: 3 } }, 'low_level'],
        [{ ...creature, affinity: 49 }, 'low_affinity'], [{ ...creature, flags: [] }, 'missing_flag'],
        [{ ...creature, inventory: {} }, 'missing_item']] as const) {
        const before = structuredClone(invalid);
        expect(evolveCreature(invalid, 'tree', species)).toMatchObject({ ok: false, error: { code } });
        expect(invalid).toEqual(before);
    }
});

it('[E517][E062][E150][E181][E182][E183][E442][E518] évolution explicite, déterministe, avec consommation unique et historique', () => {
    const before = structuredClone(creature);
    const result = evolveCreature(creature, 'tree', species);
    if (!result.ok) throw new Error(result.error.message);
    expect(result.value.actor).toMatchObject({ instanceId: 'leaf#8', definitionId: 'tree', level: 4, currentHp: 75,
        currentMp: 13, stats: { hp: 75, mp: 13, attack: 120 } });
    expect(result.value.inventory).toEqual({ root_stone: 0 });
    expect(result.value.history).toEqual([{ from: 'leaf', to: 'tree', level: 4 }]);
    expect(result.events).toEqual([{ id: '["leaf#8","evolution",1]', type: 'evolved',
        payload: { actorId: 'leaf#8', from: 'leaf', to: 'tree', level: 4 } }]);
    expect(result).toEqual(evolveCreature(creature, 'tree', species));
    expect(evolveCreature(result.value, 'tree', species)).toMatchObject({ ok: false, error: { code: 'invalid_branch' } });
    expect(creature).toEqual(before);
});

it('[E184] le gain de niveau et la satisfaction des prérequis ne déclenchent pas une évolution', () => {
    const original = { ...creature, actor: { ...creature.actor, level: 3 } };
    const advanced = gainXp({ ...original.actor, xp: 60 }, 60);
    expect(advanced).toEqual({ level: 4, xp: 120, levelsGained: 1 });
    expect(original.actor.definitionId).toBe('leaf');
    expect(original.inventory).toEqual({ root_stone: 1 });
    expect(original.history).toEqual([]);
    expect(evolveCreature({ ...original, actor: { ...original.actor, level: advanced.level } }, 'tree', species).ok).toBe(true);
});
