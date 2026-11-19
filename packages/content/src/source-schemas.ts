import { Ajv2020 } from 'ajv/dist/2020.js';
import creature from './schemas/v1.0/creature.schema.json' with { type: 'json' };
import encounter from './schemas/v1.0/encounter.schema.json' with { type: 'json' };
import item from './schemas/v1.0/item.schema.json' with { type: 'json' };
import job from './schemas/v1.0/job.schema.json' with { type: 'json' };
import map from './schemas/v1.0/map.schema.json' with { type: 'json' };
import point from './schemas/v1.0/point.schema.json' with { type: 'json' };
import quest from './schemas/v1.0/quest.schema.json' with { type: 'json' };
import skill from './schemas/v1.0/skill.schema.json' with { type: 'json' };
import stats from './schemas/v1.0/stats.schema.json' with { type: 'json' };

const schemas = { creature, encounter, item, job, map, point, quest, skill, stats };
export type SourceContentKind = keyof typeof schemas;

const ajv = new Ajv2020({ allErrors: true, strict: true });
for (const [kind, schema] of Object.entries(schemas)) ajv.addSchema(schema, `${kind}.schema.json`);

const validators = Object.fromEntries(Object.entries(schemas).map(([kind]) => [kind, ajv.getSchema(`${kind}.schema.json`)]));

export function sourceSchemaErrors(kind: SourceContentKind, entry: unknown): string[] {
    const validate = validators[kind];
    if (!validate) throw new Error(`Schéma source inconnu : ${kind}`);
    return validate(entry) ? [] : (validate.errors ?? []).map(error => `${error.instancePath || '/'} ${error.message ?? ''}`.trim());
}
