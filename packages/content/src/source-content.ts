import { validateQuestDependencies, type ObjectiveKind, type QuestPlan } from '@pestouille/engine';
import { resolveBossId } from './aliases.ts';
import { sourceSchemaErrors, type SourceContentKind } from './source-schemas.ts';

const schemaByCollection = {
    creatures: 'creature', encounters: 'encounter', items: 'item', jobs: 'job', quests: 'quest', skills: 'skill'
} satisfies Record<string, SourceContentKind>;

type Collection = keyof typeof schemaByCollection;
export type SourceContent = Record<Collection, unknown[]>;

interface References {
    maps: readonly string[];
    bosses: readonly string[];
    encounters?: readonly string[];
    speakers?: readonly string[];
    puzzles?: readonly string[];
}

const objectiveKinds = { visit: 'explore', defeat: 'kill', collect: 'collect', talk: 'talk', solve: 'solve', recruit: 'recruit' } as const satisfies Record<string, ObjectiveKind>;
type SourceObjectiveKind = keyof typeof objectiveKinds;

interface SourceQuest {
    id: string;
    prerequisites: string[];
    objectives: { id: string; kind: SourceObjectiveKind; targetId: string; count: number }[];
    rewards: { xp?: number; gold?: number; items?: { itemId: string; quantity: number }[] };
}

interface Entry {
    id: string;
    evolutions?: { targetId: string; requiredItem?: string }[];
    enemies?: { creatureId: string }[];
    skills?: string[];
    prerequisites?: string[];
    effects?: string[];
    objectives?: SourceQuest['objectives'];
    rewards?: { items?: { itemId: string }[] };
}

export function sourceContentErrors(bundle: SourceContent, references: References): string[] {
    const errors: string[] = [];
    const entries = {} as Record<Collection, Entry[]>;
    const ids = {} as Record<Collection, Set<string>>;
    const collections = Object.keys(schemaByCollection) as Collection[];
    for (const collection of collections) {
        ids[collection] = new Set();
        entries[collection] = [];
        for (const [index, entry] of bundle[collection].entries()) {
            const diagnostics = sourceSchemaErrors(schemaByCollection[collection], entry);
            if (diagnostics.length > 0) {
                errors.push(...diagnostics.map(diagnostic => `${collection}[${index}]: ${diagnostic}`));
                continue;
            }
            const definition = entry as Entry;
            const { id } = definition;
            if (ids[collection].has(id)) errors.push(`${collection}/${id}: identifiant en double`);
            ids[collection].add(id);
            entries[collection].push(definition);
        }
    }
    const has = (label: string, id: string, known: ReadonlySet<string>): void => {
        if (!known.has(id)) errors.push(`${label}: référence inconnue ${id}`);
    };
    const maps = new Set(references.maps);
    const bosses = new Set(references.bosses);
    const speakers = new Set(references.speakers);
    const puzzles = new Set(references.puzzles);
    const targets = {
        visit: maps, defeat: new Set([...ids.creatures, ...ids.encounters, ...bosses, ...references.encounters ?? []]),
        recruit: ids.creatures, collect: ids.items, talk: speakers, solve: puzzles
    };
    const itemEffects = new Set(['heal', 'recruit_bonus']);
    for (const creature of entries.creatures) for (const evolution of creature.evolutions ?? []) {
        has(creature.id, evolution.targetId, ids.creatures);
        if (evolution.requiredItem !== undefined) has(creature.id, evolution.requiredItem, ids.items);
    }
    for (const encounter of entries.encounters) for (const enemy of encounter.enemies ?? []) has(encounter.id, enemy.creatureId, ids.creatures);
    for (const job of entries.jobs) for (const skill of job.skills ?? []) has(job.id, skill, ids.skills);
    for (const item of entries.items) for (const effect of item.effects ?? []) has(item.id, effect, itemEffects);
    for (const quest of entries.quests) {
        for (const objective of quest.objectives ?? []) {
            const kind = objective.kind;
            has(quest.id, kind === 'defeat' ? resolveBossId(objective.targetId) : objective.targetId, targets[kind]);
        }
        for (const item of quest.rewards?.items ?? []) has(quest.id, item.itemId, ids.items);
    }
    return [...errors, ...validateQuestDependencies(entries.quests.map(entry => ({ id: entry.id, dependencies: entry.prerequisites ?? [] })))];
}

/** Compile une quête de la source vers la machine à états du moteur. */
export function compileSourceQuest(entry: unknown): QuestPlan {
    const errors = sourceSchemaErrors('quest', entry);
    if (errors.length !== 0) throw new Error(`Quête source invalide : ${errors.join(', ')}`);
    const { id, prerequisites, objectives, rewards } = entry as SourceQuest;
    return {
        id, dependencies: [...prerequisites],
        objectives: objectives.map(({ id, kind, targetId, count }) => ({
            id, kind: objectiveKinds[kind], targetId: kind === 'defeat' ? resolveBossId(targetId) : targetId, quantity: count
        })),
        rewards: {
            xp: rewards.xp ?? 0, items: [],
            ...(rewards.gold === undefined ? {} : { gold: rewards.gold }),
            ...(rewards.items === undefined ? {} : { itemStacks: rewards.items.map(item => ({ ...item })) })
        }
    };
}
