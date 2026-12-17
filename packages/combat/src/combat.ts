// Combat au tour par tour du slice : réducteur pur resolveRound(battle, commandes, règles).
import { nextU32, rollPercent, seedRng } from '@pestouille/core';
import type { Battle, BattleEvent, Command, Element, Rules, RulesetVersion, SkillDef, Status, Unit } from '@pestouille/core';
import { bossPhaseFor, phaseMultiplier } from './boss.ts';
import { resolveRecruit } from '@pestouille/creatures';
import { enemyStatsForDifficulty, type DifficultyId } from '@pestouille/characters';

export function physicalDamage(attack: number, defense: number, power: number): number {
    return Math.max(1, Math.floor((attack - Math.floor(defense / 2)) * power / 100));
}

export interface EncounterBalance {
    offense: readonly [min: number, max: number];
    health: readonly number[];
}

export interface NewBattle {
    seed: string;
    rulesetVersion?: RulesetVersion;
    units: Unit[];
    inventory?: Record<string, number>;
    tutorialRecruitDone?: boolean;
    difficulty?: DifficultyId;
    balance?: EncounterBalance;
}

function initialPhase(units: Unit[]): Battle['bossPhase'] {
    const boss = units.find(u => u.boss && u.team === 'enemy');
    return boss ? bossPhaseFor(boss.hp, boss.stats.hp, null) : null;
}

export function createBattle(init: NewBattle): Battle {
    let rng = seedRng(init.seed);
    const units = structuredClone(init.units);
    const enemies = units.filter(unit => unit.team === 'enemy');
    const balance = init.balance;
    if (balance) {
        const [min, max] = balance.offense;
        const [word, next] = nextU32(rng);
        rng = next;
        const offset = min + word % (max - min + 1);
        for (const [index, enemy] of enemies.entries()) {
            const health = balance.health[index] ?? 0;
            const hp = Math.min(9999, enemy.stats.hp + health);
            enemy.hp = Math.min(hp, enemy.hp + health);
            enemy.stats = {
                ...enemy.stats, hp,
                attack: clamp(0, 9999, enemy.stats.attack + offset), magic: clamp(0, 9999, enemy.stats.magic + offset)
            };
        }
    }
    if (init.difficulty) for (const enemy of enemies) enemy.stats = enemyStatsForDifficulty(enemy.stats, init.difficulty);
    return {
        rulesetVersion: init.rulesetVersion ?? 'slice-1.1', seed: init.seed,
        round: 1, rng, units, inventory: { ...init.inventory },
        outcome: 'ongoing', defending: [], tutorialRecruitDone: init.tutorialRecruitDone ?? false,
        recruited: [], recruitCount: 0, bossPhase: initialPhase(init.units), summonCount: 0, telegraph: null
    };
}

const alive = (u: Unit | undefined): u is Unit => u !== undefined && u.hp > 0;
const clamp = (lo: number, hi: number, v: number): number => Math.min(hi, Math.max(lo, v));
const mean = (xs: number[]): number => xs.reduce((a, b) => a + b, 0) / Math.max(1, xs.length);

function outcomeOf(b: Battle): Battle['outcome'] {
    if (!b.units.some(u => u.team === 'player' && u.hp > 0)) return 'defeat';
    if (!b.units.some(u => u.team === 'enemy' && u.hp > 0)) return 'victory';
    return 'ongoing';
}

const elementalMultiplier = { immune: 0, resistant: 500, neutral: 1000, weak: 1500 } as const;

function damage(b: Battle, actor: Unit, target: Unit, skill: Pick<SkillDef, 'power' | 'element' | 'damageType'>): number {
    const magic = skill.damageType === 'magic' || (skill.damageType === undefined && skill.element !== 'neutral');
    const attack = magic ? actor.stats.magic : actor.stats.attack;
    const defense = magic ? target.stats.resistance : target.stats.defense;
    const multiplier = elementalMultiplier[target.elements?.[skill.element] ?? 'neutral'];
    if (multiplier === 0) return 0;
    const phase = phaseMultiplier(target, b.bossPhase, skill.element, !magic);
    if (b.rulesetVersion === 'slice-1.1') {
        const base = physicalDamage(attack, defense, skill.power);
        return Math.max(1, Math.floor(base * multiplier * phase / 100000));
    }
    const base = Math.max(1, Math.floor(skill.power * (attack + 20) / (defense + 20)));
    const [criticalRoll, afterCritical] = rollPercent(b.rng);
    const [varianceRoll, rng] = nextU32(afterCritical);
    b.rng = rng;
    const critical = criticalRoll < clamp(0, 100, actor.stats.luck) ? 1500 : 1000;
    return clamp(1, 9999, Math.floor(base * multiplier * critical * (95 + varianceRoll % 11) * phase / 10_000_000_000));
}

function hit(b: Battle, target: Unit, raw: number, events: BattleEvent[], actorId: string, ongoing = false): void {
    const guard = !ongoing && b.defending.includes(target.id);
    const guarded = guard ? Math.floor(raw / 2) : raw;
    const absorbed = Math.min(target.shield ?? 0, guarded);
    if (target.shield !== undefined) target.shield -= absorbed;
    const amount = Math.min(target.hp, guarded - absorbed);
    target.hp -= amount;
    events.push({ type: 'damage', actorId, targetId: target.id, amount });
    if (target.hp === 0) events.push({ type: 'ko', targetId: target.id });
    if (target.boss && b.bossPhase !== null) {
        const next = bossPhaseFor(target.hp, target.stats.hp, b.bossPhase);
        if (next !== b.bossPhase) { b.bossPhase = next; events.push({ type: 'boss_phase', actorId: target.id, targetId: target.id, reason: next }); }
    }
}

function applyStatus(target: Unit, status: Status, element: Element, events: BattleEvent[], actorId: string): void {
    if (!alive(target) || status.turns <= 0 || target.statusImmunities?.includes(status.id)
        || target.elements?.[element] === 'immune') return;
    const previous = target.statuses?.find(s => s.id === status.id);
    target.statuses = [...(target.statuses ?? []).filter(s => s.id !== status.id), {
        id: status.id, turns: Math.max(previous?.turns ?? 0, status.turns)
    }];
    events.push({ type: 'status_applied', actorId, targetId: target.id, reason: status.id });
}

function heal(target: Unit, amount: number, events: BattleEvent[], actorId: string): void {
    const before = target.hp;
    target.hp = Math.min(target.stats.hp, target.hp + amount);
    events.push({ type: 'heal', actorId, targetId: target.id, amount: target.hp - before });
}

function act(b: Battle, cmd: Command, rules: Rules, events: BattleEvent[]): void {
    const actor = b.units.find(u => u.id === cmd.actorId);
    if (!alive(actor)) { events.push({ type: 'skipped', actorId: cmd.actorId }); return; }
    const target = 'targetId' in cmd ? b.units.find(u => u.id === cmd.targetId) : undefined;
    const cancel = (): void => { events.push({ type: 'cancelled', actorId: actor.id }); };
    const reject = (reason: string): void => { events.push({ type: 'rejected', actorId: actor.id, reason }); };
    switch (cmd.type) {
        case 'defend': return;
        case 'attack': {
            if (!target) return reject('invalid_target');
            if (!alive(target)) return cancel();
            if (target.team === actor.team) return reject('invalid_target');
            return hit(b, target, damage(b, actor, target, { power: rules.attackPower?.[b.rulesetVersion] ?? 100, element: 'neutral' }), events, actor.id);
        }
        case 'telegraph':
            b.telegraph = { actorId: actor.id, skillId: cmd.skillId };
            events.push({ type: 'telegraph', actorId: actor.id, reason: cmd.skillId });
            return;
        case 'skill': {
            const skill = Object.hasOwn(rules.skills, cmd.skillId) ? rules.skills[cmd.skillId] : undefined;
            if (!skill) return reject('unknown_skill');
            if (!actor.skills?.includes(skill.id)) return reject('locked_skill');
            if (actor.mp < skill.mpCost) return reject('no_mp');
            const targets = skill.target === 'all_enemies'
                ? b.units.filter(u => u.team !== actor.team && u.hp > 0
                    && (cmd.targetIds === undefined || cmd.targetIds.includes(u.id)))
                : alive(target) ? [target] : [];
            if (cmd.targetIds !== undefined && (new Set(cmd.targetIds).size !== cmd.targetIds.length
                || cmd.targetIds.length !== targets.length)) return reject('invalid_target');
            if (targets.length === 0) return cancel();
            if (skill.kind !== 'summon' && targets.some(t => (t.team === actor.team) !== (skill.target === 'ally'))) return reject('invalid_target');
            if (skill.kind === 'summon') {
                const template = rules.summons?.[skill.id];
                if (!template) return reject('unknown_summon');
                actor.mp -= skill.mpCost;
                let id: string;
                do { id = `${template.id}#${++b.summonCount}`; } while (b.units.some(u => u.id === id));
                b.units.push({ ...structuredClone(template), id, team: actor.team });
                events.push({ type: 'summon', actorId: actor.id, targetId: id });
                return;
            }
            actor.mp -= skill.mpCost;
            if (b.telegraph?.actorId === actor.id) b.telegraph = null;
            for (const t of targets) {
                if (skill.kind === 'heal') heal(t, skill.power, events, actor.id);
                else hit(b, t, damage(b, actor, t, skill.target === 'all_enemies' && b.rulesetVersion === 'slice-1.1'
                    ? { ...skill, damageType: skill.damageType ?? 'magic' } : skill), events, actor.id);
                if (skill.status) applyStatus(t, skill.status, skill.element, events, actor.id);
            }
            return;
        }
        case 'item': {
            const item = Object.hasOwn(rules.items, cmd.itemId) ? rules.items[cmd.itemId] : undefined;
            if (!item || item.heal <= 0 || (b.inventory[cmd.itemId] ?? 0) <= 0) return reject('no_item');
            if (!alive(target)) return cancel();
            if (target.team !== actor.team) return reject('invalid_target');
            b.inventory[cmd.itemId] = (b.inventory[cmd.itemId] ?? 0) - 1;
            return heal(target, item.heal, events, actor.id);
        }
        case 'flee': {
            if (actor.team !== 'player') return reject('not_player');
            if (b.units.some(u => u.team === 'enemy' && u.boss && u.hp > 0)) return reject('boss');
            const speed = (team: Unit['team']): number => mean(b.units.filter(u => u.team === team && u.hp > 0).map(u => u.stats.speed));
            const chance = clamp(20, 95, 50 + (speed('player') - speed('enemy')) * 2);
            const [roll, rng] = rollPercent(b.rng);
            b.rng = rng;
            if (roll < chance) { b.outcome = 'escaped'; events.push({ type: 'fled', actorId: actor.id }); }
            else events.push({ type: 'flee_failed', actorId: actor.id });
            return;
        }
        case 'recruit':
        case 'soothe': {
            const result = resolveRecruit(b, actor, cmd.targetId, rules, cmd.type === 'recruit' ? cmd.itemId : undefined);
            Object.assign(b, result.battle);
            if (cmd.type === 'soothe' && result.event.type === 'recruited') {
                events.push({ ...result.event, type: 'soothed' });
            }
            events.push(result.event);
            return;
        }
    }
}

function blocked(unit: Unit | undefined): boolean {
    return unit?.statuses?.some(s => s.turns > 0 && (s.id === 'sleep' || s.id === 'stun' || s.id === 'freeze')) ?? false;
}

function tickStatuses(b: Battle, unit: Unit, events: BattleEvent[]): void {
    if (!unit.statuses || unit.hp <= 0) return;
    const durations = new Map<string, number>();
    for (const status of unit.statuses) durations.set(status.id, Math.max(status.turns, durations.get(status.id) ?? 0));
    for (const [id, turns] of durations) {
        const status = { id, turns };
        if (unit.hp <= 0 || status.turns <= 0) continue;
        if (status.id === 'poison' || status.id === 'burn') {
            const percent = status.id === 'poison' ? 10 : 5;
            hit(b, unit, clamp(1, 9999, Math.floor(unit.stats.hp * percent / 100)), events, status.id, true);
        }
    }
    unit.statuses = [...durations].filter(([, turns]) => turns > 1).map(([id, turns]) => ({ id, turns: turns - 1 }));
}

export function resolveRound(input: Battle, commands: readonly Command[], rules: Rules): { battle: Battle; events: BattleEvent[] } {
    if (input.outcome !== 'ongoing') return { battle: input, events: [{ type: 'rejected', reason: 'battle_over' }] };
    const b = structuredClone(input);
    const events: BattleEvent[] = [];
    const seen = new Set<string>();
    const accepted: Command[] = [];
    for (const cmd of commands) {
        if (seen.has(cmd.actorId)) { events.push({ type: 'rejected', actorId: cmd.actorId, reason: 'duplicate_actor' }); continue; }
        if (!b.units.some(u => u.id === cmd.actorId)) { events.push({ type: 'rejected', actorId: cmd.actorId, reason: 'unknown_actor' }); continue; }
        seen.add(cmd.actorId);
        accepted.push(cmd);
    }
    b.defending = accepted.filter(c => c.type === 'defend' && alive(b.units.find(u => u.id === c.actorId)) && !blocked(b.units.find(u => u.id === c.actorId))).map(c => c.actorId).sort();
    for (const id of b.defending) events.push({ type: 'defend', actorId: id });
    const speedOf = (id: string): number => b.units.find(u => u.id === id)?.stats.speed ?? 0;
    const order = accepted.sort((x, y) => speedOf(y.actorId) - speedOf(x.actorId) || (x.actorId < y.actorId ? -1 : x.actorId > y.actorId ? 1 : 0));
    const acted = new Set<string>();
    for (const cmd of order) {
        const actor = b.units.find(u => u.id === cmd.actorId);
        if (alive(actor) && blocked(actor)) events.push({ type: 'status_blocked', actorId: cmd.actorId });
        else act(b, cmd, rules, events);
        const after = b.units.find(u => u.id === cmd.actorId);
        if (after && b.outcome === 'ongoing') tickStatuses(b, after, events);
        acted.add(cmd.actorId);
        if (b.outcome === 'ongoing') b.outcome = outcomeOf(b);
        if (b.outcome !== 'ongoing') { events.push({ type: b.outcome }); break; }
    }
    if (b.outcome === 'ongoing') {
        for (const unit of b.units) if (!acted.has(unit.id)) tickStatuses(b, unit, events);
        b.outcome = outcomeOf(b);
        if (b.outcome !== 'ongoing') events.push({ type: b.outcome });
    }
    b.defending = [];
    b.round += 1;
    return { battle: b, events };
}

export function reduceCombat(state: Battle, command: Command | readonly Command[], rules: Rules) {
    const { battle, events } = resolveRound(state, 'type' in command ? [command] : command, rules);
    return { state: battle, events };
}
