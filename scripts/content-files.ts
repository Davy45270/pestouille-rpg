import { readdirSync } from 'node:fs';
import { join } from 'node:path';
import type { ValidateFunction } from 'ajv';
import * as schemas from '../packages/content/src/generated/validators.mjs';
import { readContent } from './load-content.ts';

const collections = {
    creatures: schemas.creature, encounters: schemas.encounter, items: schemas.item, jobs: schemas.job,
    quests: schemas.quest, skills: schemas.skill, bosses: schemas.boss
};
const source = {
    creatures: schemas.sourceCreature, encounters: schemas.sourceEncounter, items: schemas.sourceItem,
    jobs: schemas.sourceJob, quests: schemas.sourceQuest, skills: schemas.sourceSkill
};
const files: Record<string, ValidateFunction> = {
    'echelles.json': schemas.echelles,
    'dialogues/personnages.json': schemas.personnages,
    'v1.0/localisation.json': schemas.sourceLocalisation,
    'v1.0/references.json': schemas.sourceReferences,
    'world/first_flame.json': schemas.worldOverlay,
    'world/world_graph.json': schemas.worldGraph,
    'world/mvp-decor.json': schemas.mapDecor,
    'world/mvp-locations.json': schemas.mapLocations
};

export function contentValidator(path: string): ValidateFunction | undefined {
    if (Object.hasOwn(files, path)) return files[path];
    if (/^tiled\/[^/]+\.json$/.test(path)) return schemas.tiledMap;
    if (/^maps\/[^/]+\/[^/]+\.json$/.test(path)) return schemas.sourceMap;
    if (/^scenes\/[^/]+\.json$/.test(path)) return schemas.scene;
    if (/^dialogues\/[^/]+\.json$/.test(path)) return schemas.dialogues;
    const [, version, collection] = /^(v1\.0\/)?([^/]+)\/[^/]+\.json$/.exec(path) ?? [];
    const group: Record<string, ValidateFunction> = version ? source : collections;
    return collection && Object.hasOwn(group, collection) ? group[collection] : undefined;
}

export function contentFileErrors(root: string): string[] {
    return readdirSync(root, { recursive: true, encoding: 'utf8' })
        .filter(path => path.endsWith('.json')).sort().flatMap(path => {
            const check = contentValidator(path);
            if (!check) return [`${path} : schéma absent`];
            if (check(readContent(join(root, path)))) return [];
            return (check.errors ?? []).map(error => `${path}${error.instancePath} : ${error.message ?? ''}`);
        });
}
