import { resolveRound, type Command } from '@pestouille/engine';
import { expect, it } from 'vitest';
import { battle, rules, unit } from './helpers';

it.each(['player', 'enemy'] as const)('un acteur %s sans liste de compétences ne peut pas lancer une compétence du catalogue', team => {
    const hero = unit('hero', team);
    delete hero.skills;
    const foe = unit('foe', team === 'player' ? 'enemy' : 'player');
    const spell: Command = { type: 'skill', actorId: hero.id, targetId: foe.id, skillId: 'fire_breath' };
    const result = resolveRound(battle([hero, foe]), [spell], rules);
    expect(result.events).toContainEqual(expect.objectContaining({ type: 'rejected', reason: 'locked_skill' }));
    expect(result.battle.units).toEqual([hero, foe]);
});
