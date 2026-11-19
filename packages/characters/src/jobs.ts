import type { Element, Failure, JobId, Result } from '@pestouille/core';
import { failure } from '@pestouille/core';

export interface JobProgress {
    actorId: string; archetype: JobId | 'dragon'; element: Element; level: number; points: number;
    learned: string[]; masteredPassives: string[];
}
export interface JobSkill {
    id: string; job: JobProgress['archetype']; minLevel: number; cost: number;
    requires: readonly string[]; passive: boolean; element?: Element;
}
export interface JobChange { chapter: number; atSanctuary: boolean; unlocked: readonly JobId[] }

export function changeJob(progress: JobProgress, job: JobId, context: JobChange): Result<JobProgress> | Failure {
    if (progress.archetype === 'dragon') return failure('dragon_archetype', 'Le Dragon garde son archétype');
    if (!context.atSanctuary || context.chapter < 2 || !context.unlocked.includes(job)) {
        return failure('locked_job', 'Ce métier est verrouillé ici');
    }
    if (progress.archetype === job) return { ok: true, value: progress, events: [] };
    return { ok: true, value: { ...structuredClone(progress), archetype: job },
        events: [{ id: JSON.stringify([progress.actorId, 'job', job]), type: 'job_changed', payload: { actorId: progress.actorId, job } }] };
}

export function selectDragonPath(progress: JobProgress, element: Element): Result<JobProgress> | Failure {
    if (progress.archetype !== 'dragon' || element === 'neutral') return failure('invalid_path', 'Voie élémentaire indisponible');
    return { ok: true, value: { ...structuredClone(progress), element }, events: [] };
}

export function learnJobSkill(progress: JobProgress, skill: JobSkill): Result<JobProgress> | Failure {
    if (progress.learned.includes(skill.id)) return failure('already_learned', 'Compétence déjà apprise');
    if (progress.archetype !== skill.job || progress.level < skill.minLevel
        || (skill.element !== undefined && progress.element !== skill.element)
        || !skill.requires.every(id => progress.learned.includes(id))) {
        return failure('locked_skill', 'Prérequis de compétence manquants');
    }
    if (!Number.isSafeInteger(skill.cost) || skill.cost < 0 || progress.points < skill.cost) {
        return failure('job_points', 'Points de métier insuffisants');
    }
    const value = structuredClone(progress);
    value.points -= skill.cost;
    value.learned.push(skill.id);
    if (skill.passive) value.masteredPassives.push(skill.id);
    return { ok: true, value, events: [{
        id: JSON.stringify([progress.actorId, 'skill', skill.id]), type: 'job_skill_learned', payload: { actorId: progress.actorId, skillId: skill.id }
    }] };
}
