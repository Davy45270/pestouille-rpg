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

type DecisionRecrutement =
    | { apercu: Extract<ApercuRecrutement, { issue: 'refusee' }>; eventType: 'cancelled' | 'skipped' | 'rejected' }
    | { apercu: Exclude<ApercuRecrutement, { issue: 'refusee' }>; target: Unit };

function evaluerRecrutement(input: Battle, actor: Unit, targetId: string, rules: Rules, itemId?: string): DecisionRecrutement {
    const refus = (
        raison: RaisonRefusRecrutement, eventType: 'cancelled' | 'skipped' | 'rejected' = 'rejected'
    ): DecisionRecrutement => ({ apercu: { issue: 'refusee', raison }, eventType });
    const target = input.units.find(u => u.id === targetId);
    if (!target) return refus('target_missing', 'cancelled');
    if (target.hp <= 0) return refus('ko', 'cancelled');
    if (actor.hp <= 0) return refus('actor_ko', 'skipped');
    if (rules.recruitment && (!rules.recruitment.allowed || (actor.recruitmentMastery ?? 0) < rules.recruitment.minMastery)) {
        return refus('recruitment_locked');
    }
    if (actor.team !== 'player' || target.team !== 'enemy') return refus('not_enemy');
    const slice = input.rulesetVersion === 'slice-1.1';
    const check = canSoothe(target, slice);
    if (!check.ok) return refus(check.reason);
    const objectif = rules.requiredRecruit;
    if (objectif?.exclusive && target.definitionId !== objectif.species) return refus('not_recruitable');
    // Une seule place supplémentaire pour la quête, même sur une ancienne sauvegarde déjà pleine.
    const indispensable = objectif?.species === target.definitionId && !input.recruited.some(u => u.definitionId === target.definitionId);
    if (!indispensable && (rules.reserveIds?.length ?? 0) + input.recruited.length >= (rules.reserveCapacity ?? 30)) {
        return refus('reserve_full');
    }
    const item = itemId !== undefined && Object.hasOwn(rules.items, itemId) ? rules.items[itemId] : undefined;
    if (!slice && itemId !== undefined && (!item || (input.inventory[itemId] ?? 0) <= 0)) {
        return refus('no_item');
    }
    if (slice && target.definitionId === 'mossling' && rules.tutorialRecruit === true && !input.tutorialRecruitDone) {
        return { target, apercu: { issue: 'garantie' } };
    }
    const chance = chanceRecrutement(input.rulesetVersion, actor, target, item?.recruitBonus ?? 0);
    return { target, apercu: { issue: 'tirage', chance } };
}

/** Décrit la tentative sur l’état courant sans modifier le combat ni avancer son RNG. */
export function apercuRecrutement(
    input: Battle, actor: Unit, targetId: string, rules: Rules, itemId?: string
): ApercuRecrutement {
    return evaluerRecrutement(input, actor, targetId, rules, itemId).apercu;
}

export function resolveRecruit(
    input: Battle, actor: Unit, targetId: string, rules: Rules, itemId?: string
): { battle: Battle; event: BattleEvent } {
    const event = (type: string, reason?: string): BattleEvent => ({
        type, actorId: actor.id, targetId, ...(reason === undefined ? {} : { reason })
    });
    const decision = evaluerRecrutement(input, actor, targetId, rules, itemId);
    if ('eventType' in decision) {
        const { eventType, apercu } = decision;
        return { battle: input, event: event(eventType, eventType === 'rejected' ? apercu.raison : undefined) };
    }
    const { apercu, target } = decision;
    const battle = structuredClone(input);
    const [roll, rng] = rollPercent(input.rng);
    battle.rng = rng;
    if (input.rulesetVersion !== 'slice-1.1' && itemId !== undefined) {
        battle.inventory[itemId] = (battle.inventory[itemId] ?? 0) - 1;
    }
    if (apercu.issue === 'tirage' && roll >= apercu.chance) return { battle, event: event('soothe_failed') };
    if (apercu.issue === 'garantie') battle.tutorialRecruitDone = true;
    const reserved = new Set([...input.units.map(u => u.id), ...input.recruited.map(u => u.id), ...(rules.reserveIds ?? [])]);
    let id: string;
    do { id = `${target.definitionId}#${++battle.recruitCount}`; } while (reserved.has(id));
    battle.units = battle.units.filter(u => u.id !== targetId);
    battle.recruited.push({ ...structuredClone(target), id, team: 'player' });
    return { battle, event: event('recruited') };
}
