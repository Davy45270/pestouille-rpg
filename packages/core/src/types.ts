import type { RngState } from './rng.ts';

import type { Actor, Element, JobId, Stats } from './contracts.ts';
export type { Element, Stats } from './contracts.ts';
export type RulesetVersion = 'slice-1.1' | 'v1.0';
export type StatusId = 'poison' | 'burn' | 'freeze' | 'sleep' | 'stun';
export interface Status { id: StatusId; turns: number }
export type ElementResponse = 'immune' | 'resistant' | 'neutral' | 'weak';
export type Team = 'player' | 'enemy';
export type BossPhase = 'A' | 'B' | 'C';

export interface Unit {
    id: string; definitionId: string; team: Team; level: number; stats: Stats;
    hp: number; mp: number; element: Element; recruitable: boolean; boss: boolean; affinity: number;
    skills?: readonly string[]; statuses?: Actor['statuses']; statusImmunities?: StatusId[]; elements?: Partial<Record<Element, ElementResponse>>;
    jobId?: JobId; shield?: number; baseChance?: number; recruitmentMastery?: number;
}
export interface SkillDef { id: string; mpCost: number; power: number; kind: 'damage' | 'heal' | 'summon'; element: Element; target: 'enemy' | 'ally' | 'all_enemies'; damageType?: 'physical' | 'magic'; status?: Status }
export interface ItemDef { id: string; heal: number; recruitBonus?: number }
export const DEFAULT_RESERVE_CAPACITY = 30;
export interface Rules { attackPower?: Partial<Record<RulesetVersion, number>>; skills: Record<string, SkillDef>; items: Record<string, ItemDef>; tutorialRecruit?: boolean; summons?: Record<string, Unit>; requiredRecruit?: { species: string; exclusive: boolean }; reserveCapacity?: number; reserveIds?: readonly string[]; recruitment?: { allowed: boolean; minMastery: number } }

export interface Battle {
    rulesetVersion: RulesetVersion; seed: string;
    round: number; rng: RngState; units: Unit[]; inventory: Record<string, number>;
    outcome: 'ongoing' | 'victory' | 'defeat' | 'escaped'; defending: string[];
    tutorialRecruitDone: boolean; recruited: Unit[]; recruitCount: number; bossPhase: BossPhase | null;
    summonCount: number; telegraph: { actorId: string; skillId: string } | null;
}

export type Command =
    | { type: 'attack'; actorId: string; targetId: string }
    | { type: 'skill'; actorId: string; skillId: string; targetId: string; targetIds?: readonly string[] }
    | { type: 'item'; actorId: string; itemId: string; targetId: string }
    | { type: 'defend'; actorId: string }
    | { type: 'flee'; actorId: string }
    | { type: 'recruit'; actorId: string; targetId: string; itemId?: string }
    | { type: 'soothe'; actorId: string; targetId: string }
    | { type: 'telegraph'; actorId: string; skillId: string };

export interface BattleEvent { type: string; actorId?: string; targetId?: string; amount?: number; reason?: string }
