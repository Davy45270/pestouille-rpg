import { describe, expect, it } from 'vitest';
import { canSoothe, rollPercent, resolveRound, sootheChance, type Battle } from '@pestouille/engine';
import { battle, rules, unit } from './helpers';

const moss = (hp: number, over = {}) => unit('mossling', 'enemy', { hp, recruitable: true, s: { hp: 100 }, ...over });
const soothe = (b: Battle, tutorial = false) =>
    resolveRound(b, [{ type: 'soothe', actorId: 'pestouille', targetId: 'mossling' }], { ...rules, tutorialRecruit: tutorial });

describe('conditions', () => {
    it('[E359] T06 cible à 31 % : refus, aucun tirage', () => {
        const b = battle([unit('pestouille', 'player'), moss(31), unit('other', 'enemy')]);
        expect(canSoothe(b.units[1]!)).toEqual({ ok: false, reason: 'too_healthy' });
        const r = soothe(b);
        expect(r.events).toContainEqual(expect.objectContaining({ type: 'rejected', reason: 'too_healthy' }));
        expect(r.battle.rng).toEqual(b.rng);
    });
    it('[E326][E360] T07 cible à 30 % : tentative, exactement un tirage', () => {
        const b = battle([unit('pestouille', 'player'), moss(30), unit('other', 'enemy')]);
        expect(canSoothe(b.units[1]!)).toEqual({ ok: true });
        const r = soothe(b);
        expect(r.events.some(e => e.type === 'soothed' || e.type === 'soothe_failed')).toBe(true);
        expect(r.battle.rng).toEqual(rollPercent(b.rng)[1]);
    });
    it('[E061][E328][E361] T08 boss : jamais recrutable', () => {
        expect(canSoothe(unit('roncier', 'enemy', { hp: 1, recruitable: true, boss: true }))).toEqual({ ok: false, reason: 'boss' });
    });
    it('non recrutable ou KO : refus', () => {
        expect(canSoothe(unit('x', 'enemy', { hp: 1 }))).toEqual({ ok: false, reason: 'not_recruitable' });
        expect(canSoothe(unit('x', 'enemy', { hp: 0, recruitable: true }))).toEqual({ ok: false, reason: 'ko' });
    });
    it('[E325] chance : 35 % + affinité, plafond 90 %', () => {
        expect(sootheChance(moss(10))).toBe(35);
        expect(sootheChance(moss(10, { affinity: 20 }))).toBe(55);
        expect(sootheChance(moss(10, { affinity: 80 }))).toBe(90);
    });
});

describe('issue', () => {
    it('[E327][E362] T09 tutoriel : succès garanti une seule fois, puis chance normale', () => {
        const units = [unit('pestouille', 'player'), moss(10, { affinity: -35 }), unit('other', 'enemy')];
        const input = battle(units);
        const first = soothe(input, true);
        expect(first.battle.rng).toEqual(rollPercent(input.rng)[1]);
        expect(first.events).toContainEqual(expect.objectContaining({ type: 'soothed', targetId: 'mossling' }));
        expect(first.events).toContainEqual({ type: 'recruited', actorId: 'pestouille', targetId: 'mossling' });
        expect(first.battle.tutorialRecruitDone).toBe(true);
        // affinité -35 : chance 0 ; hors tutoriel l'échec est certain
        const again = soothe(battle(units, { tutorialRecruitDone: true }), true);
        expect(again.events).toContainEqual(expect.objectContaining({ type: 'soothe_failed' }));
    });
    it('succès : la créature quitte le combat, entre en réserve avec un identifiant unique', () => {
        const units = [unit('pestouille', 'player'), unit('lila', 'player'), moss(10, { affinity: 80 }),
            unit('mossling2', 'enemy', { definitionId: 'mossling', hp: 10, recruitable: true, affinity: 80, s: { hp: 100 } }), unit('other', 'enemy')];
        let b = battle(units);
        for (const target of ['mossling', 'mossling2']) {
            let tries = 0;
            while (b.units.some(u => u.id === target) && tries++ < 20) {
                b = resolveRound(b, [{ type: 'soothe', actorId: 'pestouille', targetId: target }], rules).battle;
            }
        }
        expect(b.recruited.map(u => u.id)).toEqual(['mossling#1', 'mossling#2']);
        expect(b.units.map(u => u.id)).toEqual(['pestouille', 'lila', 'other']);
    });
    it('cible recrutée plus tôt dans le round : annulé sans tirage', () => {
        const b = battle([unit('pestouille', 'player', { s: { speed: 20 } }), unit('lila', 'player'), moss(10), unit('other', 'enemy')]);
        const r = resolveRound(b, [{ type: 'soothe', actorId: 'pestouille', targetId: 'mossling' },
            { type: 'soothe', actorId: 'lila', targetId: 'mossling' }], { ...rules, tutorialRecruit: true });
        expect(r.events).toContainEqual(expect.objectContaining({ type: 'cancelled', actorId: 'lila' }));
        expect(r.battle.recruitCount).toBe(1);
    });
});

it('[E324][E382] en slice, seuls les ennemis vivants et recrutables jusqu’à 30 % donnent un tirage', () => {
    const hero = unit('pestouille', 'player');
    const b = battle([hero, moss(30), unit('other', 'enemy')]);
    expect(soothe(b).battle.rng).toEqual(rollPercent(b.rng)[1]);
    for (const target of [moss(31), moss(0), moss(20, { recruitable: false })]) {
        const state = battle([hero, target, unit('other', 'enemy')]);
        const result = soothe(state);
        expect(result.battle.rng).toEqual(state.rng);
        expect(result.battle.recruited).toEqual([]);
    }
});

it('[E325] la chance d’apaisement est appliquée au tirage et aux seuils exacts', () => {
    for (const [affinity, word, event] of [
        [0, 3158517242, 'soothed'], [0, 3730255309, 'soothe_failed'],
        [0, 4, 'soothe_failed'], [20, 4, 'soothed'],
        [100, 3449114438, 'soothed'], [100, 3719743066, 'soothe_failed']
    ] as const) {
        const input = battle([unit('pestouille', 'player'), moss(30, { affinity }), unit('other', 'enemy')]);
        const result = soothe({ ...input, rng: [1, word, 1, 1] });
        expect(result.events[0]?.type).toBe(event);
    }
});
