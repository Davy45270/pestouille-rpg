import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import boss from '../../content/bosses/roncier.json';
import { resolveBossId, sourceSchemaErrors, type SourceContentKind } from '@pestouille/content';

const read = (path: string) => readFileSync(new URL(path, import.meta.url), 'utf8');

const fixtures: Record<SourceContentKind, Record<string, unknown>> = {
    creature: {"id": "mossling", "name": "Moussin", "element": "earth", "recruitable": true, "baseChance": 40, "baseStats": {"hp": 40, "mp": 10, "attack": 14, "defense": 10, "magic": 12, "resistance": 10, "speed": 12, "luck": 8}, "evolutions": [{"targetId": "groveguard", "minLevel": 13, "minAffinity": 55}]},
    encounter: {"id": "forest_intro", "regionId": "foret_murmures", "enemies": [{"creatureId": "mossling", "level": 3}, {"creatureId": "flameling", "level": 3}], "rewards": {"xp": 35, "gold": 12}, "boss": false},
    item: {"id": "healing_herb", "name": "Herbe soignante", "kind": "consumable", "price": 15, "stackMax": 99, "effects": ["heal"]},
    job: {"id": "warrior", "name": "Warrior", "skills": ["basic_attack"], "growth": {"hp": 3, "mp": 2, "attack": 2, "defense": 2, "magic": 2, "resistance": 2, "speed": 2, "luck": 1}},
    quest: {"id": "quest_first_flame", "title": "La première flamme", "prerequisites": [], "objectives": [{"id": "reach_forest", "kind": "visit", "targetId": "foret_murmures_overworld", "count": 1}, {"id": "defeat_root_guardian", "kind": "defeat", "targetId": "boss_foret_murmures", "count": 1}], "rewards": {"xp": 250, "gold": 100, "items": [{"itemId": "healing_herb", "quantity": 3}]}},
    skill: {"id": "basic_attack", "name": "Attaque", "element": "neutral", "mpCost": 0, "power": 15, "target": "enemy", "effects": ["damage"]},
    point: {"x": 0, "y": 2},
    stats: {"hp": 40, "mp": 10, "attack": 14, "defense": 10, "magic": 12, "resistance": 10, "speed": 12, "luck": 8},
    map: {"id": "foret_test", "regionId": "foret_murmures", "width": 8, "height": 8, "tileSize": 16, "terrain": ["........", "........", "........", "........", "........", "........", "........", "........"], "spawn": {"x": 0, "y": 0}, "exits": [{"id": "arrivee", "at": {"x": 1, "y": 0}, "targetMapId": "foret_autre", "targetSpawn": "spawn_entree"}], "entities": [{"id": "veilleur", "kind": "npc", "at": {"x": 0, "y": 1}}]},
};

function contract(kind: SourceContentKind, extraId: string, requiredId: string, fields: readonly (readonly [string, string, readonly unknown[]])[]): void {
    describe(kind, () => {
        const valid = fixtures[kind];
        it(`[${extraId}] accepte la fixture et rejette une propriété inconnue`, () => {
            expect(sourceSchemaErrors(kind, valid)).toEqual([]);
            expect(sourceSchemaErrors(kind, { ...valid, unknown: true })).toEqual([expect.stringContaining('additional properties')]);
        });
        it(`[${requiredId}] exige chaque champ obligatoire`, () => {
            for (const name of Object.keys(valid)) {
                const missing = Object.fromEntries(Object.entries(valid).filter(([key]) => key !== name));
                expect(sourceSchemaErrors(kind, missing), name).toEqual([expect.stringContaining(`required property '${name}'`)]);
            }
        });
        for (const [id, name, invalid] of fields) {
            it(`[${id}] contrôle ${name}`, () => {
                expect(sourceSchemaErrors(kind, valid)).toEqual([]);
                for (const value of invalid) expect(sourceSchemaErrors(kind, { ...valid, [name]: value }), name).not.toEqual([]);
            });
        }
    });
}

contract('creature', 'E573', 'E574', [
    ["E575", "id", ["", "ab", "1abc", "aBz", "a z", "aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa", 55]],
    ["E576", "name", ["", 42]],
    ["E577", "element", ["inconnu"]],
    ["E578", "recruitable", [0, "true"]],
    ["E579", "baseChance", [1.5, "1", -1, 86]],
    ["E580", "baseStats", [null, {"interdit": 1}]],
    ["E581", "evolutions", [null, {}, [{}], [false], [{"targetId": "groveguard", "minLevel": 1, "minAffinity": 101}]]],
]);

contract('encounter', 'E582', 'E583', [
    ["E584", "id", ["", "ab", "1abc", "aBz", "a z", "aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa", 55]],
    ["E585", "regionId", ["", "ab", "1abc", "aBz", "a z", "aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa", 55]],
    ["E586", "enemies", [null, {}, [], [{}], [false], [{"creatureId": "mossling", "level": 51}]]],
    ["E587", "rewards", [null, {"autre": false}, {"xp": null, "gold": null}]],
    ["E588", "boss", [0, "true"]],
]);

contract('item', 'E589', 'E590', [
    ["E591", "id", ["", "ab", "1abc", "aBz", "a z", "aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa", 55]],
    ["E592", "name", [42, null]],
    ["E593", "kind", ["inconnu"]],
    ["E594", "price", [1.5, "1", -1]],
    ["E595", "stackMax", [1.5, "1", 0]],
    ["E596", "effects", [null, {}, [42], [null]]],
]);

contract('job', 'E597', 'E598', [
    ["E599", "id", ["", "ab", "1abc", "aBz", "a z", "aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa", 55]],
    ["E600", "name", [42, null]],
    ["E601", "skills", [null, {}, [""], ["ab"], ["1abc"], ["aBz"], ["a z"], ["aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa"], [55]]],
    ["E602", "growth", [null, {"interdit": 1}]],
    ["E603", "unlockFlag", [42, null]],
]);

contract('map', 'E604', 'E605', [
    ["E606", "id", ["", "ab", "1abc", "aBz", "a z", "aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa", 55]],
    ["E607", "regionId", ["", "ab", "1abc", "aBz", "a z", "aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa", 55]],
    ["E608", "width", [1.5, "1", 7, 129]],
    ["E609", "height", [1.5, "1", 7, 129]],
    ["E610", "tileSize", [17]],
    ["E611", "terrain", [null, {}, [42], [null]]],
    ["E612", "spawn", [null, {"interdit": 1}]],
    ["E613", "exits", [null, {}, [{}], [false]]],
    ["E614", "entities", [null, {}, [{}], [false]]],
]);

contract('point', 'E615', 'E616', [
    ["E617", "x", [1.5, "1", -1]],
    ["E618", "y", [1.5, "1", -1]],
]);

contract('quest', 'E619', 'E620', [
    ["E621", "id", ["", "ab", "1abc", "aBz", "a z", "aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa", 55]],
    ["E622", "title", [42, null]],
    ["E623", "prerequisites", [null, {}, [""], ["ab"], ["1abc"], ["aBz"], ["a z"], ["aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa"], [55]]],
    ["E624", "objectives", [null, {}, [], [{}], [false]]],
    ["E625", "rewards", [null, {"autre": false}, {"xp": null, "gold": null, "items": null}, {"xp": -1}, {"items": [{"itemId": "healing_herb", "quantity": 0}]}]],
]);

contract('skill', 'E626', 'E627', [
    ["E628", "id", ["", "ab", "1abc", "aBz", "a z", "aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa", 55]],
    ["E629", "name", [42, null]],
    ["E630", "element", [42, null]],
    ["E631", "mpCost", [1.5, "1", -1]],
    ["E632", "power", [1.5, "1", -1]],
    ["E633", "target", ["inconnu"]],
    ["E634", "effects", [null, {}, ["inconnu"]]],
]);

contract('stats', 'E635', 'E636', [
    ["E637", "hp", [1.5, "1", -1, 10000]],
    ["E638", "mp", [1.5, "1", -1, 10000]],
    ["E639", "attack", [1.5, "1", -1, 10000]],
    ["E640", "defense", [1.5, "1", -1, 10000]],
    ["E641", "magic", [1.5, "1", -1, 10000]],
    ["E642", "resistance", [1.5, "1", -1, 10000]],
    ["E643", "speed", [1.5, "1", -1, 10000]],
    ["E644", "luck", [1.5, "1", -1, 10000]],
]);

it('[E645] les identifiants préservent les bornes et les caractères du contrat', () => {
    const valid = ['abc', 'a_b-9', 'a'.repeat(64)];
    for (const kind of ['creature', 'encounter', 'item', 'job', 'map', 'quest', 'skill'] as const) {
        for (const id of valid) expect(sourceSchemaErrors(kind, { ...fixtures[kind], id })).toEqual([]);
        for (const id of ['ab', 'a'.repeat(65), '1ab', 'a.b', 'a B']) {
            expect(sourceSchemaErrors(kind, { ...fixtures[kind], id })).toContainEqual(expect.stringContaining('/id'));
        }
    }
});

it('[E464][E646] les neuf schémas source sont conservés octet pour octet', () => {
    // Empreintes calculées sur les neuf fichiers de l’archive originale de David.
    const expected = {
        creature: '8d72dc64f06084274a4711e14cf130e6cbe8e7cb0653b1e789906c464ea94d4e',
        encounter: '173004f5539e8eb8be83b00ded9737bf1f7f29218c5fbf1a5c600111973fed61',
        item: 'ecc543dda3b18d836ba8d7d92adf4e225c304983084aeaaf998518c92f9a814c',
        job: '4ca0977a80b8dc82b146b5209f589a44df680a0ece589a23f7f7561956e046af',
        map: '9f54b0fdaca94c636a1c5422ebdb2cf0dbe302ccd727617ae6e1305b44717594',
        point: 'fa64edbc2bfac094c3a57f32829f457c0e96545a08353a9eca880f260f0c25a3',
        quest: 'e1c8606577567d739abc9093589182d3c618780d5813bdd7ff5544bd2e5cc38e',
        skill: '61827c73fc30e599a60fc6afe60be929e8e713f98b056e03e19fb5c9c46cc864',
        stats: '28b9cd1cdbc5e455b4121b06ba15175355867f352b5428290da23ab50700d387',
    };
    for (const [kind, hash] of Object.entries(expected)) {
        const text = read(`../../packages/content/src/schemas/v1.0/${kind}.schema.json`);
        expect(text).toContain('https://json-schema.org/draft/2020-12/schema');
        expect(createHash('sha256').update(text).digest('hex'), kind).toBe(hash);
    }
});

it('la table d’alias identifie le gardien de la forêt comme le Roncier', () => {
    expect(resolveBossId('boss_foret_murmures')).toBe(boss.id);
    expect(resolveBossId('roncier')).toBe(boss.id);
    expect(resolveBossId('inconnu')).toBe('inconnu');
});
