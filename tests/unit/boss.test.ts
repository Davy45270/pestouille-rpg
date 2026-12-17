import { buildGameData, type Scene } from '@pestouille/content';
import scene from '../../content/scenes/first_flame.json';
import world from '../../content/world/first_flame.json';
import { loadContent } from '../../scripts/load-content';
import { describe, expect, it } from 'vitest';
import { bossPhaseFor, resolveRound } from '@pestouille/engine';
import roncier from '../../content/bosses/roncier.json';
import { battle, rules, unit } from './helpers';

const boss = (hp: number) => unit('roncier', 'enemy', { hp, boss: true, s: { hp: roncier.hp, defense: 10, resistance: 10 } });

describe('phases de Roncier', () => {
    it('[E402] donnée du slice : 420 PV, non recrutable, 180 XP', () => {
        expect(roncier.hp).toBe(420);
        expect(roncier.recruitable).toBe(false);
        expect(roncier.rewards).toEqual({ xp: 180, items: ['first_flame'] });
    });
    it('[E372] A au-dessus de 65 %, B de 31 à 65 %, C à 30 % et moins (T19)', () => {
        expect(bossPhaseFor(420, 420, null)).toBe('A');
        expect(bossPhaseFor(274, 420, 'A')).toBe('A');
        expect(bossPhaseFor(273, 420, 'A')).toBe('B');
        expect(bossPhaseFor(127, 420, 'B')).toBe('B');
        expect(bossPhaseFor(126, 420, 'B')).toBe('C');
    });
    it('la phase ne redescend jamais', () => {
        expect(bossPhaseFor(400, 420, 'C')).toBe('C');
        expect(bossPhaseFor(400, 420, 'B')).toBe('B');
    });
    it('le combat émet le changement de phase', () => {
        const b = battle([unit('h', 'player', { s: { attack: 30 } }), boss(135)]);
        const r = resolveRound(b, [{ type: 'attack', actorId: 'h', targetId: 'roncier' }], rules);
        expect(r.battle.bossPhase).toBe('C');
        expect(r.events).toContainEqual({ type: 'boss_phase', actorId: 'roncier', targetId: 'roncier', reason: 'C' });
    });
    it('[E401] feu x1,5 en phase C seulement ; résistance physique en phase B (dégâts / 2)', () => {
        expect(roncier.phases.find(phase => phase.id === 'C')).toEqual({
            id: 'C', hpAbovePercent: 0, skills: ['thorn_strike', 'bramble_storm'], fireDamagePercent: 150
        });
        const breath = (hp: number) => resolveRound(battle([unit('p', 'player', { s: { magic: 30 } }), boss(hp)]),
            [{ type: 'skill', actorId: 'p', skillId: 'fire_breath', targetId: 'roncier' }], rules).events.find(e => e.type === 'damage')?.amount;
        expect(breath(400)).toBe(30); // floor((30 - 5) * 120 / 100)
        expect(breath(100)).toBe(45);
        const claw = (hp: number) => resolveRound(battle([unit('p', 'player'), boss(hp)]),
            [{ type: 'attack', actorId: 'p', targetId: 'roncier' }], rules).events.find(e => e.type === 'damage')?.amount;
        expect(claw(400)).toBe(25);
        expect(claw(200)).toBe(12);
    });
    it('contre un boss : apaiser et fuir sont refusés', () => {
        const b = battle([unit('p', 'player'), unit('l', 'player'), boss(10)]);
        const r = resolveRound(b, [{ type: 'soothe', actorId: 'p', targetId: 'roncier' }, { type: 'flee', actorId: 'l' }], rules);
        expect(r.events.filter(e => e.type === 'rejected').map(e => e.reason).sort()).toEqual(['boss', 'boss']);
    });
});

it('une compétence physique élémentaire rencontre la résistance de phase B', () => {
    const b = battle([unit('p', 'player'), boss(220)]);
    const physical = { ...rules, skills: { ...rules.skills,
        fire_breath: { ...rules.skills.fire_breath!, damageType: 'physical' as const } } };
    const result = resolveRound(b, [{ type: 'skill', actorId: 'p', targetId: 'roncier', skillId: 'fire_breath' }], physical);
    expect(result.events.find(e => e.type === 'damage')?.amount).toBe(15);
});

it('refuse les divergences entre la fiche du Roncier, la scène, le combat et les récompenses', () => {
    const bundle = loadContent('content');
    const assembler = (source: typeof roncier) => buildGameData({ ...bundle, bosses: [source] }, scene as unknown as Scene, world);
    expect(assembler(roncier).boss.unit.hp).toBe(420);
    for (const modifier of [
        (b: typeof roncier) => { b.hp++; },
        (b: typeof roncier) => { b.recruitable = true; },
        (b: typeof roncier) => { b.phases[0]!.hpAbovePercent++; },
        (b: typeof roncier) => { b.phases[1]!.hpAbovePercent--; },
        (b: typeof roncier) => { b.phases[2]!.fireDamagePercent = 120; },
        (b: typeof roncier) => { b.phases.pop(); },
        (b: typeof roncier) => { b.phases[1] = b.phases[0]!; },
        (b: typeof roncier) => { b.rewards.items[0] = 'root_key'; },
        (b: typeof roncier) => { b.rewards.xp++; },
        (b: typeof roncier) => { b.rewards.items = []; }
    ]) {
        const source = structuredClone(roncier);
        modifier(source);
        expect.soft(() => assembler(source)).toThrow(/Roncier/);
    }
});

it('la campagne applique les phases annoncées à tirages identiques', () => {
    const coup = (hp: number, feu: boolean) => {
        const cible = boss(hp);
        cible.stats.hp = 2000;
        const b = battle([unit('p', 'player', { s: { luck: 0 } }), cible], { rulesetVersion: 'v1.0' });
        const r = resolveRound(b, [feu ? { type: 'skill', actorId: 'p', skillId: 'fire_breath', targetId: 'roncier' }
            : { type: 'attack', actorId: 'p', targetId: 'roncier' }], rules);
        return r.events.find(e => e.type === 'damage')!.amount!;
    };
    expect.soft(coup(1000, false)).toBe(Math.floor(coup(2000, false) / 2));
    expect.soft(coup(600, true)).toBe(235); // floor(160 × 0,98 × 1,5)
    expect(coup(600, false)).toBe(coup(2000, false));
    expect(coup(1000, true)).toBe(coup(2000, true));
});
