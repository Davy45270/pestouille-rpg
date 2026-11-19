// Les 25 scénarios P0 de tests/acceptance.json, prouvés un par un par l'API publique du moteur, en règles v1.0
// (les règles de la spec). Chaque oracle vient du texte de la spec (docs/03_regles_algorithmes) et non du code :
// quand la spec ne fixe pas une valeur (chance de critique, part de la garde), le test compare deux combats
// identiques à un seul paramètre près au lieu de recopier la formule du moteur.
import { readFileSync } from 'node:fs';
import fc from 'fast-check';
import {
    createBattle, evolveCreature, newGame, recruitChance, replayGame, resolveRound, rollPercent, startReplayLog,
    stateHash, step, type Battle, type BattleEvent, type Command, type EvolutionSpecies, type EvolutionState, type Rules,
    type Stats, type Unit
} from '@pestouille/engine';
import { describe, expect, it } from 'vitest';
import { stats, unit } from './helpers';
import { data, playSlice } from './slice-bot';

const rules: Rules = {
    skills: {
        flame: { id: 'flame', mpCost: 5, power: 120, kind: 'damage', element: 'fire', target: 'enemy' },
        quake: { id: 'quake', mpCost: 0, power: 9999, kind: 'damage', element: 'neutral', target: 'all_enemies', damageType: 'physical' },
        mend: { id: 'mend', mpCost: 4, power: 40, kind: 'heal', element: 'light', target: 'ally' }
    },
    items: { healing_herb: { id: 'healing_herb', heal: 30 }, lure: { id: 'lure', heal: 1, recruitBonus: 10 } }
};
const v1 = (units: Unit[], seed = 'scenario', inventory: Record<string, number> = { healing_herb: 1 }): Battle =>
    createBattle({ seed, rulesetVersion: 'v1.0', units, inventory });
const round = (b: Battle, commands: Command[], r: Rules = rules) => resolveRound(b, commands, r);
const ofType = (events: readonly BattleEvent[], type: string) => events.filter(e => e.type === type);
const hpOf = (b: Battle, id: string) => b.units.find(u => u.id === id)?.hp;
const hero = (over: Partial<Unit> & { s?: Partial<Stats> } = {}) => unit('hero', 'player', over);
const foe = (over: Partial<Unit> & { s?: Partial<Stats> } = {}) => unit('foe', 'enemy', over);
const attack = (actorId = 'hero', targetId = 'foe'): Command => ({ type: 'attack', actorId, targetId });
/** Première graine dont le combat satisfait la condition (recherche bornée et déterministe). */
const seedWhere = (make: (seed: string) => Battle, ok: (b: Battle) => boolean): Battle => {
    for (let i = 0; i < 500; i++) { const b = make(`graine-${i}`); if (ok(b)) return b; }
    throw new Error('aucune graine ne convient');
};

// Le sens de chaque scénario, recopié de la spec : si le catalogue change, le test qui le prouve doit être relu.
const MEANING: Record<number, string> = {
    1: 'Deux replays même seed et actions produisent même hash', 2: 'Ordre par vitesse puis ID stable',
    3: 'Dégâts bornés, pas de HP négatif', 4: 'Critique reproductible', 5: 'Défense réduit dégâts',
    6: 'Résistance élémentaire appliquée', 7: 'Faiblesse élémentaire appliquée', 8: 'Acteur KO ne joue pas',
    9: 'Défaite tous actifs KO', 10: 'Victoire ennemis tous KO', 11: 'Fuite interdite boss', 12: 'Fuite RNG déterministe',
    13: 'Statut poison tick unique', 14: 'Sommeil bloque action', 15: 'Soins plafonnés au maximum',
    16: 'MP insuffisant rejette compétence', 17: 'Objet absent rejette action', 18: 'Cible invalide rejette action',
    19: 'Boss non recrutables', 20: 'Chance bornée 5–85', 21: 'Échec consomme objet', 22: 'Succès ajoute instance unique',
    23: 'Recrutement respecte capacité réserve', 24: 'Prérequis niveau vérifié', 25: 'Affinité requise vérifiée'
};

it('[E243] le catalogue porte, pour chaque P0, le sens que ces tests prouvent', () => {
    const { scenarios } = JSON.parse(readFileSync('tests/acceptance.json', 'utf8')) as
        { scenarios: { scenario: number; priority: string; givenWhenThen: string }[] };
    expect(Object.fromEntries(scenarios.filter(s => s.priority === 'P0').map(s => [s.scenario, s.givenWhenThen]))).toEqual(
        Object.fromEntries(Object.entries(MEANING).map(([n, text]) => [Number(n), text])));
});

describe('RNG', () => {
    it('scénario 1 — deux rejeux de la même graine et des mêmes actions donnent la même empreinte [E417]', () => {
        const { actions } = playSlice('graine-1');
        expect(actions.length).toBeGreaterThan(30);
        const replay = () => {
            const initial = newGame(data, 'graine-1');
            return replayGame(initial, data, { ...startReplayLog(initial), actions });
        };
        const first = replay(), second = replay();
        expect(second.hash).toBe(first.hash);
        expect(second.state).toEqual(first.state);
        expect(second.events).toEqual(first.events);
        // L'empreinte est celle de l'état atteint pas à pas, et elle distingue un autre parcours.
        const stepped = actions.reduce((state, action) => step(state, data, action).state, newGame(data, 'graine-1'));
        expect(stateHash(stepped)).toBe(first.hash);
        const shorter = newGame(data, 'graine-1');
        expect(replayGame(shorter, data, { ...startReplayLog(shorter), actions: actions.slice(0, -1) }).hash).not.toBe(first.hash);
    });
});

describe('BATTLE', () => {
    it('scénario 2 — ordre par vitesse décroissante, puis identifiant, quel que soit l’ordre de soumission [E418]', () => {
        const actor = fc.record({ id: fc.stringMatching(/^[a-z]{1,3}$/), speed: fc.integer({ min: 0, max: 5 }) });
        fc.assert(fc.property(fc.uniqueArray(actor, { minLength: 2, maxLength: 7, selector: a => a.id }), fc.integer(), (actors, salt) => {
            const units = actors.map((a, i) => unit(a.id, i % 2 ? 'enemy' : 'player', { s: { speed: a.speed } }));
            const submitted = [...actors].sort((x, y) => ((x.id.charCodeAt(0) * 31 + salt) % 7) - ((y.id.charCodeAt(0) * 31 + salt) % 7));
            const { events } = round(v1(units), submitted.map(a => ({ type: 'telegraph', actorId: a.id, skillId: 'flame' })));
            const expected = [...actors].sort((x, y) => y.speed - x.speed || (x.id < y.id ? -1 : x.id > y.id ? 1 : 0)).map(a => a.id);
            expect(ofType(events, 'telegraph').map(e => e.actorId)).toEqual(expected);
        }), { numRuns: 200 });
    });

    it('scénario 3 — dégâts bornés entre 1 et 9999, jamais de PV négatifs [E419]', () => {
        const stat = fc.integer({ min: 0, max: 9999 });
        fc.assert(fc.property(stat, stat, fc.integer({ min: 1, max: 9999 }), fc.string(), (atk, def, hp, seed) => {
            const target = foe({ s: { hp: 9999, defense: def }, hp });
            const { battle, events } = round(v1([hero({ s: { attack: atk, luck: 100 } }), target], seed), [attack()]);
            const [hit] = ofType(events, 'damage');
            expect(hit?.amount).toBeGreaterThanOrEqual(1);
            expect(hit?.amount).toBeLessThanOrEqual(9999);
            expect(hpOf(battle, 'foe')).toBeGreaterThanOrEqual(0);
            expect(hpOf(battle, 'foe')).toBe(Math.max(0, hp - hit!.amount!));
        }), { numRuns: 300 });
        // Plafond : une frappe énorme sur une cible plus robuste que le plafond ne retire que 9999 PV.
        const huge = round(v1([hero({ s: { attack: 9999, luck: 100 } }), foe({ s: { hp: 20000, defense: 0 } })]), [attack()]);
        expect(ofType(huge.events, 'damage')[0]?.amount).toBe(9999);
        expect(hpOf(huge.battle, 'foe')).toBe(20000 - 9999);
        // Plancher : une frappe nulle retire tout de même un point.
        const tiny = round(v1([hero({ s: { attack: 0, luck: 0 } }), foe({ s: { hp: 9999, defense: 9999 } })]), [attack()]);
        expect(ofType(tiny.events, 'damage')[0]?.amount).toBe(1);
    });

    it('scénario 4 — un critique est reproductible et vaut 1,5 fois le coup normal [E420]', () => {
        // Base physique de la spec : floor(100 × (200+20) / (20+20)) = 550 ; variance 95–105 %.
        const make = (seed: string) => v1([hero({ s: { attack: 200, luck: 50 } }), foe({ s: { hp: 9999, defense: 20 } })], seed);
        const hit = (b: Battle) => ofType(round(b, [attack()]).events, 'damage')[0]?.amount ?? 0;
        const normal = (d: number) => d >= Math.floor(550 * 0.95) && d <= Math.floor(550 * 1.05);
        const critical = (d: number) => d >= Math.floor(550 * 1.5 * 0.95) && d <= Math.floor(550 * 1.5 * 1.05);
        const seen = { normal: 0, critical: 0 };
        for (let i = 0; i < 200; i++) {
            const b = make(`critique-${i}`);
            const d = hit(b);
            expect(hit(make(`critique-${i}`)), `graine critique-${i}`).toBe(d);
            expect(round(b, [attack()])).toEqual(round(make(`critique-${i}`), [attack()]));
            expect(normal(d) || critical(d), `${d} hors des deux plages`).toBe(true);
            if (critical(d)) seen.critical++; else seen.normal++;
        }
        expect(seen.critical).toBeGreaterThan(0);
        expect(seen.normal).toBeGreaterThan(0);
    });

    it('scénario 5 — la défense réduit les dégâts, la statistique comme la garde [E421]', () => {
        for (let i = 0; i < 50; i++) {
            const seed = `defense-${i}`;
            const at = (defense: number) => ofType(round(v1([hero({ s: { attack: 300, luck: 0 } }),
                foe({ s: { hp: 9999, defense } })], seed), [attack()]).events, 'damage')[0]!.amount!;
            // Même tirage : les dégâts suivent la base floor(100 × 320 / (def+20)), à l'arrondi près.
            const low = at(20), high = at(140);
            expect(high).toBeLessThan(low);
            expect(Math.abs(high - low * Math.floor(32000 / 160) / Math.floor(32000 / 40))).toBeLessThanOrEqual(2);
            // La garde, appliquée avant les PV, réduit la même frappe.
            const b = v1([hero({ s: { attack: 300, luck: 0, speed: 5 } }), foe({ s: { hp: 9999, defense: 20, speed: 9 } })], seed);
            const guarded = ofType(round(b, [attack(), { type: 'defend', actorId: 'foe' }]).events, 'damage')[0]!.amount!;
            expect(guarded).toBeLessThan(low);
            expect(guarded).toBeGreaterThan(0);
        }
    });

    const elemental = (response: 'resistant' | 'neutral' | 'weak', seed: string) => ofType(round(v1([
        hero({ s: { magic: 300, luck: 0 }, mp: 20 }), foe({ s: { hp: 9999, resistance: 20 }, elements: { fire: response } })
    ], seed), [{ type: 'skill', actorId: 'hero', skillId: 'flame', targetId: 'foe' }]).events, 'damage')[0]!.amount!;

    it('scénario 6 — une résistance élémentaire divise par deux (500/1000) [E422]', () => {
        for (let i = 0; i < 50; i++) {
            const neutral = elemental('neutral', `element-${i}`), resistant = elemental('resistant', `element-${i}`);
            expect(resistant).toBeLessThan(neutral);
            expect(Math.abs(resistant - neutral * 500 / 1000)).toBeLessThanOrEqual(1);
        }
    });

    it('scénario 7 — une faiblesse élémentaire multiplie par 1,5 (1500/1000) [E423]', () => {
        for (let i = 0; i < 50; i++) {
            const neutral = elemental('neutral', `element-${i}`), weak = elemental('weak', `element-${i}`);
            expect(weak).toBeGreaterThan(neutral);
            expect(Math.abs(weak - neutral * 1500 / 1000)).toBeLessThanOrEqual(1.5);
        }
    });

    it('scénario 8 — un acteur mis KO avant son action ne joue pas [E424]', () => {
        const b = v1([hero({ s: { speed: 50, attack: 500, luck: 0 }, hp: 100 }), foe({ s: { speed: 1, attack: 500 }, hp: 1 }), unit('other', 'enemy', { s: { speed: 0 } })]);
        const { battle, events } = round(b, [attack('foe', 'hero'), attack('hero', 'foe')]);
        expect(hpOf(battle, 'foe')).toBe(0);
        expect(ofType(events, 'skipped')).toEqual([{ type: 'skipped', actorId: 'foe' }]);
        expect(events.filter(e => e.actorId === 'foe' && e.type === 'damage')).toEqual([]);
        expect(hpOf(battle, 'hero')).toBe(100);
    });

    it('scénario 9 — la défaite tombe quand tous les actifs sont KO, pas avant [E425]', () => {
        const units = [unit('a', 'player', { hp: 1 }), unit('b', 'player', { hp: 1 }), foe({ s: { attack: 999, speed: 99 } })];
        const one = round(v1(units), [attack('foe', 'a')]);
        expect(hpOf(one.battle, 'a')).toBe(0);
        expect(one.battle.outcome).toBe('ongoing');
        const both = round(one.battle, [attack('foe', 'b')]);
        expect(both.battle.outcome).toBe('defeat');
        expect(ofType(both.events, 'defeat')).toHaveLength(1);
        const wipe = round(v1(units), [{ type: 'skill', actorId: 'foe', skillId: 'quake', targetId: 'a' }]);
        expect(wipe.battle.outcome).toBe('defeat');
    });

    it('scénario 10 — la victoire tombe quand tous les ennemis sont KO, pas avant [E426]', () => {
        const units = [hero({ s: { attack: 999, speed: 99 } }), unit('x', 'enemy', { hp: 1 }), unit('y', 'enemy', { hp: 1 })];
        const one = round(v1(units), [attack('hero', 'x')]);
        expect(one.battle.outcome).toBe('ongoing');
        const both = round(one.battle, [attack('hero', 'y')]);
        expect(both.battle.outcome).toBe('victory');
        expect(round(both.battle, [attack('hero', 'y')]).events).toEqual([{ type: 'rejected', reason: 'battle_over' }]);
    });

    it('scénario 11 — la fuite est interdite contre un boss, sans tirage [E427]', () => {
        const b = v1([hero({ s: { speed: 999 } }), foe({ boss: true, s: { speed: 0 } })]);
        const { battle, events } = round(b, [{ type: 'flee', actorId: 'hero' }]);
        expect(events[0]).toMatchObject({ type: 'rejected', actorId: 'hero', reason: 'boss' });
        expect(battle.outcome).toBe('ongoing');
        expect(battle.rng).toEqual(b.rng);
        // Le même combat sans boss permet de fuir.
        const free = v1([hero({ s: { speed: 999 } }), foe({ s: { speed: 0 } })]);
        expect(ofType(round(free, [{ type: 'flee', actorId: 'hero' }]).events, 'fled')).toHaveLength(1);
    });

    it('scénario 12 — la fuite consomme un seul tirage et suit clamp(20, 95, 50 + 2 × écart de vitesse) [E428]', () => {
        const speed = fc.integer({ min: 0, max: 60 });
        fc.assert(fc.property(speed, speed, speed, fc.string(), (p1, p2, e, seed) => {
            const b = v1([unit('a', 'player', { s: { speed: p1 } }), unit('b', 'player', { s: { speed: p2 } }), foe({ s: { speed: e } })], seed);
            const flee: Command[] = [{ type: 'flee', actorId: 'a' }];
            const result = round(b, flee);
            expect(round(b, flee)).toEqual(result);
            const [roll, after] = rollPercent(b.rng);
            expect(result.battle.rng).toEqual(after);
            const chance = Math.min(95, Math.max(20, 50 + ((p1 + p2) / 2 - e) * 2));
            expect(result.battle.outcome).toBe(roll < chance ? 'escaped' : 'ongoing');
        }), { numRuns: 300 });
    });

    it('scénario 13 — le poison ne frappe qu’une fois par round, que l’empoisonné agisse ou non [E429]', () => {
        const poisoned = (statuses: NonNullable<Unit['statuses']>) => hero({ s: { hp: 100, speed: 5 }, statuses });
        for (const statuses of [[{ id: 'poison', turns: 3 }], [{ id: 'poison', turns: 3 }, { id: 'poison', turns: 2 }]]) {
            const b = v1([poisoned(statuses), foe({ s: { hp: 9999, speed: 1 } })]);
            for (const commands of [[attack()], [], [attack(), attack('foe', 'foe')]]) {
                const { battle, events } = round(b, commands);
                const ticks = events.filter(e => e.actorId === 'poison');
                expect(ticks, JSON.stringify(commands)).toHaveLength(1);
                expect(ticks[0]).toMatchObject({ type: 'damage', targetId: 'hero' });
                expect(battle.units.find(u => u.id === 'hero')?.statuses).toEqual([{ id: 'poison', turns: 2 }]);
            }
        }
        const second = round(round(v1([poisoned([{ id: 'poison', turns: 2 }]), foe()]), []).battle, []);
        expect(second.events.filter(e => e.actorId === 'poison')).toHaveLength(1);
        expect(second.battle.units.find(u => u.id === 'hero')?.statuses ?? []).toEqual([]);
    });

    it('scénario 14 — le sommeil bloque l’action tant que son compteur dure [E430]', () => {
        const b = v1([hero({ statuses: [{ id: 'sleep', turns: 1 }], s: { attack: 50 } }), foe({ s: { hp: 9999 } })]);
        const asleep = round(b, [attack()]);
        expect(ofType(asleep.events, 'status_blocked')).toEqual([{ type: 'status_blocked', actorId: 'hero' }]);
        expect(ofType(asleep.events, 'damage')).toEqual([]);
        expect(hpOf(asleep.battle, 'foe')).toBe(9999);
        const awake = round(asleep.battle, [attack()]);
        expect(ofType(awake.events, 'damage')[0]).toMatchObject({ actorId: 'hero', targetId: 'foe' });
    });

    it('scénario 15 — les soins s’arrêtent au maximum de PV [E431]', () => {
        const wounded = (hp: number) => v1([hero({ hp, mp: 20, s: { hp: 100 } }), foe()]);
        const skill = round(wounded(95), [{ type: 'skill', actorId: 'hero', skillId: 'mend', targetId: 'hero' }]);
        expect(hpOf(skill.battle, 'hero')).toBe(100);
        expect(ofType(skill.events, 'heal')[0]?.amount).toBe(5);
        const item = round(wounded(90), [{ type: 'item', actorId: 'hero', itemId: 'healing_herb', targetId: 'hero' }]);
        expect(hpOf(item.battle, 'hero')).toBe(100);
        expect(ofType(item.events, 'heal')[0]?.amount).toBe(10);
        const full = round(wounded(100), [{ type: 'skill', actorId: 'hero', skillId: 'mend', targetId: 'hero' }]);
        expect(hpOf(full.battle, 'hero')).toBe(100);
    });

    it('scénario 16 — sans assez de PM, la compétence est refusée sans rien dépenser [E432]', () => {
        const b = v1([hero({ mp: 4, s: { magic: 300 } }), foe({ s: { hp: 9999 } })]);
        const { battle, events } = round(b, [{ type: 'skill', actorId: 'hero', skillId: 'flame', targetId: 'foe' }]);
        expect(events[0]).toMatchObject({ type: 'rejected', actorId: 'hero', reason: 'no_mp' });
        expect(battle.units.find(u => u.id === 'hero')?.mp).toBe(4);
        expect(hpOf(battle, 'foe')).toBe(9999);
        expect(battle.rng).toEqual(b.rng);
        const enough = round(v1([hero({ mp: 5, s: { magic: 300 } }), foe({ s: { hp: 9999 } })]),
            [{ type: 'skill', actorId: 'hero', skillId: 'flame', targetId: 'foe' }]);
        expect(enough.battle.units.find(u => u.id === 'hero')?.mp).toBe(0);
    });

    it('scénario 17 — un objet absent de l’inventaire rejette l’action [E433]', () => {
        for (const inventory of [{}, { healing_herb: 0 }]) {
            const b = v1([hero({ hp: 10 }), foe()], 'objet', inventory);
            const { battle, events } = round(b, [{ type: 'item', actorId: 'hero', itemId: 'healing_herb', targetId: 'hero' }]);
            expect(events[0]).toMatchObject({ type: 'rejected', actorId: 'hero', reason: 'no_item' });
            expect(hpOf(battle, 'hero')).toBe(10);
            expect(battle.inventory).toEqual(inventory);
        }
        const unknown = round(v1([hero({ hp: 10 }), foe()]), [{ type: 'item', actorId: 'hero', itemId: 'elixir', targetId: 'hero' }]);
        expect(unknown.events[0]).toMatchObject({ type: 'rejected', reason: 'no_item' });
    });

    it('scénario 18 — une cible invalide rejette l’action sans dépense [E434]', () => {
        const b = v1([hero({ hp: 50, mp: 20 }), unit('ally', 'player', { hp: 50 }), foe({ hp: 50 })]);
        for (const command of [attack('hero', 'ally'), attack('hero', 'personne'),
            { type: 'skill', actorId: 'hero', skillId: 'mend', targetId: 'foe' },
            { type: 'skill', actorId: 'hero', skillId: 'flame', targetId: 'ally' },
            { type: 'item', actorId: 'hero', itemId: 'healing_herb', targetId: 'foe' }] satisfies Command[]) {
            const { battle, events } = round(b, [command]);
            expect(events[0], JSON.stringify(command)).toMatchObject({ type: 'rejected', actorId: 'hero', reason: 'invalid_target' });
            expect(battle.units.map(u => [u.id, u.hp, u.mp])).toEqual(b.units.map(u => [u.id, u.hp, u.mp]));
            expect(battle.inventory).toEqual(b.inventory);
        }
    });
});

describe('RECRUIT', () => {
    const recruit = (itemId?: string): Command => ({ type: 'recruit', actorId: 'hero', targetId: 'foe', ...(itemId ? { itemId } : {}) });

    it('scénario 19 — un boss n’est jamais recrutable, même marqué recrutable [E435]', () => {
        for (const recruitable of [true, false]) {
            const b = v1([hero(), foe({ boss: true, recruitable, hp: 1, affinity: 100, baseChance: 100 })], 'boss', { lure: 1 });
            const { battle, events } = round(b, [recruit('lure')]);
            expect(events[0]).toMatchObject({ type: 'rejected', reason: 'boss' });
            expect(battle.recruited).toEqual([]);
            expect(battle.units.map(u => u.id)).toEqual(['hero', 'foe']);
            expect(battle.inventory).toEqual({ lure: 1 });
            expect(battle.rng).toEqual(b.rng);
        }
    });

    it('scénario 20 — la chance de recrutement reste entre 5 et 85 [E436]', () => {
        const level = fc.integer({ min: 1, max: 99 });
        fc.assert(fc.property(fc.integer({ min: -200, max: 300 }), fc.integer({ min: -200, max: 200 }), fc.integer({ min: 0, max: 100 }),
            fc.integer({ min: 0, max: 100 }), level, level, (baseChance, affinity, bonus, hp, actorLevel, targetLevel) => {
                const chance = recruitChance(hero({ level: actorLevel }), foe({ baseChance, affinity, hp, s: { hp: 100 }, level: targetLevel }), bonus);
                expect(chance).toBeGreaterThanOrEqual(5);
                expect(chance).toBeLessThanOrEqual(85);
            }), { numRuns: 500 });
        expect(recruitChance(hero(), foe({ baseChance: 300, affinity: 100 }), 50)).toBe(85);
        expect(recruitChance(hero(), foe({ baseChance: -100, affinity: -100 }), 0)).toBe(5);
        // Entre les bornes : baseChance + floor((100 − PV%) / 5) + affinité + objet, à niveaux égaux.
        expect(recruitChance(hero(), foe({ baseChance: 20, affinity: 5, hp: 40, s: { hp: 100 } }), 10)).toBe(20 + 12 + 5 + 10);
    });

    it('scénario 21 — un échec consomme l’objet, pas la créature [E437]', () => {
        const b = seedWhere(seed => v1([hero(), foe({ recruitable: true, baseChance: 0, affinity: -50 })], seed, { lure: 2 }),
            battle => rollPercent(battle.rng)[0] >= 5);
        const { battle, events } = round(b, [recruit('lure')]);
        expect(events[0]).toMatchObject({ type: 'soothe_failed', actorId: 'hero', targetId: 'foe' });
        expect(battle.inventory).toEqual({ lure: 1 });
        expect(battle.units.find(u => u.id === 'foe')).toEqual(b.units.find(u => u.id === 'foe'));
        expect(battle.recruited).toEqual([]);
    });

    it('scénario 22 — un succès retire la cible et crée une instance d’identifiant unique [E438]', () => {
        const target = (id: string) => unit(id, 'enemy', { definitionId: 'mossling', recruitable: true, baseChance: 100 });
        const b = seedWhere(seed => v1([hero(), target('foe'), target('mossling#1'), target('other')], seed), battle => {
            const [first, rng] = rollPercent(battle.rng);
            return first < 85 && rollPercent(rng)[0] < 85;
        });
        const reserveIds = ['mossling#2'];
        const first = round(b, [recruit()], { ...rules, reserveIds });
        // Plan de contenu, § 10 : recruit émet recruited, jamais soothed.
        expect(first.events[0]).toMatchObject({ type: 'recruited', targetId: 'foe' });
        expect(first.events.some(e => e.type === 'soothed')).toBe(false);
        expect(first.battle.units.map(u => u.id)).toEqual(['hero', 'mossling#1', 'other']);
        const second = round(first.battle, [{ type: 'recruit', actorId: 'hero', targetId: 'other' }], { ...rules, reserveIds });
        const ids = second.battle.recruited.map(u => u.id);
        expect(ids).toHaveLength(2);
        expect(new Set([...ids, ...second.battle.units.map(u => u.id), ...reserveIds]).size).toBe(ids.length + second.battle.units.length + reserveIds.length);
        expect(second.battle.recruited.every(u => u.team === 'player' && u.definitionId === 'mossling')).toBe(true);
    });

    it('scénario 23 — le recrutement respecte la capacité de la réserve [E439]', () => {
        const b = seedWhere(seed => v1([hero(), foe({ recruitable: true, baseChance: 100 })], seed, { lure: 1 }),
            battle => rollPercent(battle.rng)[0] < 85);
        const ids = (n: number) => Array.from({ length: n }, (_, i) => `creature#${i}`);
        const full = round(b, [recruit('lure')], { ...rules, reserveCapacity: 3, reserveIds: ids(3) });
        expect(full.events[0]).toMatchObject({ type: 'rejected', reason: 'reserve_full' });
        expect(full.battle.recruited).toEqual([]);
        expect(full.battle.inventory).toEqual({ lure: 1 });
        expect(full.battle.rng).toEqual(b.rng);
        expect(round(b, [recruit('lure')], { ...rules, reserveCapacity: 3, reserveIds: ids(2) }).battle.recruited).toHaveLength(1);
        // Capacité par défaut : trente places.
        expect(round(b, [recruit()], { ...rules, reserveIds: ids(30) }).events[0]).toMatchObject({ reason: 'reserve_full' });
        expect(round(b, [recruit()], { ...rules, reserveIds: ids(29) }).battle.recruited).toHaveLength(1);
    });
});

describe('EVOLVE', () => {
    // L'espèce et sa branche viennent du contenu : Moussin → Gardebosquet, niveau 13 et affinité 55.
    const creature = (id: string) => JSON.parse(readFileSync(`content/creatures/${id}.json`, 'utf8')) as
        { baseStats: Stats; evolutions: { targetId: string; minLevel: number; minAffinity: number }[] };
    const growth = (s: Stats): Stats => Object.fromEntries(Object.entries(s).map(([k, v]) => [k, Math.floor(v / 10)])) as unknown as Stats;
    const species: Record<string, EvolutionSpecies> = Object.fromEntries(['mossling', 'groveguard'].map(id => {
        const c = creature(id);
        return [id, { baseStats: c.baseStats, growth: growth(c.baseStats), evolutions: c.evolutions }];
    }));
    const branch = species['mossling']!.evolutions[0]!;
    const state = (level: number, affinity: number): EvolutionState => ({
        actor: { instanceId: 'mossling#1', definitionId: 'mossling', team: 'player', level, stats: stats(), currentHp: 50, currentMp: 10, statuses: [] },
        affinity, flags: [], inventory: {}, history: []
    });

    it('scénario 24 — l’évolution exige le niveau de la branche [E440]', () => {
        expect(branch).toMatchObject({ targetId: 'groveguard', minLevel: 13, minAffinity: 55 });
        const low = state(12, 100);
        const before = structuredClone(low);
        expect(evolveCreature(low, 'groveguard', species)).toMatchObject({ ok: false, error: { code: 'low_level' } });
        expect(low).toEqual(before);
        const ok = evolveCreature(state(13, 100), 'groveguard', species);
        expect(ok.ok && ok.value.actor.definitionId).toBe('groveguard');
    });

    it('scénario 25 — l’évolution exige l’affinité de la branche [E441]', () => {
        const low = state(50, 54);
        const before = structuredClone(low);
        expect(evolveCreature(low, 'groveguard', species)).toMatchObject({ ok: false, error: { code: 'low_affinity' } });
        expect(low).toEqual(before);
        const ok = evolveCreature(state(50, 55), 'groveguard', species);
        expect(ok.ok && ok.value.history).toEqual([{ from: 'mossling', to: 'groveguard', level: 50 }]);
    });
});
