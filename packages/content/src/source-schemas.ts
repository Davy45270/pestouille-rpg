import {
    sourceCreature, sourceEncounter, sourceItem, sourceJob, sourceMap,
    sourcePoint, sourceQuest, sourceSkill, sourceStats
} from './generated/validators.mjs';

const validators = {
    creature: sourceCreature, encounter: sourceEncounter, item: sourceItem, job: sourceJob,
    map: sourceMap, point: sourcePoint, quest: sourceQuest, skill: sourceSkill, stats: sourceStats
};
export type SourceContentKind = keyof typeof validators;

export function sourceSchemaErrors(kind: SourceContentKind, entry: unknown): string[] {
    if (!Object.hasOwn(validators, kind)) throw new Error(`Schéma source inconnu : ${kind}`);
    const validate = validators[kind];
    return validate(entry) ? [] : (validate.errors ?? []).map(error => `${error.instancePath || '/'} ${error.message ?? ''}`.trim());
}
