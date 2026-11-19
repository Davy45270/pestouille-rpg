import fc from 'fast-check';
import { expect, it } from 'vitest';
import {
    createBattle, nextU32, recruitChance, reduceCombat, resolveRound, rollPercent, stateHash,
    type Battle, type Command, type RulesetVersion, type StatusId
} from '@pestouille/engine';
import { battle, rules, unit } from './helpers';

const attack: Command = { type: 'attack', actorId: 'hero', targetId: 'enemy' };
const fire: Command = { type: 'skill', actorId: 'hero', targetId: 'enemy', skillId: 'fire_breath' };
const guard: Command = { type: 'defend', actorId: 'enemy' };
const flee: Command = { type: 'flee', actorId: 'hero' };
const recruit: Command = { type: 'recruit', actorId: 'hero', targetId: 'enemy', itemId: 'healing_herb' };
const v1 = (hero = unit('hero', 'player', { s: { luck: 0 } }), enemy = unit('enemy', 'enemy', { s: { hp: 20000 } })): Battle =>
    ({ ...battle([hero, enemy], { rulesetVersion: 'v1.0' }), rng: [1, 1, 1, 1] });

const damage = (b: Battle, action: Command) => {
    const result = resolveRound(b, [action], rules);
    return result.events.find(e => e.type === 'damage')?.amount;
};

it('[E472][E126][E161][E162][E165][E473] applique les bases physique et magique et la variance du PRNG', () => {
    const b = v1(undefined, unit('enemy', 'enemy', { s: { hp: 20000, defense: 10, resistance: 20 } }));
    // Le mot du deuxième tirage vaut 5760, soit une variance de 102 %.
    expect(damage(b, attack)).toBe(169);
    expect(damage(b, fire)).toBe(122);
    expect(b.rng).toEqual([1, 1, 1, 1]);
    expect(resolveRound(b, [attack], rules).battle.rng).toEqual(nextU32(nextU32(b.rng)[1])[1]);
    const samples = fc.sample(fc.integer({ min: 1, max: 1000 }), { seed: 17, numRuns: 64 });
    const observed = new Set(samples.map(word => damage({ ...b, rng: [0, 1, word ^ 1, 1] }, attack)));
    expect(observed.has(157)).toBe(true); // floor(166 × 0,95)
    expect(observed.has(174)).toBe(true); // floor(166 × 1,05)
    expect([...observed].every(n => Number.isInteger(n) && n! >= 157 && n! <= 174)).toBe(true);
});

it('[E472][E164][E420][E475] critique reproductible, seuil de chance et facteur 1,5', () => {
    const critical = v1(unit('hero', 'player', { s: { luck: 61 } }));
    const nonCritical = v1(unit('hero', 'player', { s: { luck: 60 } }));
    expect(damage(critical, attack)).toBe(253);
    expect(damage(critical, attack)).toBe(253);
    expect(damage(nonCritical, attack)).toBe(169);
});

it('[E472][E067][E163][E422][E423][E474] résistance et faiblesse de feu dans les deux règles', () => {
    const responses = ['immune', 'resistant', 'neutral', 'weak'] as const;
    const result = (rulesetVersion: RulesetVersion) => responses.map(response => damage({
        ...v1(undefined, unit('enemy', 'enemy', { s: { hp: 1000 }, elements: { fire: response } })), rulesetVersion
    }, fire));
    expect(result('v1.0')).toEqual([0, 81, 163, 244]);
    expect(result('slice-1.1')).toEqual([0, 9, 18, 27]);
});

it('[E166][E419] plafond des dégâts et plancher à un point avant garde et bouclier', () => {
    expect(damage(v1(unit('hero', 'player', { s: { attack: 9999, luck: 100 } })), attack)).toBe(9999);
    expect(damage(v1(unit('hero', 'player', { s: { attack: 0, luck: 0 } }),
        unit('enemy', 'enemy', { s: { defense: 9999 } })), attack)).toBe(1);
    const fragile = resolveRound(v1(undefined, unit('enemy', 'enemy', { hp: 2 })), [attack], rules);
    expect(fragile.battle.units[1]?.hp).toBe(0);
});

it('[E167][E421] garde puis bouclier avant les PV', () => {
    const result = resolveRound(v1(undefined, unit('enemy', 'enemy', { shield: 20 })), [attack, guard], rules);
    expect(result.battle.units[1]).toMatchObject({ hp: 36, shield: 0 });
    expect(result.events).toContainEqual({ type: 'damage', actorId: 'hero', targetId: 'enemy', amount: 64 });
    const covered = resolveRound(v1(undefined, unit('enemy', 'enemy', { shield: 90 })), [attack, guard], rules);
    expect(covered.battle.units[1]).toMatchObject({ hp: 100, shield: 6 });
});

it('[E172][E427][E480] aucune fuite contre un boss, aucun tirage', () => {
    const b = v1(undefined, unit('enemy', 'enemy', { boss: true }));
    const result = resolveRound(b, [flee], rules);
    expect(result.events).toContainEqual(expect.objectContaining({ type: 'rejected', reason: 'boss' }));
    expect(result.battle.rng).toEqual(b.rng);
});

it('[E479][E173][E174][E428] fuite selon les vitesses moyennes, bornes et tirage unique', () => {
    const match = (playerSpeed: number, enemySpeed: number, word: number) => ({
        ...v1(unit('hero', 'player', { s: { speed: playerSpeed } }), unit('enemy', 'enemy', { s: { speed: enemySpeed } })),
        rng: [1, word, 1, 1] as const
    });
    const mixed = match(30, 10, 1);
    mixed.units.push(unit('ally', 'player', { s: { speed: 4 } }));
    for (const [b, escaped] of [[mixed, true], [match(10, 10, 3824817522), true], [match(10, 10, 1576586249), false],
        [match(1, 100, 4022742256), true], [match(1, 100, 2607296630), false],
        [match(100, 1, 1786949962), true], [match(100, 1, 772220757), false]] as const) {
        const result = resolveRound(b, [flee], rules);
        expect(result.battle.outcome).toBe(escaped ? 'escaped' : 'ongoing');
        expect(result.battle.rng).toEqual(rollPercent(b.rng)[1]);
        expect(result).toEqual(resolveRound(b, [flee], rules));
    }
});

it('[E476][E066][E168][E477][E171][E430] sommeil, étourdissement et gel bloquent puis expirent dans les deux règles', () => {
    for (const rulesetVersion of ['v1.0', 'slice-1.1'] as const) {
        for (const id of ['sleep', 'stun', 'freeze'] as const) {
            const b = { ...v1(unit('hero', 'player', { statuses: [{ id, turns: 2 }] })), rulesetVersion };
            const first = resolveRound(b, [attack], rules);
            expect(first.events).toEqual([{ type: 'status_blocked', actorId: 'hero' }]);
            expect(first.battle.units[0]?.statuses).toEqual([{ id, turns: 1 }]);
            const second = resolveRound(first.battle, [attack], rules);
            expect(second.events).toEqual(first.events);
            expect(second.battle.units[0]?.statuses).toEqual([]);
            expect(damage(second.battle, attack)).toBeGreaterThan(0);
        }
        const ongoing = { ...v1(unit('hero', 'player', {
            statuses: [{ id: 'poison', turns: 1 }, { id: 'burn', turns: 1 }]
        })), rulesetVersion };
        expect(resolveRound(ongoing, [attack], rules).events.filter(e => e.targetId === 'hero').map(e => e.amount)).toEqual([10, 5]);
    }
});

it('[E169][E429] poison et brûlure infligent un seul tick borné par round', () => {
    for (const rulesetVersion of ['v1.0', 'slice-1.1'] as const) {
        const b = { ...v1(unit('hero', 'player', { statuses: [{ id: 'poison', turns: 2 }, { id: 'burn', turns: 1 }] })), rulesetVersion };
        const first = resolveRound(b, [attack, guard], rules);
        expect(first.events.filter(e => e.targetId === 'hero').map(e => e.amount)).toEqual([10, 5]);
        expect(first.battle.units[0]?.hp).toBe(85);
        const second = resolveRound(first.battle, [attack, guard], rules);
        expect(second.battle.units[0]?.hp).toBe(75);
        expect(resolveRound(second.battle, [attack, guard], rules).battle.units[0]?.hp).toBe(75);
        const small = { ...v1(unit('hero', 'player', { hp: 1, s: { hp: 5 }, statuses: [{ id: 'burn', turns: 1 }] })), rulesetVersion };
        expect(resolveRound(small, [], rules).battle.outcome).toBe('defeat');
    }
});

it('[E170] immunités élémentaire et de statut avant l’application', () => {
    const burn: StatusId = 'burn';
    const burningRules = { ...rules, skills: { ...rules.skills,
        fire_breath: { ...rules.skills.fire_breath!, status: { id: burn, turns: 3 } } } };
    for (const rulesetVersion of ['v1.0', 'slice-1.1'] as const) {
        const susceptible = { ...v1(), rulesetVersion };
        expect(resolveRound(susceptible, [fire], burningRules).battle.units[1]?.statuses).toEqual([{ id: burn, turns: 2 }]);
        for (const resistant of [unit('enemy', 'enemy', { statusImmunities: [burn], s: { hp: 1000 } }),
            unit('enemy', 'enemy', { elements: { fire: 'immune' } })]) {
            const input = { ...v1(undefined, resistant), rulesetVersion };
            const r = resolveRound(input, [fire], burningRules);
            expect(r.events.some(e => e.type === 'status_applied')).toBe(false);
            expect(r.battle.units[1]?.statuses).toBeUndefined();
            const damage = r.events.find(e => e.type === 'damage')?.amount;
            if (resistant.elements?.fire === 'immune') {
                expect(damage).toBe(0);
                expect(r.battle.rng).toEqual(input.rng);
            } else {
                expect(damage).toBeGreaterThan(0);
            }
        }
    }
});

it('[E514][E176][E436] chance de recrutement avec tous les termes et les deux bornes', () => {
    const hero = unit('hero', 'player', { level: 2 });
    const foe = unit('enemy', 'enemy', { hp: 21, level: 7, baseChance: 33, affinity: 11 });
    expect(recruitChance(hero, foe, 4)).toBe(58);
    expect(recruitChance(hero, { ...foe, affinity: 200 }, 4)).toBe(85);
    expect(recruitChance(hero, { ...foe, affinity: -100 }, 4)).toBe(5);
    expect(recruitChance({ ...hero, level: 50 }, foe, 4)).toBe(63);
    const input = v1(hero, { ...foe, recruitable: true });
    const bonuses = { ...rules, items: { healing_herb: { ...rules.items.healing_herb!, recruitBonus: 4 } } };
    for (const [word, event] of [[3581173236, 'recruited'], [2833374592, 'soothe_failed']] as const) {
        const result = resolveRound({ ...input, rng: [1, word, 1, 1] }, [recruit], bonuses);
        expect(result.events[0]?.type).toBe(event);
        expect(result.battle.inventory.healing_herb).toBe(0);
    }
});

it('[E175][E435] recrutement réservé à une cible vivante, ennemie, recrutable et hors boss', () => {
    for (const [overrides, type, reason] of [
        [{ boss: true }, 'rejected', 'boss'], [{ hp: 0 }, 'cancelled', undefined],
        [{ recruitable: false }, 'rejected', 'not_recruitable'], [{ team: 'player' as const }, 'rejected', 'not_enemy']
    ] as const) {
        const b = v1(undefined, unit('enemy', 'enemy', { recruitable: true, ...overrides }));
        const result = resolveRound(b, [recruit], rules);
        expect(result.events[0]).toMatchObject({ type, ...(reason === undefined ? {} : { reason }) });
        expect(result.battle.inventory).toEqual(b.inventory);
        expect(result.battle.rng).toEqual(b.rng);
    }
});

it('[E177][E437] échec consomme l’objet et laisse la cible en place', () => {
    const b = v1(undefined, unit('enemy', 'enemy', { affinity: -100, recruitable: true }));
    const r = resolveRound(b, [recruit], rules);
    expect(r.events[0]?.type).toBe('soothe_failed');
    expect(r.battle.inventory.healing_herb).toBe(0);
    expect(r.battle.units[1]).toEqual(b.units[1]);
    expect(r.battle.recruited).toEqual([]);
    expect(r.battle.rng).toEqual(rollPercent(b.rng)[1]);
});

it('[E178][E179][E438][E515][E516] réussite à pleine santé grâce au bonus, sans collision d’identifiant', () => {
    const b = v1(undefined, unit('enemy', 'enemy', { affinity: 20, recruitable: true }));
    const withoutBonus = resolveRound(b, [recruit], rules);
    expect(withoutBonus.events[0]?.type).toBe('soothe_failed');
    const r = resolveRound(b, [recruit], { ...rules, reserveIds: ['enemy#1'], items: {
        healing_herb: { ...rules.items.healing_herb!, recruitBonus: 6 }
    } });
    expect(r.events[0]?.type).toBe('recruited');
    expect(r.battle.units.map(u => u.id)).toEqual(['hero']);
    expect(r.battle.recruited).toEqual([expect.objectContaining({ id: 'enemy#2', team: 'player' })]);
});

it('[E245][E246][E439] réserve de trente places par défaut, extensible', () => {
    const b = v1(undefined, unit('enemy', 'enemy', { affinity: 100, recruitable: true }));
    const reserveIds = Array.from({ length: 30 }, (_, i) => `creature#${i}`);
    const full = resolveRound(b, [recruit], { ...rules, reserveIds });
    expect(full.events[0]).toMatchObject({ type: 'rejected', reason: 'reserve_full' });
    expect(full.battle.rng).toEqual(b.rng);
    expect(full.battle.inventory).toEqual(b.inventory);
    expect(resolveRound(b, [recruit], { ...rules, reserveIds, reserveCapacity: 31 }).battle.recruited).toHaveLength(1);
    expect(resolveRound(b, [recruit], { ...rules, reserveIds: reserveIds.slice(1) }).battle.recruited).toHaveLength(1);
});

it('[E034][E521][E522][E336][E349][E417][E1045] propriété de rejeu du réducteur, événements et état identiques', () => {
    fc.assert(fc.property(fc.string(), fc.constantFrom('v1.0', 'slice-1.1'), fc.array(fc.constantFrom(attack, fire, flee)),
        (seed, rulesetVersion, commands) => {
            const play = () => {
                let state = createBattle({ seed, rulesetVersion, units: [unit('hero', 'player'), unit('enemy', 'enemy', { s: { hp: 900 } })] });
                const rounds = commands.map(cmd => {
                    const transition = reduceCombat(state, cmd, rules);
                    state = transition.state;
                    return transition.events;
                });
                return { hash: stateHash(state), rounds };
            };
            expect(play()).toEqual(play());
        }));
});

it('[E007][E323] propriété de PV bornés et conservation des arguments', () => {
    fc.assert(fc.property(fc.integer({ min: 1, max: 1000 }), fc.integer({ min: 1, max: 1000 }),
        fc.constantFrom('v1.0', 'slice-1.1'), (hp, attackPower, rulesetVersion) => {
            const b = battle([unit('hero', 'player', { s: { attack: attackPower } }),
                unit('enemy', 'enemy', { s: { hp } })], { rulesetVersion });
            const commands = [attack, guard];
            const before = structuredClone({ b, commands, rules });
            const after = resolveRound(b, commands, rules);
            expect({ b, commands, rules }).toEqual(before);
            for (const u of after.battle.units) {
                expect(u.hp).toBeGreaterThanOrEqual(0);
                expect(u.hp).toBeLessThanOrEqual(u.stats.hp);
            }
        }));
});

it('[E158][E418][E471] propriété d’ordre décroissant puis lexicographique en v1.0', () => {
    fc.assert(fc.property(fc.uniqueArray(fc.tuple(fc.string({ minLength: 1 }), fc.integer({ min: 1, max: 4 })), {
        minLength: 2, maxLength: 8, selector: ([id]) => id
    }), pairs => {
        const b = createBattle({ seed: 'ordre', rulesetVersion: 'v1.0', units: [
            ...pairs.map(([id, speed]) => unit(`hero:${id}`, 'player', { s: { speed } })),
            unit('enemy', 'enemy', { s: { hp: 20000 } })
        ] });
        const actions = b.units.slice(0, -1).map(u => ({ ...attack, actorId: u.id }));
        const expected = [4, 3, 2, 1].flatMap(speed => pairs.filter(([, s]) => s === speed).map(([id]) => `hero:${id}`).sort());
        const first = resolveRound(b, actions, rules);
        expect(first.events.filter(e => e.type === 'damage').map(e => e.actorId)).toEqual(expected);
        expect(resolveRound(b, [...actions].reverse(), rules)).toEqual(first);
    }));
});

it('[E479][E160][E424][E426][E481] un ennemi KO perd son tour et la victoire attend le dernier ennemi', () => {
    const b = v1(undefined, unit('enemy', 'enemy', { hp: 1, s: { speed: 1 } }));
    b.units.push(unit('survivor', 'enemy', { hp: 1 }));
    const before = resolveRound(b, [attack, { ...attack, actorId: 'enemy', targetId: 'hero' }], rules);
    expect(before.events.map(e => e.type)).toEqual(['damage', 'ko', 'skipped']);
    expect(before.battle.outcome).toBe('ongoing');
    expect(before.battle.units[0]?.hp).toBe(100);
    expect(resolveRound(before.battle, [{ ...attack, targetId: 'survivor' }], rules).battle.outcome).toBe('victory');
});

it('[E479][E068][E425][E482] défaite seulement après le KO du dernier actif', () => {
    const b = v1(unit('hero', 'player', { hp: 1 }));
    b.units.push(unit('ally', 'player', { hp: 1 }));
    const strike: Command = { type: 'attack', actorId: 'enemy', targetId: 'hero' };
    const after = resolveRound(b, [strike], rules);
    expect(after.battle.outcome).toBe('ongoing');
    expect(resolveRound(after.battle, [{ ...strike, targetId: 'ally' }], rules).battle.outcome).toBe('defeat');
});

it('[E476][E431][E432][E433][E434][E478] cibles et ressources, refus sans dépense et soin plafonné en v1.0', () => {
    const b = v1(unit('hero', 'player', { hp: 99, mp: 0 }));
    const absent = { ...b, inventory: {} };
    const use: Command = { type: 'item', actorId: 'hero', itemId: 'healing_herb', targetId: 'hero' };
    for (const [state, action, reason] of [[b, fire, 'no_mp'],
        [absent, use, 'no_item'], [b, { ...attack, targetId: 'missing' }, 'invalid_target'],
        [b, { ...use, targetId: 'enemy' }, 'invalid_target']] as const) {
        const result = resolveRound(state, [action], rules);
        expect(result.events[0]).toMatchObject({ type: 'rejected', reason });
        expect(result.battle.rng).toEqual(state.rng);
        expect(result.battle.units).toEqual(state.units);
        expect(result.battle.inventory).toEqual(state.inventory);
    }
    const healed = resolveRound(b, [use], rules);
    expect(healed.battle.units[0]?.hp).toBe(100);
    expect(healed.battle.inventory.healing_herb).toBe(0);
});

it('[E055] déblocage scénaristique et maîtrise bornent la tentative de recrutement', () => {
    const b = v1(unit('hero', 'player', { recruitmentMastery: 2 }), unit('enemy', 'enemy', { recruitable: true, affinity: 100 }));
    for (const recruitment of [{ allowed: false, minMastery: 2 }, { allowed: true, minMastery: 3 }]) {
        const result = resolveRound(b, [recruit], { ...rules, recruitment });
        expect(result.events[0]).toMatchObject({ type: 'rejected', reason: 'recruitment_locked' });
        expect(result.battle.rng).toEqual(b.rng);
        expect(result.battle.inventory).toEqual(b.inventory);
    }
    expect(resolveRound(b, [recruit], { ...rules, recruitment: { allowed: true, minMastery: 2 } }).battle.recruited).toHaveLength(1);
});

it('Défendre absorbe le dernier point dans le slice', () => {
    const b = battle([unit('hero', 'player', { s: { attack: 6 } }), unit('enemy', 'enemy')]);
    expect(resolveRound(b, [attack, guard], rules).battle.units[1]?.hp).toBe(100);
});

it('un gel appliqué après le tour bloque le tour suivant et le poison peut mettre KO avant un soin', () => {
    const freezing = { ...rules, skills: { ...rules.skills, fire_breath: { ...rules.skills.fire_breath!,
        status: { id: 'freeze', turns: 1 } as const } } };
    const enemyAttack: Command = { type: 'attack', actorId: 'enemy', targetId: 'hero' };
    const b = battle([unit('hero', 'player'), unit('enemy', 'enemy', { s: { speed: 20 } })]);
    const first = resolveRound(b, [fire, enemyAttack], freezing);
    expect(first.battle.units[1]?.statuses).toEqual([{ id: 'freeze', turns: 1 }]);
    expect(resolveRound(first.battle, [enemyAttack], freezing).events).toEqual([{ type: 'status_blocked', actorId: 'enemy' }]);

    const poisoned = battle([unit('hero', 'player', { s: { speed: 20 }, hp: 3, statuses: [{ id: 'poison', turns: 1 }] }),
        unit('ally', 'player'), unit('enemy', 'enemy')]);
    const after = resolveRound(poisoned, [attack, { type: 'skill', actorId: 'ally', targetId: 'hero', skillId: 'heal' }], rules);
    expect(after.events.map(e => e.type)).toEqual(['damage', 'damage', 'ko', 'cancelled']);
    expect(after.battle.units[1]?.mp).toBe(20);
});
