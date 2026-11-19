import { expect, it } from 'vitest';
import { changeJob, gainXp, learnJobSkill, selectDragonPath, type JobProgress, type JobSkill } from '@pestouille/engine';

const progress: JobProgress = { actorId: 'lila', archetype: 'mage', element: 'fire', level: 3, points: 4, learned: [], masteredPassives: [] };
const context = { atSanctuary: true, chapter: 2, unlocked: ['healer'] as const };
const passive: JobSkill = { id: 'spark', job: 'mage', minLevel: 2, cost: 2, requires: [], passive: true };

it('[E487][E058][E443][E488] changement de métier au sanctuaire à partir du chapitre deux', () => {
    for (const locked of [{ ...context, chapter: 1 }, { ...context, atSanctuary: false }, { ...context, unlocked: [] }]) {
        expect(changeJob(progress, 'healer', locked)).toMatchObject({ ok: false, error: { code: 'locked_job' } });
    }
    expect(changeJob(progress, 'healer', context)).toMatchObject({ ok: true, value: { archetype: 'healer' } });
    expect(progress.archetype).toBe('mage');
});

it('[E487][E072][E444][E489] arbre de compétences, points débités une fois, maîtrise transférable', () => {
    const advanced: JobSkill = { ...passive, id: 'blast', cost: 3, requires: ['spark'], passive: false };
    expect(learnJobSkill(progress, advanced)).toMatchObject({ ok: false, error: { code: 'locked_skill' } });
    expect(learnJobSkill({ ...progress, level: 1 }, passive)).toMatchObject({ ok: false, error: { code: 'locked_skill' } });
    const learnt = learnJobSkill(progress, passive);
    if (!learnt.ok) throw new Error(learnt.error.message);
    expect(learnt.value).toMatchObject({ points: 2, learned: ['spark'], masteredPassives: ['spark'] });
    expect(learnJobSkill(learnt.value, advanced)).toMatchObject({ ok: false, error: { code: 'job_points' } });
    expect(learnJobSkill(learnt.value, passive)).toMatchObject({ ok: false, error: { code: 'already_learned' } });
    expect(changeJob(learnt.value, 'healer', context)).toMatchObject({ ok: true, value: { archetype: 'healer', masteredPassives: ['spark'] } });
    expect(progress.learned).toEqual([]);
    expect(progress.points).toBe(4);
});

it('[E487][E057][E490] Pestouille garde son archétype et sa voie débloque des compétences', () => {
    const dragon: JobProgress = { ...progress, actorId: 'pestouille', archetype: 'dragon', element: 'neutral' };
    const skill: JobSkill = { ...passive, job: 'dragon', element: 'fire' };
    expect(changeJob(dragon, 'healer', context)).toMatchObject({ ok: false, error: { code: 'dragon_archetype' } });
    expect(learnJobSkill(dragon, skill)).toMatchObject({ ok: false });
    const chosen = selectDragonPath(dragon, 'fire');
    if (!chosen.ok) throw new Error(chosen.error.message);
    expect(chosen.value).toMatchObject({ archetype: 'dragon', element: 'fire' });
    expect(learnJobSkill(chosen.value, skill).ok).toBe(true);
    expect(selectDragonPath(progress, 'fire').ok).toBe(false);
});

it('[E381] un niveau gagné par XP ouvre l’apprentissage d’une compétence de métier', () => {
    const initial: JobProgress = { ...progress, level: 1 };
    expect(learnJobSkill(initial, passive)).toMatchObject({ ok: false, error: { code: 'locked_skill' } });
    const gain = gainXp({ level: initial.level, xp: 19 }, 1);
    expect(gain).toEqual({ level: 2, xp: 20, levelsGained: 1 });
    expect(learnJobSkill({ ...initial, level: gain.level }, passive)).toMatchObject({
        ok: true, value: { level: 2, learned: ['spark'], points: 2 }
    });
});
