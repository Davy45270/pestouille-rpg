import { describe, expect, it } from 'vitest';
import { contentErrors, validateContent, type ContentBundle } from '@pestouille/content';
import { loadContent } from '../../scripts/load-content';

const bundle = loadContent('content');
const withPatch = (patch: Partial<ContentBundle>): ContentBundle => ({ ...bundle, ...patch });

describe('contenu du slice', () => {
    it('[E934][E385] T23 le contenu du dépôt est valide, sans référence orpheline', () => {
        expect(validateContent(bundle)).toEqual({ ok: true, value: bundle, events: [] });
        expect(bundle.creatures).toHaveLength(12);
    });
    it('propriété inconnue rejetée', () => {
        const errors = contentErrors(withPatch({ items: [...bundle.items, { id: 'odd', name: 'Bizarre', kind: 'material', price: 1, stackMax: 1, extra: true }] }));
        expect(errors.some(e => e.startsWith('items/odd:'))).toBe(true);
    });
    it('[E934] rencontre vers une créature absente', () => {
        const errors = contentErrors(withPatch({ encounters: [{ id: 'ghost', regionId: 'foret_murmures', enemies: [{ creatureId: 'nobody', level: 1 }], rewards: { xp: 1, gold: 1 }, boss: false }] }));
        expect(errors).toContain('encounters/ghost: créature inconnue nobody');
    });
    it('[E934] évolution vers une cible absente, compétence de métier absente, objet de récompense absent', () => {
        const creatures = bundle.creatures.map(c => (c as { id: string }).id === 'mossling'
            ? { ...(c as object), evolutions: [{ targetId: 'nothing', minLevel: 13, minAffinity: 55 }] } : c);
        expect(contentErrors(withPatch({ creatures }))).toContain('creatures/mossling: évolution vers nothing inconnue');
        const jobs = [{ id: 'bard', name: 'Barde', skills: ['lullaby'], growth: { hp: 1, mp: 1, attack: 1, defense: 1, magic: 1, resistance: 1, speed: 1, luck: 1 } }];
        expect(contentErrors(withPatch({ jobs }))).toContain('jobs/bard: compétence inconnue lullaby');
        const quests = [{ schemaVersion: 1, id: 'q', title: 'Q', steps: ['a'], rewards: { xp: 1, items: ['gold_crown'] } }];
        expect(contentErrors(withPatch({ quests }))).toContain('quests/q: objet inconnu gold_crown');
    });
    it('compétence de boss absente', () => {
        const bosses = [{ schemaVersion: 1, id: 'b', recruitable: false, hp: 10, phases: [{ id: 'A', hpAbovePercent: 0, skills: ['ghost_skill'] }], rewards: { xp: 1, items: [] } }];
        expect(contentErrors(withPatch({ bosses }))).toContain('bosses/b: compétence inconnue ghost_skill');
    });
});

it('[E447] le validateur de build refuse cycles et dépendances de quêtes absentes', () => {
    const quest = { schemaVersion: 1, title: 'Quête', steps: ['step_one'], rewards: { xp: 0, items: [] } };
    const root = { ...quest, id: 'root', dependencies: ['branch'] };
    const branch = { ...quest, id: 'branch' };
    expect(validateContent(withPatch({ quests: [root, branch] })).ok).toBe(true);
    for (const [quests, message] of [
        [[root, { ...branch, dependencies: ['root'] }], 'dépendance cyclique de quête : root'],
        [[root], 'dépendance de quête inconnue : branch']
    ] as const) {
        const result = validateContent(withPatch({ quests: [...quests] }));
        expect(result).toMatchObject({ ok: false, error: { code: 'invalid_content', message } });
    }
});

it('[E059] les coûts et prérequis de maîtrise sont explicites dans les données de métier validées', () => {
    const job = bundle.jobs.find(entry => (entry as { id: string }).id === 'mage') as object;
    const nodes = [
        { id: 'spark', minLevel: 2, cost: 1, requires: [], passive: true },
        { id: 'heal', minLevel: 4, cost: 2, requires: ['spark'], passive: false }
    ];
    const valid = withPatch({ jobs: [{ ...job, skillTree: nodes }] });
    expect(validateContent(valid).ok).toBe(true);
    expect(contentErrors(withPatch({ jobs: [{ ...job, skillTree: [{ ...nodes[0], cost: -1 }] }] }))).toContainEqual(
        expect.stringContaining('/skillTree/0/cost'));
    expect(contentErrors(withPatch({ jobs: [{ ...job, skillTree: [{ ...nodes[1], requires: ['missing'] }] }] }))).toContain(
        'jobs/mage: prérequis de compétence inconnu missing');
});
