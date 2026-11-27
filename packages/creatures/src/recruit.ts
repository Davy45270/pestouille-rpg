import { rollPercent } from '@pestouille/core';
import type { Battle, BattleEvent, Rules, RulesetVersion, Unit } from '@pestouille/core';

export type SootheCheck = { ok: true } | { ok: false; reason: 'boss' | 'not_recruitable' | 'too_healthy' | 'ko' };

export function canSoothe(target: Unit, checkHealth = true): SootheCheck {
    if (target.boss) return { ok: false, reason: 'boss' };
    if (!target.recruitable) return { ok: false, reason: 'not_recruitable' };
    if (target.hp <= 0) return { ok: false, reason: 'ko' };
    if (checkHealth && target.hp * 100 > 30 * target.stats.hp) return { ok: false, reason: 'too_healthy' };
    return { ok: true };
}

export const sootheChance = (target: Unit): number => Math.min(90, Math.max(0, 35 + target.affinity));

export function recruitChance(actor: Unit, target: Unit, itemBonus: number): number {
    const missingHealthBonus = Math.floor((target.stats.hp - target.hp) * 20 / target.stats.hp);
    const chance = (target.baseChance ?? 35) + missingHealthBonus + target.affinity + itemBonus
        - Math.max(0, target.level - actor.level);
    return Math.min(85, Math.max(5, chance));
}

/** Chance de la tentative telle que le moteur l'appliquera : Apaiser en tranche slice-1.1, recrutement en campagne. */
export function chanceRecrutement(version: RulesetVersion, actor: Unit, target: Unit, itemBonus = 0): number {
    return version === 'slice-1.1' ? sootheChance(target) : recruitChance(actor, target, itemBonus);
}

export type RaisonRefusRecrutement = Extract<SootheCheck, { ok: false }>['reason']
    | 'target_missing' | 'actor_ko' | 'recruitment_locked' | 'not_enemy' | 'reserve_full' | 'no_item';

export type ApercuRecrutement =
    | { issue: 'refusee'; raison: RaisonRefusRecrutement }
    | { issue: 'garantie' }
    | { issue: 'tirage'; chance: number };

export function apercuRecrutement(
    input: Battle, actor: Unit, targetId: string, rules: Rules, itemId?: string
): ApercuRecrutement {
    const target = input.units.find(u => u.id === targetId);
    const item = itemId !== undefined && Object.hasOwn(rules.items, itemId) ? rules.items[itemId] : undefined;
    return { issue: 'tirage', chance: target ? chanceRecrutement(input.rulesetVersion, actor, target, item?.recruitBonus ?? 0) : 0 };
}

export function resolveRecruit(
    input: Battle, actor: Unit, targetId: string, rules: Rules, itemId?: string
): { battle: Battle; event: BattleEvent } {
    const event = (type: string, reason?: string): BattleEvent => ({
        type, actorId: actor.id, targetId, ...(reason === undefined ? {} : { reason })
    });
    const unchanged = (type: string, reason?: string) => ({ battle: input, event: event(type, reason) });
    const target = input.units.find(u => u.id === targetId);
    if (!target || target.hp <= 0) return unchanged('cancelled');
    if (actor.hp <= 0) return unchanged('skipped');
    if (rules.recruitment && (!rules.recruitment.allowed || (actor.recruitmentMastery ?? 0) < rules.recruitment.minMastery)) {
        return unchanged('rejected', 'recruitment_locked');
    }
    if (actor.team !== 'player' || target.team !== 'enemy') return unchanged('rejected', 'not_enemy');
    const slice = input.rulesetVersion === 'slice-1.1';
    const check = canSoothe(target, slice);
    if (!check.ok) return unchanged('rejected', check.reason);
    if ((rules.reserveIds?.length ?? 0) + input.recruited.length >= (rules.reserveCapacity ?? 30)) {
        return unchanged('rejected', 'reserve_full');
    }
    const item = itemId !== undefined && Object.hasOwn(rules.items, itemId) ? rules.items[itemId] : undefined;
    if (!slice && itemId !== undefined && (!item || (input.inventory[itemId] ?? 0) <= 0)) {
        return unchanged('rejected', 'no_item');
    }
    const battle = structuredClone(input);
    const [roll, rng] = rollPercent(input.rng);
    battle.rng = rng;
    if (!slice && itemId !== undefined) battle.inventory[itemId] = (battle.inventory[itemId] ?? 0) - 1;
    const tutorial = slice && rules.tutorialRecruit === true && !input.tutorialRecruitDone;
    const chance = chanceRecrutement(input.rulesetVersion, actor, target, item?.recruitBonus ?? 0);
    if (!tutorial && roll >= chance) return { battle, event: event('soothe_failed') };
    if (tutorial) battle.tutorialRecruitDone = true;
    const reserved = new Set([...input.units.map(u => u.id), ...input.recruited.map(u => u.id), ...(rules.reserveIds ?? [])]);
    let id: string;
    do { id = `${target.definitionId}#${++battle.recruitCount}`; } while (reserved.has(id));
    battle.units = battle.units.filter(u => u.id !== targetId);
    battle.recruited.push({ ...structuredClone(target), id, team: 'player' });
    return { battle, event: event('recruited') };
}
