import { createBattle, resolveRound } from '@pestouille/combat';
import { evolveCreature, type EvolutionSpecies, type EvolutionState } from '@pestouille/creatures';
import { expect, it } from 'vitest';
import { stats, unit } from './helpers';
import { data } from './slice-bot';

const skills = [
    { id: 'fire_breath', amount: 18, cost: 5, target: 'foe', wrong: 'ally', effect: 'damage' },
    { id: 'spark', amount: 15, cost: 3, target: 'foe', wrong: 'ally', effect: 'damage' },
    { id: 'heal', amount: 40, cost: 4, target: 'ally', wrong: 'foe', effect: 'heal' }
] as const;

it.each(skills)('[E937] $id applique le bon effet, la cible et le coût', ({ id, amount, cost, target, wrong, effect }) => {
    const input = createBattle({ seed: 'qualification', rulesetVersion: 'slice-1.1', units: [
        unit('caster', 'player', { skills: [id] }), unit('ally', 'player', { hp: 55 }),
        unit('foe', 'enemy', { s: { hp: 200 } })
    ] });
    const cast = (targetId: string) => resolveRound(input, [{ type: 'skill', actorId: 'caster', skillId: id, targetId }], data.rules);
    const result = cast(target);
    expect(result.events).toContainEqual({ type: effect, actorId: 'caster', targetId: target, amount });
    const changed = result.battle.units.find(actor => actor.id === target)!;
    expect(changed.hp).toBe(effect === 'heal' ? 55 + amount : 200 - amount);
    expect(result.battle.units.find(actor => actor.id === 'caster')?.mp).toBe(20 - cost);

    const rejected = cast(wrong);
    expect(rejected.events.map(event => event.type)).toEqual(['rejected']);
    expect(rejected.battle.units).toEqual(input.units);
    expect(rejected.battle.rng).toEqual(input.rng);
});

it('[E938] la branche de qualification exige le niveau 10 et s’applique une seule fois', () => {
    const species: Record<string, EvolutionSpecies> = {
        pousse: { baseStats: stats(), growth: stats(), evolutions: [
            { targetId: 'ramure', minLevel: 10, minAffinity: 50, requiredItem: 'pierre' }
        ] },
        ramure: { baseStats: stats(), growth: stats(), evolutions: [] }
    };
    const initial: EvolutionState = {
        actor: { instanceId: 'pousse#1', definitionId: 'pousse', team: 'player', level: 9, stats: stats(),
            currentHp: 80, currentMp: 15, statuses: [] },
        affinity: 50, flags: [], inventory: { pierre: 2 }, history: []
    };
    expect(evolveCreature(initial, 'ramure', species)).toMatchObject({ ok: false, error: { code: 'low_level' } });
    const ready = { ...initial, actor: { ...initial.actor, level: 10 } };
    const result = evolveCreature(ready, 'ramure', species);
    if (!result.ok) throw new Error(result.error.message);
    expect(result.value.actor).toMatchObject({ instanceId: 'pousse#1', definitionId: 'ramure', level: 10 });
    expect(result.value.history).toEqual([{ from: 'pousse', to: 'ramure', level: 10 }]);
    expect(result.value.inventory).toEqual({ pierre: 1 });
    expect(result.events).toHaveLength(1);
    expect(evolveCreature(result.value, 'ramure', species)).toMatchObject({ ok: false, error: { code: 'invalid_branch' } });
    expect(ready.inventory.pierre).toBe(2);
});
