// Preuves des contrats JSON v1.0 de la spec (contracts/schemas/*.schema.json), un test par ligne de la matrice.
// Chaque test passe la fixture valide, des valeurs que le contrat ACCEPTE (bornes comprises) et des valeurs qu'il REFUSE,
// au validateur précompilé du jeu (@pestouille/content). Un schéma relâché ou durci par erreur fait rougir sa ligne.
import { describe, expect, it } from 'vitest';
import { sourceSchemaErrors, type SourceContentKind } from '@pestouille/content';

const fixtures: Record<SourceContentKind, Record<string, unknown>> = {
    creature: {"id": "mossling", "name": "Moussin", "element": "earth", "recruitable": true, "baseChance": 40, "baseStats": {"hp": 40, "mp": 10, "attack": 14, "defense": 10, "magic": 12, "resistance": 10, "speed": 12, "luck": 8}, "evolutions": [{"targetId": "groveguard", "minLevel": 13, "minAffinity": 55}]},
    encounter: {"id": "forest_intro", "regionId": "foret_murmures", "enemies": [{"creatureId": "mossling", "level": 3}], "rewards": {"xp": 35, "gold": 12}, "boss": false},
    item: {"id": "healing_herb", "name": "Herbe soignante", "kind": "consumable", "price": 15, "stackMax": 99, "effects": ["heal"]},
    job: {"id": "warrior", "name": "Guerrier", "skills": ["basic_attack"], "growth": {"hp": 3, "mp": 2, "attack": 2, "defense": 2, "magic": 2, "resistance": 2, "speed": 2, "luck": 1}, "unlockFlag": "chapitre_2"},
    quest: {"id": "quest_first_flame", "title": "La première flamme", "prerequisites": [], "objectives": [{"id": "reach_forest", "kind": "visit", "targetId": "foret_murmures_overworld", "count": 1}], "rewards": {"xp": 250, "gold": 100}},
    skill: {"id": "basic_attack", "name": "Attaque", "element": "neutral", "mpCost": 0, "power": 15, "target": "enemy", "effects": ["damage"]},
    point: {"x": 0, "y": 2},
    stats: {"hp": 40, "mp": 10, "attack": 14, "defense": 10, "magic": 12, "resistance": 10, "speed": 12, "luck": 8},
    map: {"id": "foret_test", "regionId": "foret_murmures", "width": 8, "height": 8, "tileSize": 16, "terrain": ["........"], "spawn": {"x": 0, "y": 0}, "exits": [], "entities": []},
};
const REQUIS: Record<SourceContentKind, readonly string[]> = {
    creature: ["id", "name", "element", "recruitable", "baseChance", "baseStats", "evolutions"],
    encounter: ["id", "regionId", "enemies", "rewards", "boss"],
    item: ["id", "name", "kind", "price", "stackMax", "effects"],
    job: ["id", "name", "skills", "growth"],
    map: ["id", "regionId", "width", "height", "tileSize", "terrain", "spawn", "exits", "entities"],
    point: ["x", "y"],
    quest: ["id", "title", "prerequisites", "objectives", "rewards"],
    skill: ["id", "name", "element", "mpCost", "power", "target", "effects"],
    stats: ["hp", "mp", "attack", "defense", "magic", "resistance", "speed", "luck"],
};
const avec = (kind: SourceContentKind, champ: string, valeur: unknown): unknown => ({ ...fixtures[kind], [champ]: valeur });

function inconnueRejetee(kind: SourceContentKind): void {
    expect(sourceSchemaErrors(kind, fixtures[kind])).toEqual([]);
    expect(sourceSchemaErrors(kind, { ...fixtures[kind], champ_inconnu: 1 })).toEqual([expect.stringContaining('additional properties')]);
}
function requisExiges(kind: SourceContentKind): void {
    // La liste des champs obligatoires est celle du contrat, recopiée ici : un champ retiré de `required` fait rougir.
    for (const champ of REQUIS[kind]) {
        const sans = Object.fromEntries(Object.entries(fixtures[kind]).filter(([k]) => k !== champ));
        expect(sourceSchemaErrors(kind, sans), champ).toEqual([expect.stringContaining(`required property '${champ}'`)]);
    }
    // Un champ facultatif du contrat reste facultatif.
    const facultatifs = Object.keys(fixtures[kind]).filter(k => !REQUIS[kind].includes(k));
    for (const champ of facultatifs) {
        const sans = Object.fromEntries(Object.entries(fixtures[kind]).filter(([k]) => k !== champ));
        expect(sourceSchemaErrors(kind, sans), champ).toEqual([]);
    }
}
function champ(kind: SourceContentKind, nom: string, acceptees: readonly unknown[], refusees: readonly unknown[]): void {
    for (const v of acceptees) expect(sourceSchemaErrors(kind, avec(kind, nom, v)), `${nom} = ${JSON.stringify(v)} accepté`).toEqual([]);
    for (const v of refusees) {
        const erreurs = sourceSchemaErrors(kind, avec(kind, nom, v));
        expect(erreurs, `${nom} = ${JSON.stringify(v)} refusé`).not.toEqual([]);
        expect(erreurs.some(e => e.startsWith(`/${nom}`)), `${nom} = ${JSON.stringify(v)} : erreur portée par /${nom} (${erreurs.join(' ; ')})`).toBe(true);
    }
}


describe('contrat creature', () => {
    it('[E573] creature : une propriété inconnue est rejetée', () => { inconnueRejetee('creature'); });
    it('[E574] creature : chaque champ obligatoire du contrat est exigé', () => { requisExiges('creature'); });
    it('[E575] creature.id : contraint comme dans le contrat', () => {
        champ('creature', 'id', ["abc", "a_b-9", "aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa"], ["", "ab", "aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa", "1abc", "aBc", "a c", "a.b", 55, null]);
    });
    it('[E576] creature.name : contraint comme dans le contrat', () => {
        champ('creature', 'name', ["M", "Moussin"], ["", 42, null]);
    });
    it('[E577] creature.element : contraint comme dans le contrat', () => {
        champ('creature', 'element', ["neutral", "fire", "water", "earth", "wind", "ice", "light", "shadow"], ["inconnu", "Fire", "", null, 1]);
    });
    it('[E578] creature.recruitable : contraint comme dans le contrat', () => {
        champ('creature', 'recruitable', [true, false], [0, 1, "true", null]);
    });
    it('[E579] creature.baseChance : contraint comme dans le contrat', () => {
        champ('creature', 'baseChance', [0, 85], [-1, 1.5, "0", null, 86]);
    });
    it('[E580] creature.baseStats : contraint comme dans le contrat', () => {
        champ('creature', 'baseStats', [{"hp": 1, "mp": 0, "attack": 9999, "defense": 0, "magic": 0, "resistance": 0, "speed": 0, "luck": 0}], [null, {}, {"hp": -1, "mp": 0, "attack": 9999, "defense": 0, "magic": 0, "resistance": 0, "speed": 0, "luck": 0}, {"hp": 1, "mp": 0, "attack": 9999, "defense": 0, "magic": 0, "resistance": 0, "speed": 0, "luck": 0, "autre": 1}, []]);
    });
    it('[E581] creature.evolutions : contraint comme dans le contrat', () => {
        champ('creature', 'evolutions', [[], [{"targetId": "groveguard", "minLevel": 1, "minAffinity": 0}], [{"targetId": "groveguard", "minLevel": 13, "minAffinity": 100, "questFlag": "drapeau", "requiredItem": "objet_rare"}]], [null, {}, [{}], [false], [{"targetId": "groveguard", "minLevel": 0, "minAffinity": 0}], [{"targetId": "groveguard", "minLevel": 1, "minAffinity": 101}], [{"targetId": "groveguard", "minLevel": 1, "minAffinity": -1}], [{"targetId": "Gro", "minLevel": 1, "minAffinity": 0}], [{"targetId": "groveguard", "minLevel": 1, "minAffinity": 0, "autre": 1}], [{"targetId": "groveguard", "minLevel": 1}], [{"targetId": "groveguard", "minLevel": 1, "minAffinity": 0, "questFlag": "X"}]]);
    });
});

describe('contrat encounter', () => {
    it('[E582] encounter : une propriété inconnue est rejetée', () => { inconnueRejetee('encounter'); });
    it('[E583] encounter : chaque champ obligatoire du contrat est exigé', () => { requisExiges('encounter'); });
    it('[E584] encounter.id : contraint comme dans le contrat', () => {
        champ('encounter', 'id', ["abc", "a_b-9", "aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa"], ["", "ab", "aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa", "1abc", "aBc", "a c", "a.b", 55, null]);
    });
    it('[E585] encounter.regionId : contraint comme dans le contrat', () => {
        champ('encounter', 'regionId', ["abc", "a_b-9", "aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa"], ["", "ab", "aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa", "1abc", "aBc", "a c", "a.b", 55, null]);
    });
    it('[E586] encounter.enemies : contraint comme dans le contrat', () => {
        champ('encounter', 'enemies', [[{"creatureId": "mossling", "level": 1}], [{"creatureId": "mossling", "level": 50}, {"creatureId": "flameling", "level": 3}]], [null, {}, [], [{}], [false], [{"creatureId": "mossling", "level": 0}], [{"creatureId": "mossling", "level": 51}], [{"creatureId": "mossling", "level": 1.5}], [{"creatureId": "Mo", "level": 1}], [{"creatureId": "mossling"}], [{"creatureId": "mossling", "level": 1, "autre": 1}]]);
    });
    it('[E587] encounter.rewards : contraint comme dans le contrat', () => {
        champ('encounter', 'rewards', [{"xp": 0, "gold": 0}, {"xp": 500, "gold": 9}], [null, {}, {"xp": 1}, {"gold": 1}, {"xp": -1, "gold": 0}, {"xp": 0, "gold": -1}, {"xp": 1.5, "gold": 0}, {"xp": 0, "gold": 0, "autre": false}]);
    });
    it('[E588] encounter.boss : contraint comme dans le contrat', () => {
        champ('encounter', 'boss', [true, false], [0, "true", null]);
    });
});

describe('contrat item', () => {
    it('[E589] item : une propriété inconnue est rejetée', () => { inconnueRejetee('item'); });
    it('[E590] item : chaque champ obligatoire du contrat est exigé', () => { requisExiges('item'); });
    it('[E591] item.id : contraint comme dans le contrat', () => {
        champ('item', 'id', ["abc", "a_b-9", "aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa"], ["", "ab", "aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa", "1abc", "aBc", "a c", "a.b", 55, null]);
    });
    it('[E592] item.name : contraint comme dans le contrat', () => {
        champ('item', 'name', ["", "Texte libre"], [42, null, true, []]);
    });
    it('[E593] item.kind : contraint comme dans le contrat', () => {
        champ('item', 'kind', ["consumable", "equipment", "material", "quest", "recruitment"], ["inconnu", "Quest", null, 1]);
    });
    it('[E594] item.price : contraint comme dans le contrat', () => {
        champ('item', 'price', [0, 1000], [-1, 1.5, "0", null]);
    });
    it('[E595] item.stackMax : contraint comme dans le contrat', () => {
        champ('item', 'stackMax', [1, 1001], [0, 1.5, "1", null]);
    });
    it('[E596] item.effects : contraint comme dans le contrat', () => {
        champ('item', 'effects', [[], ["heal"], ["heal", "n_importe quoi"]], [null, {}, "heal", [42], [null]]);
    });
});

describe('contrat job', () => {
    it('[E597] job : une propriété inconnue est rejetée', () => { inconnueRejetee('job'); });
    it('[E598] job : chaque champ obligatoire du contrat est exigé', () => { requisExiges('job'); });
    it('[E599] job.id : contraint comme dans le contrat', () => {
        champ('job', 'id', ["abc", "a_b-9", "aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa"], ["", "ab", "aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa", "1abc", "aBc", "a c", "a.b", 55, null]);
    });
    it('[E600] job.name : contraint comme dans le contrat', () => {
        champ('job', 'name', ["", "Texte libre"], [42, null, true, []]);
    });
    it('[E601] job.skills : contraint comme dans le contrat', () => {
        champ('job', 'skills', [[], ["basic_attack", "aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa"]], [null, {}, "basic_attack", [""], ["ab"], ["1abc"], ["aBz"], ["a z"], ["aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa"], [55]]);
    });
    it('[E602] job.growth : contraint comme dans le contrat', () => {
        champ('job', 'growth', [{"hp": 1, "mp": 0, "attack": 9999, "defense": 0, "magic": 0, "resistance": 0, "speed": 0, "luck": 0}], [null, {}, {"hp": 1, "mp": 0, "attack": 9999, "defense": 0, "magic": 0, "resistance": 0, "speed": 0, "luck": 10000}, {"hp": 1, "mp": 0, "attack": 9999, "defense": 0, "magic": 0, "resistance": 0, "speed": 0, "luck": 0, "interdit": 1}]);
    });
    it('[E603] job.unlockFlag : contraint comme dans le contrat', () => {
        champ('job', 'unlockFlag', ["", "drapeau"], [42, null, true]);
    });
});

describe('contrat map', () => {
    it('[E604] map : une propriété inconnue est rejetée', () => { inconnueRejetee('map'); });
    it('[E605] map : chaque champ obligatoire du contrat est exigé', () => { requisExiges('map'); });
    it('[E606] map.id : contraint comme dans le contrat', () => {
        champ('map', 'id', ["abc", "a_b-9", "aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa"], ["", "ab", "aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa", "1abc", "aBc", "a c", "a.b", 55, null]);
    });
    it('[E607] map.regionId : contraint comme dans le contrat', () => {
        champ('map', 'regionId', ["abc", "a_b-9", "aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa"], ["", "ab", "aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa", "1abc", "aBc", "a c", "a.b", 55, null]);
    });
    it('[E608] map.width : contraint comme dans le contrat', () => {
        champ('map', 'width', [8, 128], [7, 1.5, "8", null, 129]);
    });
    it('[E609] map.height : contraint comme dans le contrat', () => {
        champ('map', 'height', [8, 128], [7, 1.5, "8", null, 129]);
    });
    it('[E610] map.tileSize : contraint comme dans le contrat', () => {
        champ('map', 'tileSize', [16], [17, 8, 32, "16", 16.5, null]);
    });
    it('[E611] map.terrain : contraint comme dans le contrat', () => {
        champ('map', 'terrain', [[], ["...."]], [null, {}, "....", [42], [null]]);
    });
    it('[E612] map.spawn : contraint comme dans le contrat', () => {
        champ('map', 'spawn', [{"x": 0, "y": 0}, {"x": 7, "y": 3}], [null, {}, {"x": -1, "y": 0}, {"x": 0}, {"x": 0, "y": 0, "z": 0}]);
    });
    it('[E613] map.exits : contraint comme dans le contrat', () => {
        champ('map', 'exits', [[], [{"id": "arrivee", "at": {"x": 1, "y": 0}, "targetMapId": "foret_autre", "targetSpawn": "spawn_entree", "requiredFlags": ["groupe"]}]], [null, {}, [{}], [false], [{"id": "arrivee", "at": {"x": 1, "y": 0}, "targetMapId": "foret_autre"}], [{"id": "arrivee", "at": {"x": -1, "y": 0}, "targetMapId": "foret_autre", "targetSpawn": "spawn_entree"}], [{"id": "arrivee", "at": {"x": 1, "y": 0}, "targetMapId": "foret_autre", "targetSpawn": "spawn_entree", "autre": 1}], [{"id": "arrivee", "at": {"x": 1, "y": 0}, "targetMapId": "foret_autre", "targetSpawn": "spawn_entree", "requiredFlags": ["X"]}]]);
    });
    it('[E614] map.entities : contraint comme dans le contrat', () => {
        champ('map', 'entities', [[], [{"id": "veilleur", "kind": "npc", "at": {"x": 0, "y": 1}}, {"id": "veilleur", "kind": "enemy", "at": {"x": 0, "y": 1}}, {"id": "veilleur", "kind": "chest", "at": {"x": 0, "y": 1}}, {"id": "veilleur", "kind": "checkpoint", "at": {"x": 0, "y": 1}}, {"id": "veilleur", "kind": "puzzle", "at": {"x": 0, "y": 1}}, {"id": "veilleur", "kind": "boss", "at": {"x": 0, "y": 1}}], [{"id": "veilleur", "kind": "enemy", "at": {"x": 0, "y": 1}, "definitionId": "mossling"}]], [null, {}, [{}], [false], [{"id": "veilleur", "kind": "dragon", "at": {"x": 0, "y": 1}}], [{"id": "veilleur", "kind": "npc"}], [{"id": "veilleur", "kind": "npc", "at": {"x": 0, "y": 1}, "autre": 1}], [{"id": "veilleur", "kind": "npc", "at": {"x": 0, "y": 1}, "definitionId": "M"}]]);
    });
});

describe('contrat point', () => {
    it('[E615] point : une propriété inconnue est rejetée', () => { inconnueRejetee('point'); });
    it('[E616] point : chaque champ obligatoire du contrat est exigé', () => { requisExiges('point'); });
    it('[E617] point.x : contraint comme dans le contrat', () => {
        champ('point', 'x', [0, 1000], [-1, 1.5, "0", null]);
    });
    it('[E618] point.y : contraint comme dans le contrat', () => {
        champ('point', 'y', [0, 1000], [-1, 1.5, "0", null]);
    });
});

describe('contrat quest', () => {
    it('[E619] quest : une propriété inconnue est rejetée', () => { inconnueRejetee('quest'); });
    it('[E620] quest : chaque champ obligatoire du contrat est exigé', () => { requisExiges('quest'); });
    it('[E621] quest.id : contraint comme dans le contrat', () => {
        champ('quest', 'id', ["abc", "a_b-9", "aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa"], ["", "ab", "aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa", "1abc", "aBc", "a c", "a.b", 55, null]);
    });
    it('[E622] quest.title : contraint comme dans le contrat', () => {
        champ('quest', 'title', ["", "Texte libre"], [42, null, true, []]);
    });
    it('[E623] quest.prerequisites : contraint comme dans le contrat', () => {
        champ('quest', 'prerequisites', [[], ["quest_vigie", "aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa"]], [null, {}, "quest_vigie", [""], ["ab"], ["1abc"], ["aBz"], ["a z"], ["aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa"], [55]]);
    });
});

describe('contrat skill', () => {
    it('[E626] skill : une propriété inconnue est rejetée', () => { inconnueRejetee('skill'); });
    it('[E627] skill : chaque champ obligatoire du contrat est exigé', () => { requisExiges('skill'); });
    it('[E628] skill.id : contraint comme dans le contrat', () => {
        champ('skill', 'id', ["abc", "a_b-9", "aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa"], ["", "ab", "aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa", "1abc", "aBc", "a c", "a.b", 55, null]);
    });
    it('[E629] skill.name : contraint comme dans le contrat', () => {
        champ('skill', 'name', ["", "Texte libre"], [42, null, true, []]);
    });
    it('[E630] skill.element : contraint comme dans le contrat', () => {
        champ('skill', 'element', ["", "fire", "element_libre"], [42, null, true]);
    });
    it('[E631] skill.mpCost : contraint comme dans le contrat', () => {
        champ('skill', 'mpCost', [0, 1000], [-1, 1.5, "0", null]);
    });
    it('[E632] skill.power : contraint comme dans le contrat', () => {
        champ('skill', 'power', [0, 1000], [-1, 1.5, "0", null]);
    });
    it('[E633] skill.target : contraint comme dans le contrat', () => {
        champ('skill', 'target', ["self", "ally", "enemy", "all_allies", "all_enemies"], ["inconnu", "Enemy", null, 1]);
    });
    it('[E634] skill.effects : contraint comme dans le contrat', () => {
        champ('skill', 'effects', [[], ["damage", "heal", "buff", "debuff", "status", "cleanse"]], [null, {}, "damage", ["inconnu"], ["Damage"], [42]]);
    });
});

describe('contrat stats', () => {
    it('[E635] stats : une propriété inconnue est rejetée', () => { inconnueRejetee('stats'); });
    it('[E636] stats : chaque champ obligatoire du contrat est exigé', () => { requisExiges('stats'); });
    it('[E637] stats.hp : contraint comme dans le contrat', () => {
        champ('stats', 'hp', [0, 9999], [-1, 1.5, "0", null, 10000]);
    });
    it('[E638] stats.mp : contraint comme dans le contrat', () => {
        champ('stats', 'mp', [0, 9999], [-1, 1.5, "0", null, 10000]);
    });
    it('[E639] stats.attack : contraint comme dans le contrat', () => {
        champ('stats', 'attack', [0, 9999], [-1, 1.5, "0", null, 10000]);
    });
    it('[E640] stats.defense : contraint comme dans le contrat', () => {
        champ('stats', 'defense', [0, 9999], [-1, 1.5, "0", null, 10000]);
    });
    it('[E641] stats.magic : contraint comme dans le contrat', () => {
        champ('stats', 'magic', [0, 9999], [-1, 1.5, "0", null, 10000]);
    });
    it('[E642] stats.resistance : contraint comme dans le contrat', () => {
        champ('stats', 'resistance', [0, 9999], [-1, 1.5, "0", null, 10000]);
    });
    it('[E643] stats.speed : contraint comme dans le contrat', () => {
        champ('stats', 'speed', [0, 9999], [-1, 1.5, "0", null, 10000]);
    });
    it('[E644] stats.luck : contraint comme dans le contrat', () => {
        champ('stats', 'luck', [0, 9999], [-1, 1.5, "0", null, 10000]);
    });
});
