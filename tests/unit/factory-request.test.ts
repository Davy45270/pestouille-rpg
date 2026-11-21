// Contrat d'une demande à la chaîne de production (factory) : seul le contrat reste dans le jeu, la chaîne
// elle-même vit dans un autre projet. Validation stricte AJV (brouillon 2020-12, mode strict).
import { readFileSync } from 'node:fs';
import { Ajv2020 } from 'ajv/dist/2020.js';
import { describe, expect, it } from 'vitest';

const schema = JSON.parse(readFileSync('contracts/factory_request.schema.json', 'utf8')) as object;
const example = JSON.parse(readFileSync('contracts/examples/request_creature.json', 'utf8')) as Record<string, unknown>;
const validate = new Ajv2020({ allErrors: true, strict: true }).compile(schema);
const ok = (request: unknown): boolean => validate(request);
const variant = (patch: (r: Record<string, unknown> & { constraints: Record<string, unknown> }) => void): unknown => {
    const r = structuredClone(example) as Record<string, unknown> & { constraints: Record<string, unknown> };
    patch(r);
    return r;
};

describe('contrat factory_request', () => {
    it('[E1000] l’exemple de la spec est valide', () => expect(ok(example)).toBe(true));
    it('[E944] propriété inconnue rejetée, à la racine comme dans constraints', () => {
        expect(ok(variant(r => { r.extra = 1; }))).toBe(false);
        expect(ok(variant(r => { r.constraints.extra = 1; }))).toBe(false);
    });
    it('[E945] chaque champ obligatoire manquant est rejeté', () => {
        for (const key of ['schemaVersion', 'id', 'goal', 'game', 'constraints', 'deliverables']) {
            const partial = Object.fromEntries(Object.entries(example).filter(([k]) => k !== key));
            expect(ok(partial), key).toBe(false);
        }
    });
    it('[E946] schemaVersion vaut 1', () => {
        expect(ok(variant(r => { r.schemaVersion = 2; }))).toBe(false);
        expect(ok(variant(r => { r.schemaVersion = '1'; }))).toBe(false);
    });
    it('[E947] id est une chaîne non vide', () => {
        expect(ok(variant(r => { r.id = ''; }))).toBe(false);
        expect(ok(variant(r => { r.id = 7; }))).toBe(false);
        expect(ok(variant(r => { r.id = 'x'; }))).toBe(true);
    });
    it('[E948] goal compte au moins 5 caractères', () => {
        expect(ok(variant(r => { r.goal = 'abcd'; }))).toBe(false);
        expect(ok(variant(r => { r.goal = 'abcde'; }))).toBe(true);
    });
    it('[E949] game vaut pestouille-rpg', () => expect(ok(variant(r => { r.game = 'autre-jeu'; }))).toBe(false));
    it('[E950] constraints exige headless, maxRetries et humanReviewBeforeMerge', () => {
        for (const key of ['headless', 'maxRetries', 'humanReviewBeforeMerge']) {
            expect(ok(variant(r => { r.constraints = Object.fromEntries(Object.entries(r.constraints).filter(([k]) => k !== key)); })), key).toBe(false);
        }
        expect(ok(variant(r => { r.constraints.humanReviewBeforeMerge = false; }))).toBe(false);
        expect(ok(variant(r => { delete r.constraints.maxRuntimeMinutes; }))).toBe(true);
    });
    it('[E951] deliverables est une liste non vide de chaînes', () => {
        expect(ok(variant(r => { r.deliverables = []; }))).toBe(false);
        expect(ok(variant(r => { r.deliverables = [3]; }))).toBe(false);
        expect(ok(variant(r => { r.deliverables = 'tests'; }))).toBe(false);
    });
    it('[E952] headless vaut true', () => expect(ok(variant(r => { r.constraints.headless = false; }))).toBe(false));
    it('[E953] maxRetries est un entier de 0 à 5', () => {
        for (const [value, valid] of [[0, true], [5, true], [6, false], [-1, false], [2.5, false]] as const) {
            expect(ok(variant(r => { r.constraints.maxRetries = value; })), String(value)).toBe(valid);
        }
    });
    it('[E955] maxRuntimeMinutes, s’il est donné, est un entier ≥ 1', () => {
        expect(ok(variant(r => { r.constraints.maxRuntimeMinutes = 0; }))).toBe(false);
        expect(ok(variant(r => { r.constraints.maxRuntimeMinutes = 1.5; }))).toBe(false);
        expect(ok(variant(r => { r.constraints.maxRuntimeMinutes = 1; }))).toBe(true);
    });
});
