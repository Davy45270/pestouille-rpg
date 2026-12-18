import { validateQuestDependencies, type Failure, type Result } from '@pestouille/engine';
// Validation du contenu : schémas JSON (ajv, brouillon 2020-12, propriétés inconnues refusées) puis références croisées.
import {
    boss, creature, dialogues as checkDialogues, encounter, encounterBalance as checkBalance,
    item, job, mvpEncounter as checkMvp, quest, questSceneEvents as checkQuestEvents, sceneEvent as checkEvent, skill
} from './generated/validators.mjs';

export interface ContentBundle {
    creatures: unknown[]; skills: unknown[]; items: unknown[]; jobs: unknown[];
    encounters: unknown[]; quests: unknown[]; bosses: unknown[];
}

const validators = {
    creatures: creature, skills: skill, items: item, jobs: job,
    encounters: encounter, quests: quest, bosses: boss
};

type Rec = Record<string, unknown>;
const idOf = (x: unknown): string => (typeof x === 'object' && x !== null && typeof (x as Rec).id === 'string' ? (x as Rec).id as string : '?');
const strings = (x: unknown): string[] => (Array.isArray(x) ? x.filter((v): v is string => typeof v === 'string') : []);
const records = (x: unknown): Rec[] => (Array.isArray(x) ? x.filter((v): v is Rec => typeof v === 'object' && v !== null) : []);
const field = (x: unknown, key: string): unknown => (typeof x === 'object' && x !== null ? (x as Rec)[key] : undefined);

export function contentErrors(bundle: ContentBundle): string[] {
    const errors: string[] = [];
    for (const kind of Object.keys(validators) as (keyof ContentBundle)[]) {
        const directory = kind === 'creatures' ? 'monsters' : kind;
        const seen = new Set<string>();
        for (const entry of bundle[kind]) {
            const id = idOf(entry);
            if (seen.has(id)) errors.push(`${directory}/${id}: identifiant en double`);
            seen.add(id);
            const check = validators[kind];
            if (!check(entry)) for (const e of check.errors ?? []) errors.push(`${directory}/${id}: ${e.instancePath || '/'} ${e.message ?? ''}`.trim());
        }
    }
    const ids = (kind: keyof ContentBundle): Set<string> => new Set(bundle[kind].map(idOf));
    const creatures = ids('creatures'), skills = ids('skills'), items = ids('items');
    for (const c of bundle.creatures) {
        for (const skillId of strings(field(c, 'skills'))) {
            if (!skills.has(skillId)) errors.push(`monsters/${idOf(c)}: compétence inconnue ${skillId}`);
        }
        for (const ev of records(field(c, 'evolutions'))) {
            const target = String(ev.targetId);
            if (!creatures.has(target)) errors.push(`monsters/${idOf(c)}: évolution vers ${target} inconnue`);
            if (typeof ev.requiredItem === 'string' && !items.has(ev.requiredItem)) {
                errors.push(`monsters/${idOf(c)}: objet d’évolution inconnu ${ev.requiredItem}`);
            }
        }
    }
    for (const e of bundle.encounters) for (const en of records(field(e, 'enemies'))) {
        const target = String(en.creatureId);
        if (!creatures.has(target)) errors.push(`encounters/${idOf(e)}: créature inconnue ${target}`);
    }
    for (const encounter of bundle.encounters) {
        for (const itemId of Object.keys(field(field(encounter, 'rewards'), 'loot') ?? {})) {
            if (!items.has(itemId)) errors.push(`encounters/${idOf(encounter)}: butin inconnu ${itemId}`);
        }
        const lesson = field(field(encounter, 'lesson'), 'skill');
        if (typeof lesson === 'string' && !skills.has(lesson)) errors.push(`encounters/${idOf(encounter)}: compétence inconnue ${lesson}`);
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

export function sceneContentErrors(scene: unknown, script: unknown, bundle?: ContentBundle): string[] {
    const errors: string[] = [];
    const knownEncounters = bundle && new Set([...bundle.encounters, ...bundle.bosses].map(idOf));
    const knownCreatures = bundle && new Set(bundle.creatures.map(idOf));
    if (!checkDialogues(script)) for (const error of checkDialogues.errors ?? []) {
        errors.push(`dialogues${error.instancePath}: ${error.message ?? ''}`);
    }
    // Les répliques conditionnées ne sont résolues que pour un dialogue seul dans son événement (game-data.ts).
    for (const node of Object.values(field(scene, 'nodes') ?? {})) {
        const ids = strings(field(node, 'dialogueIds'));
        for (const id of ids.length > 1 ? ids : []) {
            if (field(field(script, id), 'conditions') !== undefined) errors.push(`dialogues/${id}/conditions: dialogue non seul`);
        }
    }
    if (typeof script === 'object' && script !== null) {
        for (const [id, entry] of Object.entries(script)) {
            const conditions = field(entry, 'conditions');
            if (typeof conditions === 'object' && conditions !== null) {
                // Forme vérifiée ici plutôt que par le schéma : le validateur compilé reste léger dans les scripts livrés.
                for (const [index, condition] of Object.entries(conditions)) {
                    if (!/^(0|[1-9][0-9]*)$/.test(index) || typeof condition !== 'string' || !/^!?[a-z][a-z0-9_-]{2,63}$/.test(condition)) {
                        errors.push(`dialogues/${id}/conditions/${index}: condition invalide (drapeau ou !drapeau)`);
                    }
                    for (const locale of ['fr', 'en']) {
                        if (strings(field(entry, locale))[Number(index)] === undefined) {
                            errors.push(`dialogues/${id}/conditions/${index}: réplique absente (${locale})`);
                        }
                    }
                }
            }
            const tons = field(entry, 'tons');
            if (typeof tons !== 'object' || tons === null) continue;
            for (const index of Object.keys(tons)) {
                for (const locale of ['fr', 'en']) {
                    const line = strings(field(entry, locale))[Number(index)];
                    if (line === undefined || !/^Pestouille\s*:/u.test(line)) {
                        errors.push(`dialogues/${id}/tons/${index}: réplique de Pestouille absente (${locale})`);
                    }
                }
            }
        }
    }
    const playedIds = new Set<string>();
    const dependencies: [string, string][] = [];
    const verifyDialogue = (path: string, id: unknown): void => {
        if (typeof id !== 'string' || field(script, id) === undefined) errors.push(`${path}: dialogue inconnu`);
    };
    const verifyEvent = (path: string, event: unknown): void => {
        const encounter = field(event, 'encounter');
        if (typeof encounter === 'string' && knownEncounters && !knownEncounters.has(encounter)) {
            errors.push(`${path}: rencontre inconnue ${encounter}`);
        }
        for (const choice of records(field(event, 'choices'))) {
            if (choice.dialogueId !== undefined) verifyDialogue(path, choice.dialogueId);
        }
        for (const id of Object.values((field(event, 'jobDialogues') ?? {}) as Rec)) verifyDialogue(path, id);
    };
    for (const [node, definition] of Object.entries((field(scene, 'nodes') ?? {}) as Rec)) {
        const path = `scène/${node}`;
        const dialogueId = field(definition, 'dialogueId');
        const event = field(definition, 'event');
        if (dialogueId !== undefined) {
            if (event === undefined) errors.push(`${path}: dialogue inconnu`);
            else verifyDialogue(path, dialogueId);
        }
        const dialogueIds = field(definition, 'dialogueIds');
        if (dialogueIds !== undefined) {
            if (!Array.isArray(dialogueIds) || event === undefined) errors.push(`${path}: liste de dialogues invalide`);
            else for (const id of dialogueIds) verifyDialogue(path, id);
        }
        if (event !== undefined && !checkEvent(event)) errors.push(`${path}: événement déclaratif invalide`);
        verifyEvent(path, event);
        const questEvents = field(definition, 'questEvents');
        if (questEvents !== undefined && !checkQuestEvents(questEvents)) {
            errors.push(`${path}: événements de quête invalides`);
            continue;
        }
        for (const entry of records(questEvents)) {
            const id = idOf(entry);
            const eventPath = `${path}/${id}`;
            if (playedIds.has(id)) errors.push(`${eventPath}: identifiant d’événement en double`);
            playedIds.add(id);
            for (const dependency of strings(entry.after)) dependencies.push([eventPath, dependency]);
            if (entry.dialogueId !== undefined) verifyDialogue(eventPath, entry.dialogueId);
            verifyEvent(eventPath, entry.event);
        }
    }
    for (const [path, id] of dependencies) if (!playedIds.has(id)) errors.push(`${path}: événement précédent inconnu ${id}`);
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
