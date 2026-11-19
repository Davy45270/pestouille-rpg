import { validateQuestDependencies, type Failure, type Result } from '@pestouille/engine';
// Validation du contenu : schémas JSON (ajv, brouillon 2020-12, propriétés inconnues refusées) puis références croisées.
import { Ajv2020 } from 'ajv/dist/2020.js';
import creature from './schemas/creature.schema.json' with { type: 'json' };
import skill from './schemas/skill.schema.json' with { type: 'json' };
import item from './schemas/item.schema.json' with { type: 'json' };
import job from './schemas/job.schema.json' with { type: 'json' };
import encounter from './schemas/encounter.schema.json' with { type: 'json' };
import quest from './schemas/quest.schema.json' with { type: 'json' };
import dialogues from './schemas/dialogues.schema.json' with { type: 'json' };
import balance from './schemas/encounter-balance.schema.json' with { type: 'json' };
import mvpEncounter from './schemas/mvp-encounter.schema.json' with { type: 'json' };
import sceneEvent from './schemas/scene-event.schema.json' with { type: 'json' };
import boss from './schemas/boss.schema.json' with { type: 'json' };

export interface ContentBundle {
    creatures: unknown[]; skills: unknown[]; items: unknown[]; jobs: unknown[];
    encounters: unknown[]; quests: unknown[]; bosses: unknown[];
}

const ajv = new Ajv2020({ allErrors: true, strict: true });
const validators = {
    creatures: ajv.compile(creature), skills: ajv.compile(skill), items: ajv.compile(item), jobs: ajv.compile(job),
    encounters: ajv.compile(encounter), quests: ajv.compile(quest), bosses: ajv.compile(boss)
};

type Rec = Record<string, unknown>;
const idOf = (x: unknown): string => (typeof x === 'object' && x !== null && typeof (x as Rec).id === 'string' ? (x as Rec).id as string : '?');
const strings = (x: unknown): string[] => (Array.isArray(x) ? x.filter((v): v is string => typeof v === 'string') : []);
const records = (x: unknown): Rec[] => (Array.isArray(x) ? x.filter((v): v is Rec => typeof v === 'object' && v !== null) : []);
const field = (x: unknown, key: string): unknown => (typeof x === 'object' && x !== null ? (x as Rec)[key] : undefined);

export function contentErrors(bundle: ContentBundle): string[] {
    const errors: string[] = [];
    for (const kind of Object.keys(validators) as (keyof ContentBundle)[]) {
        const seen = new Set<string>();
        for (const entry of bundle[kind]) {
            const id = idOf(entry);
            if (seen.has(id)) errors.push(`${kind}/${id}: identifiant en double`);
            seen.add(id);
            const check = validators[kind];
            if (!check(entry)) for (const e of check.errors ?? []) errors.push(`${kind}/${id}: ${e.instancePath || '/'} ${e.message ?? ''}`.trim());
        }
    }
    const ids = (kind: keyof ContentBundle): Set<string> => new Set(bundle[kind].map(idOf));
    const creatures = ids('creatures'), skills = ids('skills'), items = ids('items');
    for (const c of bundle.creatures) for (const ev of records(field(c, 'evolutions'))) {
        const target = String(ev.targetId);
        if (!creatures.has(target)) errors.push(`creatures/${idOf(c)}: évolution vers ${target} inconnue`);
    }
    for (const e of bundle.encounters) for (const en of records(field(e, 'enemies'))) {
        const target = String(en.creatureId);
        if (!creatures.has(target)) errors.push(`encounters/${idOf(e)}: créature inconnue ${target}`);
    }
    for (const j of bundle.jobs) {
        const learned = strings(field(j, 'skills'));
        for (const s of learned) if (!skills.has(s)) errors.push(`jobs/${idOf(j)}: compétence inconnue ${s}`);
        const tree = records(field(j, 'skillTree'));
        const knownTree = new Set(tree.map(idOf));
        if (knownTree.size !== tree.length) errors.push(`jobs/${idOf(j)}: compétence d’arbre en double`);
        for (const node of tree) {
            if (!learned.includes(idOf(node))) errors.push(`jobs/${idOf(j)}: compétence d’arbre inconnue ${idOf(node)}`);
            for (const prerequisite of strings(node.requires)) if (!knownTree.has(prerequisite)) {
                errors.push(`jobs/${idOf(j)}: prérequis de compétence inconnu ${prerequisite}`);
            }
        }
    }
    for (const kind of ['quests', 'bosses'] as const) for (const q of bundle[kind]) {
        for (const it of strings(field(field(q, 'rewards'), 'items'))) if (!items.has(it)) errors.push(`${kind}/${idOf(q)}: objet inconnu ${it}`);
    }
    for (const b of bundle.bosses) for (const ph of records(field(b, 'phases'))) {
        for (const s of strings(ph.skills)) if (!skills.has(s)) errors.push(`bosses/${idOf(b)}: compétence inconnue ${s}`);
    }
    errors.push(...validateQuestDependencies(bundle.quests.map(q => ({ id: idOf(q), dependencies: strings(field(q, 'dependencies')) }))));
    return errors;
}

/** Résultat métier de la validation, avec diagnostics dans le message en cas de rejet. */
export function validateContent(bundle: ContentBundle): Result<ContentBundle> | Failure {
    const errors = contentErrors(bundle);
    return errors.length === 0
        ? { ok: true, value: structuredClone(bundle), events: [] }
        : { ok: false, error: { code: 'invalid_content', message: errors.join('\n') } };
}

const checkDialogues = ajv.compile(dialogues);
ajv.addSchema(balance, 'encounter-balance.schema.json');
const checkBalance = ajv.compile({ $ref: 'encounter-balance.schema.json' });
const checkMvp = ajv.compile(mvpEncounter);
const checkEvent = ajv.compile(sceneEvent);

export function sceneContentErrors(scene: unknown, script: unknown, bundle?: ContentBundle): string[] {
    const errors: string[] = [];
    const knownEncounters = bundle && new Set([...bundle.encounters, ...bundle.bosses].map(idOf));
    const knownCreatures = bundle && new Set(bundle.creatures.map(idOf));
    if (!checkDialogues(script)) for (const error of checkDialogues.errors ?? []) {
        errors.push(`dialogues${error.instancePath}: ${error.message ?? ''}`);
    }
    for (const [node, definition] of Object.entries((field(scene, 'nodes') ?? {}) as Rec)) {
        const dialogueId = field(definition, 'dialogueId');
        if (dialogueId !== undefined && (typeof dialogueId !== 'string' || field(script, dialogueId) === undefined || field(definition, 'event') === undefined)) {
            errors.push(`scène/${node}: dialogue inconnu`);
        }
        const event = field(definition, 'event');
        if (event !== undefined && !checkEvent(event)) errors.push(`scène/${node}: événement déclaratif invalide`);
        const encounter = field(event, 'encounter');
        if (typeof encounter === 'string' && knownEncounters && !knownEncounters.has(encounter)) {
            errors.push(`scène/${node}: rencontre inconnue ${encounter}`);
        }
    }
    const bounds = (id: string, profile: { offense: [number, number] }): void => {
        const [min, max] = profile.offense;
        if (min > max) errors.push(`équilibrage/${id}: bornes inversées`);
    };
    for (const [id, profile] of Object.entries((field(scene, 'balance') ?? {}) as Rec)) {
        if (knownEncounters && !knownEncounters.has(id)) errors.push(`équilibrage/${id}: rencontre inconnue`);
        if (!checkBalance(profile)) {
            for (const error of checkBalance.errors ?? []) errors.push(`équilibrage/${id}${error.instancePath}: ${error.message ?? ''}`);
            continue;
        }
        bounds(id, profile as { offense: [number, number] });
    }
    type Profile = { offense: [number, number] };
    for (const [id, entry] of Object.entries((field(scene, 'mvpEncounters') ?? {}) as Rec)) {
        if (knownEncounters && !knownEncounters.has(id)) errors.push(`MVP/${id}: rencontre inconnue`);
        if (!checkMvp(entry)) {
            for (const error of checkMvp.errors ?? []) errors.push(`MVP/${id}${error.instancePath}: ${error.message ?? ''}`);
            continue;
        }
        const { balance, tacticalBalance, reinforcements } = entry as {
            balance: Profile; tacticalBalance?: Profile; reinforcements: { creatureId: string }[]
        };
        bounds(id, balance);
        if (tacticalBalance) bounds(`${id}/tactique`, tacticalBalance);
        for (const { creatureId } of reinforcements) if (knownCreatures && !knownCreatures.has(creatureId)) {
            errors.push(`MVP/${id}: renfort inconnu ${creatureId}`);
        }
    }
    return errors;
}
