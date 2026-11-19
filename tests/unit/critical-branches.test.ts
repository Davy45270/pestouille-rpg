import {
    advanceQuest, applyCombatAction, canonical, enemyCommands, projectBattle, reduceCombat, restoreBattle,
    type BattleState, type Command, type QuestPlan, type QuestProgress, type Rules
} from '@pestouille/engine';
import { describe, expect, it } from 'vitest';
import { battle, rules, unit } from './helpers';

describe('frontière des états de combat', () => {
    const snapshot = (): BattleState => projectBattle(battle([unit('hero', 'player'), unit('foe', 'enemy')]), 'forest');

    it.each([
        ['autre version', { rulesetVersion: 'incorrecte' }, 'invalid_version'],
        ['générateur bloqué', { rngState: '0,0,0,0' }, 'invalid_rng'],
        ['mot hors limites', { rngState: '4294967296,1,2,3' }, 'invalid_rng'],
        ['état tronqué', { rngState: '1,2,3' }, 'invalid_rng']
    ] as const)('refuse un instantané avec %s avant de mettre une commande en file', (_name, patch, code) => {
        const input = { ...snapshot(), ...patch };
        expect(restoreBattle(input)).toMatchObject({ ok: false, error: { code } });
        expect(applyCombatAction(input, { type: 'defend', actorId: 'hero' }, rules))
            .toMatchObject({ ok: false, error: { code } });
    });

    it('refuse deux acteurs de même identifiant', () => {
        const input = snapshot();
        const hero = input.actors.find(actor => actor.instanceId === 'hero')!;
        expect(restoreBattle({ ...input, actors: [...input.actors, hero] }))
            .toMatchObject({ ok: false, error: { code: 'duplicate_actor' } });
    });

    it('reconstitue l’état d’un combat du contrat public sans extension interne', () => {
        const original = battle([unit('hero', 'player'), unit('foe', 'enemy')]);
        const { combat, ...plain } = projectBattle(original, 'forest');
        expect(restoreBattle({ ...plain, phase: 'resolving' })).toMatchObject({
            ok: true, value: { round: combat.round, rng: combat.rng, outcome: 'ongoing' }
        });
        expect(restoreBattle({ ...plain, phase: 'escaped' })).toMatchObject({
            ok: true, value: { outcome: 'escaped', seed: combat.seed }
        });
    });

    it('refuse une compétence ciblée sans cible dans la file publique', () => {
        const input = battle([unit('hero', 'player'), unit('foe', 'enemy')]);
        const pending = projectBattle(input, 'forest', [], [{ type: 'defend', actorId: 'foe' }]);
        const result = applyCombatAction(pending, { type: 'skill', actorId: 'hero', skillId: 'fire_breath', targetIds: [] }, rules);
        expect(result).toMatchObject({
            ok: true, value: { combat: { units: input.units } },
            events: [expect.objectContaining({ type: 'defend' }), expect.objectContaining({ type: 'cancelled', payload: { actorId: 'hero' } })]
        });
    });
});

describe('commandes de combat refusées sans effet', () => {
    const withSummon: Rules = { ...rules, skills: {
        ...rules.skills, summon_sprout: { id: 'summon_sprout', kind: 'summon', power: 0, mpCost: 2, element: 'earth', target: 'ally' }
    } };
    const commands: [Command, string, string?][] = [
        [{ type: 'skill', actorId: 'hero', targetId: 'foe', skillId: 'toString' }, 'rejected', 'unknown_skill'],
        [{ type: 'skill', actorId: 'hero', targetId: 'hero', skillId: 'summon_sprout' }, 'rejected', 'unknown_summon'],
        [{ type: 'item', actorId: 'hero', itemId: 'healing_herb', targetId: 'unknown' }, 'cancelled'],
        [{ type: 'flee', actorId: 'foe' }, 'rejected', 'not_player'],
        [{ type: 'attack', actorId: 'unknown', targetId: 'foe' }, 'rejected', 'unknown_actor']
    ];
    it.each(commands)('préserve les unités, le sac et le hasard pour %j', (command, type, reason) => {
        const input = battle([unit('hero', 'player', { skills: ['summon_sprout'] }), unit('foe', 'enemy')]);
        const result = reduceCombat(input, [command], withSummon);
        expect(result.events).toEqual([{ type, actorId: command.actorId, ...(reason === undefined ? {} : { reason }) }]);
        expect(result.state.units).toEqual(input.units);
        expect(result.state.inventory).toEqual(input.inventory);
        expect(result.state.rng).toEqual(input.rng);
    });

    it('retire le poison expiré sans appliquer de dégâts', () => {
        const input = battle([unit('hero', 'player', { statuses: [{ id: 'poison', turns: 0 }] }), unit('foe', 'enemy')]);
        const result = reduceCombat(input, [], rules);
        expect(result.events).toEqual([]);
        expect(result.state.units[0]).toMatchObject({ hp: input.units[0]?.hp, statuses: [] });
    });

    it('l’IA n’émet aucune commande lorsque tous les alliés sont KO', () => {
        const input = battle([unit('hero', 'player', { hp: 0 }), unit('foe', 'enemy')]);
        expect(enemyCommands(input, rules)).toEqual([]);
    });
});

describe('transitions et identité des quêtes', () => {
    const plan: QuestPlan = { id: 'quest', dependencies: [], objectives: [], rewards: { xp: 1, items: [] } };
    const available: QuestProgress = { questId: plan.id, phase: 'AVAILABLE', progress: {}, seenEvents: [] };
    const objective = { type: 'objective', eventId: 'event', kind: 'collect', targetId: 'herb', quantity: 1 } as const;

    it('une quête sans objectif est prête dès son acceptation et peut encore échouer avant la récompense', () => {
        const accepted = advanceQuest(available, plan, { type: 'accept', eventId: 'accept' });
        expect(accepted).toMatchObject({ ok: true, value: { phase: 'READY', seenEvents: ['accept'] } });
        if (!accepted.ok) throw new Error(accepted.error.message);
        const failed = advanceQuest(accepted.value, plan, { type: 'fail', eventId: 'fail' });
        expect(failed).toMatchObject({ ok: true, value: { phase: 'FAILED', seenEvents: ['accept', 'fail'] } });
    });

    it('refuse un plan étranger, un événement prématuré et l’échec d’une quête indisponible', () => {
        expect(advanceQuest(available, { ...plan, id: 'other' }, objective))
            .toMatchObject({ ok: false, error: { code: 'invalid_quest' } });
        expect(advanceQuest(available, plan, objective))
            .toMatchObject({ ok: false, error: { code: 'invalid_phase' } });
        expect(advanceQuest(available, plan, { type: 'fail', eventId: 'fail' }))
            .toMatchObject({ ok: false, error: { code: 'invalid_phase' } });
    });

    it.each([0, -1, 1.5])('refuse la quantité %s pour un objectif actif', quantity => {
        const active = { ...available, phase: 'ACTIVE' } as const;
        expect(advanceQuest(active, plan, { ...objective, quantity }))
            .toMatchObject({ ok: false, error: { code: 'invalid_quantity' } });
    });

    it('la canonisation ignore les champs indéfinis et conserve les positions des éléments de tableau', () => {
        expect(canonical({ z: undefined, b: [undefined, 1], a: null })).toBe('{"a":null,"b":[null,1]}');
    });
});
