// Schéma de quête d'origine (contrat de David, conservé octet pour octet) : chaque contrainte d'un objectif et d'un
// objet de récompense est exercée SEULE, sur une quête par ailleurs valide, et doit être refusée par AJV au bon endroit.
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { Ajv2020, type ErrorObject } from 'ajv/dist/2020.js';
import { sourceSchemaErrors } from '@pestouille/content';
import { describe, expect, it } from 'vitest';

const SCHEMA = 'packages/content/src/schemas/v1.0/quest.schema.json';
// Empreinte du fichier de l'archive d'origine (contracts/schemas/quest.schema.json).
const ORIGINAL_SHA256 = 'e1c8606577567d739abc9093589182d3c618780d5813bdd7ff5544bd2e5cc38e';
const raw = readFileSync(SCHEMA, 'utf8');
const validate = new Ajv2020({ allErrors: true, strict: true }).compile(JSON.parse(raw) as object);

const objective = { id: 'reach_forest', kind: 'visit', targetId: 'foret_murmures_overworld', count: 1 };
const reward = { itemId: 'healing_herb', quantity: 3 };
const quest = (objectives: unknown[], items: unknown[] = [reward]) => ({
    id: 'quest_first_flame', title: 'La première flamme', prerequisites: [],
    objectives: [objective, ...objectives], rewards: { xp: 250, gold: 100, items }
});
const errors = (entry: unknown): Pick<ErrorObject, 'instancePath' | 'keyword'>[] =>
    validate(entry) ? [] : (validate.errors ?? []).map(({ instancePath, keyword }) => ({ instancePath, keyword }));

// Un seul refus, à l'endroit attendu, et le validateur du dépôt refuse le même document.
function refused(entry: unknown, instancePath: string, keyword: string): void {
    expect(errors(entry)).toEqual([{ instancePath, keyword }]);
    expect(sourceSchemaErrors('quest', entry)).toEqual([expect.stringMatching(new RegExp(`^${instancePath} `))]);
}

it('[E624][E625] le schéma exercé est celui de l’archive d’origine', () => {
    expect(createHash('sha256').update(raw).digest('hex')).toBe(ORIGINAL_SHA256);
});

describe('[E624] objectifs de quête contraints comme dans le contrat', () => {
    it('[E624] accepte des objectifs bien formés de chaque sorte, quantité 1 et au-delà', () => {
        const kinds = ['defeat', 'collect', 'talk', 'visit', 'solve', 'recruit'];
        const all = kinds.map((kind, i) => ({ id: `obj_${kind}`, kind, targetId: `cible_${i}`, count: i + 1 }));
        expect(errors(quest(all))).toEqual([]);
        expect(sourceSchemaErrors('quest', quest(all))).toEqual([]);
    });
    it('[E624] refuse count à 0', () => {
        refused(quest([{ ...objective, id: 'collect_herbs', kind: 'collect', count: 0 }]), '/objectives/1/count', 'minimum');
    });
    it('[E624] refuse un count non entier', () => {
        refused(quest([{ ...objective, id: 'collect_herbs', kind: 'collect', count: 1.5 }]), '/objectives/1/count', 'type');
    });
    it('[E624] refuse un kind hors énumération', () => {
        refused(quest([{ ...objective, id: 'escort_nox', kind: 'escort' }]), '/objectives/1/kind', 'enum');
    });
    it('[E624] refuse un targetId mal formé', () => {
        for (const targetId of ['Foret', 'ab', '9foret', 'foret murmures', 'a'.repeat(65), '']) {
            refused(quest([{ ...objective, id: 'reach_temple', targetId }]), '/objectives/1/targetId', 'pattern');
        }
    });
    it('[E624] refuse un champ inconnu dans un objectif', () => {
        refused(quest([{ ...objective, id: 'reach_temple', optional: true }]), '/objectives/1', 'additionalProperties');
    });
});

describe('[E625] objets de récompense contraints comme dans le contrat', () => {
    it('[E625] accepte une récompense sans objet et une récompense à plusieurs objets', () => {
        expect(errors(quest([], []))).toEqual([]);
        expect(errors(quest([], [reward, { itemId: 'root_key', quantity: 1 }]))).toEqual([]);
    });
    it('[E625] refuse un itemId mal formé', () => {
        for (const itemId of ['Herbe', 'ab', '1herb', 'healing herb', 'a'.repeat(65)]) {
            refused(quest([], [{ ...reward, itemId }]), '/rewards/items/0/itemId', 'pattern');
        }
    });
    it('[E625] refuse une quantité nulle', () => {
        refused(quest([], [{ ...reward, quantity: 0 }]), '/rewards/items/0/quantity', 'minimum');
    });
    it('[E625] refuse une quantité non entière', () => {
        refused(quest([], [{ ...reward, quantity: 2.5 }]), '/rewards/items/0/quantity', 'type');
    });
    it('[E625] refuse un objet sans identifiant ou sans quantité', () => {
        refused(quest([], [{ quantity: 1 }]), '/rewards/items/0', 'required');
        refused(quest([], [{ itemId: 'healing_herb' }]), '/rewards/items/0', 'required');
    });
    it('[E625] refuse un champ inconnu dans un objet de récompense', () => {
        refused(quest([], [{ ...reward, rarity: 'rare' }]), '/rewards/items/0', 'additionalProperties');
    });
});
