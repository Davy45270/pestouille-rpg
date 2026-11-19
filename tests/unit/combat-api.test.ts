import { validateContent, type ContentBundle } from '@pestouille/content';
import fc from 'fast-check';
import { expect, expectTypeOf, it } from 'vitest';
import {
    advanceQuest, applyCombatAction, computeStats, evolveCreature, loadSnapshot, projectBattle, saveSnapshot, transitionWorld, restoreBattle, tryRecruit, type Actor, type BattleAction, type BattleState,
    type CombatSnapshot, type DomainEvent, type Element, type EvolutionState, type Failure, type GameSave, type Id, type JobId, type QuestProgress, type Result, type Stats, type WorldPosition
} from '@pestouille/engine';
import { battle, rules, unit } from './helpers';

it('[E550][E551][E552][E560][E567] contrat public des identifiants, éléments, métiers et statistiques', () => {
    expectTypeOf<Id>().toEqualTypeOf<string>();
    expectTypeOf<Element>().toEqualTypeOf<'neutral' | 'fire' | 'water' | 'earth' | 'wind' | 'ice' | 'light' | 'shadow'>();
    expectTypeOf<JobId>().toEqualTypeOf<'warrior' | 'guardian' | 'mage' | 'healer' | 'scout' | 'alchemist' | 'bard' | 'druid'>();
    expectTypeOf<Stats>().toEqualTypeOf<{
        hp: number; mp: number; attack: number; defense: number; magic: number; resistance: number; speed: number; luck: number
    }>();
});

it('[E553][E554][E555][E556][E557][E558][E559] contrat exact des variantes de commande', () => {
    expectTypeOf<BattleAction>().toEqualTypeOf<
        | { type: 'attack'; actorId: string; targetId: string }
        | { type: 'skill'; actorId: string; skillId: string; targetIds: string[] }
        | { type: 'item'; actorId: string; itemId: string; targetId: string }
        | { type: 'defend'; actorId: string }
        | { type: 'flee'; actorId: string }
        | { type: 'recruit'; actorId: string; targetId: string; itemId?: string }
    >();
});

it('[E156][E561][E562][E563][E564][E565][E568][E569] formes publiques exactes des acteurs, états, événements et résultats', () => {
    expectTypeOf<Actor>().toEqualTypeOf<{
        instanceId: string; definitionId: string; team: 'player' | 'enemy'; level: number; jobId?: JobId;
        stats: Stats; currentHp: number; currentMp: number; statuses: { id: string; turns: number }[]
    }>();
    expectTypeOf<BattleState>().toEqualTypeOf<{
        schemaVersion: 1; rulesetVersion: string; seed: string; rngState: string; encounterId: string; round: number;
        phase: 'planning' | 'resolving' | 'victory' | 'defeat' | 'escaped'; actors: Actor[];
        pendingActions: BattleAction[]; eventIds: string[]
    }>();
    expectTypeOf<DomainEvent>().toEqualTypeOf<{ id: string; type: string; payload: Record<string, unknown> }>();
    expectTypeOf<Result<number>>().toEqualTypeOf<{ ok: true; value: number; events: DomainEvent[] }>();
    expectTypeOf<Failure>().toEqualTypeOf<{ ok: false; error: { code: string; message: string } }>();
    expectTypeOf<ReturnType<typeof applyCombatAction>>().toEqualTypeOf<Result<CombatSnapshot> | Failure>();
    expectTypeOf<ReturnType<typeof tryRecruit>>().toEqualTypeOf<Result<CombatSnapshot> | Failure>();
    expectTypeOf<ReturnType<typeof computeStats>>().toEqualTypeOf<Result<Stats> | Failure>();
    expectTypeOf<ReturnType<typeof evolveCreature>>().toEqualTypeOf<Result<EvolutionState> | Failure>();
    expectTypeOf<ReturnType<typeof advanceQuest>>().toEqualTypeOf<Result<QuestProgress> | Failure>();
    expectTypeOf<ReturnType<typeof transitionWorld>>().toEqualTypeOf<Result<WorldPosition> | Failure>();
    expectTypeOf<ReturnType<typeof saveSnapshot>>().toEqualTypeOf<Result<string> | Failure>();
    expectTypeOf<ReturnType<typeof loadSnapshot>>().toEqualTypeOf<Result<GameSave> | Failure>();
    expectTypeOf<ReturnType<typeof validateContent>>().toEqualTypeOf<Result<ContentBundle> | Failure>();
});

it('[E125] aller-retour du format public avec état interne, graine, statut, inventaire et RNG', () => {
    fc.assert(fc.property(fc.string(), fc.integer({ min: 1, max: 9 }), (seed, turns) => {
        const input = battle([unit('hero', 'player', { jobId: 'warrior', statuses: [{ id: 'sleep', turns }] }),
            unit('enemy', 'enemy', { boss: true, recruitable: true, shield: 20 })], { seed, rulesetVersion: 'v1.0' });
        const view = projectBattle(input, 'clearing', ['already']);
        expect(view.seed).toBe(seed);
        expect(view.rulesetVersion).toBe('v1.0');
        expect(view.rngState).toBe(input.rng.join(','));
        expect(view.actors[0]).toMatchObject({ instanceId: 'hero', jobId: 'warrior', statuses: [{ id: 'sleep', turns }] });
        expect(restoreBattle(JSON.parse(JSON.stringify(view)) as BattleState)).toEqual({ ok: true, value: input, events: [] });
    }));
});

it('[E469][E123][E147][E157][E244][E470] soumission simultanée, refus des doublons, résolution et événements sérialisables', () => {
    const view = projectBattle(battle([unit('hero', 'player', { s: { speed: 20, luck: 0 } }),
        unit('enemy', 'enemy', { hp: 1 })], { rulesetVersion: 'v1.0' }), 'clearing');
    const attack: BattleAction = { type: 'attack', actorId: 'hero', targetId: 'enemy' };
    const first = applyCombatAction(view, attack, rules);
    expect(first).toMatchObject({ ok: true, value: { phase: 'planning', round: 1, pendingActions: [attack] }, events: [] });
    if (!first.ok) throw new Error(first.error.message);
    expect(first.value.actors).toEqual(view.actors);
    expect(view.pendingActions).toEqual([]);
    expect(applyCombatAction(first.value, attack, rules)).toMatchObject({ ok: false, error: { code: 'duplicate_actor' } });
    const finish = applyCombatAction(first.value, { type: 'defend', actorId: 'enemy' }, rules);
    if (!finish.ok) throw new Error(finish.error.message);
    expect(finish.value.phase).toBe('victory');
    expect(finish.value.pendingActions).toEqual([]);
    expect(applyCombatAction(view, { ...attack, actorId: 'unknown' }, rules)).toEqual({
        ok: false, error: { code: 'invalid_actor', message: 'Acteur inconnu ou KO' }
    });
    expect(finish.events.map(e => e.type)).toEqual(['defend', 'damage', 'ko', 'victory']);
    expect(finish.value.eventIds).toEqual(finish.events.map(e => e.id));
    expect(new Set(finish.value.eventIds).size).toBe(4);
    expect(JSON.parse(JSON.stringify(finish.events))).toEqual(finish.events);
    expect(applyCombatAction(finish.value, attack, rules)).toMatchObject({ ok: false, error: { code: 'invalid_phase' } });
});

it('[E149] l’API de recrutement partage la file et restitue la recrue', () => {
    const input = battle([unit('hero', 'player'), unit('enemy', 'enemy', { hp: 10, recruitable: true })]);
    const view = projectBattle(input, 'clearing');
    const ready = applyCombatAction(view, { type: 'defend', actorId: 'enemy' }, rules);
    if (!ready.ok) throw new Error(ready.error.message);
    const outcome = tryRecruit(ready.value, { type: 'recruit', actorId: 'hero', targetId: 'enemy' }, { ...rules, tutorialRecruit: true });
    expect(outcome).toMatchObject({ ok: true, value: { phase: 'victory', combat: { recruited: [{ id: 'enemy#1' }] } },
        events: [expect.objectContaining({ type: 'defend' }), expect.objectContaining({ type: 'recruited' }), expect.objectContaining({ type: 'victory' })] });
    // Plan de contenu, § 10 : la commande recruit n'émet jamais soothed.
    expect(outcome.ok && outcome.events.some(e => e.type === 'soothed')).toBe(false);
    expect(input.recruited).toEqual([]);
});

it('[E065][E317] les six commandes publiques atteignent le réducteur', () => {
    const input = battle([unit('hero', 'player', { hp: 80, s: { speed: 30, luck: 0 } }),
        unit('enemy', 'enemy', { hp: 10, recruitable: true })]);
    const view = projectBattle(input, 'clearing');
    const ready = applyCombatAction(view, { type: 'defend', actorId: 'enemy' }, rules);
    if (!ready.ok) throw new Error(ready.error.message);
    const cases: [BattleAction, string][] = [
        [{ type: 'attack', actorId: 'hero', targetId: 'enemy' }, 'damage'],
        [{ type: 'skill', actorId: 'hero', skillId: 'fire_breath', targetIds: ['enemy'] }, 'damage'],
        [{ type: 'item', actorId: 'hero', itemId: 'healing_herb', targetId: 'hero' }, 'heal'],
        [{ type: 'defend', actorId: 'hero' }, 'defend'],
        [{ type: 'flee', actorId: 'hero' }, 'fled'],
        [{ type: 'recruit', actorId: 'hero', targetId: 'enemy' }, 'recruited']
    ];
    for (const [action, event] of cases) {
        const result = applyCombatAction(ready.value, action, { ...rules, tutorialRecruit: true });
        if (!result.ok) throw new Error(result.error.message);
        expect(result.events.some(entry => entry.type === event && entry.payload.actorId === 'hero')).toBe(true);
    }
});

it('[E380] file simultanée avec statut, compétence à plusieurs cibles et validation sous le contrat public', () => {
    const input = battle([
        unit('hero', 'player', { skills: ['burning'], s: { speed: 30 } }),
        unit('a', 'enemy', { s: { speed: 20, hp: 300 } }),
        unit('b', 'enemy', { s: { speed: 20, hp: 300 } })
    ]);
    const burning = { ...rules, skills: { ...rules.skills, burning: {
        ...rules.skills.fire_breath!, id: 'burning', target: 'all_enemies' as const, status: { id: 'burn', turns: 2 } as const
    } } };
    const projection = projectBattle(input, 'multi');
    const attempt = (targetIds: string[]) => {
        const first = applyCombatAction(projection, { type: 'skill', actorId: 'hero', skillId: 'burning', targetIds }, burning);
        if (!first.ok) throw new Error(first.error.message);
        expect(first.value.actors[0]?.currentMp).toBe(20);
        const second = applyCombatAction(first.value, { type: 'attack', actorId: 'b', targetId: 'hero' }, burning);
        if (!second.ok) throw new Error(second.error.message);
        expect(second.events).toEqual([]);
        const last = applyCombatAction(second.value, { type: 'attack', actorId: 'a', targetId: 'hero' }, burning);
        if (!last.ok) throw new Error(last.error.message);
        return last;
    };
    const successful = attempt(['b', 'a']);
    expect(successful.events.filter(e => e.type === 'status_applied').map(e => e.payload.targetId)).toEqual(['a', 'b']);
    expect(successful.events.filter(e => e.type === 'damage' && e.payload.targetId === 'hero').map(e => e.payload.actorId)).toEqual(['a', 'b']);
    expect(successful.value.actors.map(actor => actor.currentHp)).toEqual([50, 267, 267]);
    expect(successful.value.actors[0]?.currentMp).toBe(15);
    const rejected = attempt(['a', 'missing']);
    expect(rejected.events[0]).toMatchObject({ type: 'rejected', payload: { reason: 'invalid_target' } });
    expect(rejected.value.actors[0]?.currentMp).toBe(20);
    expect(rejected.value.actors.slice(1).map(actor => actor.currentHp)).toEqual([300, 300]);
});
