import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import fc from 'fast-check';
import { mapPreview, parseSourceMap, sourceSchemaErrors } from '@pestouille/content';
import { mapExitAt, moveOnMap, openMapChest, solveMap, type TileMap, type TilePosition } from '@pestouille/engine';
import { expect, it } from 'vitest';

const fixtures = [
    ['chateau_brumes/dungeon', 'Château des Brumes — dungeon', '42d6c620aacd6d24b79fe17ac4e8a5eb1058f2ca454433a2f2532398f33cb52d', '81450cd14390ee4ed4bb4abe1b7a017f8c112a5828b2e757e3891446a13ead56'],
    ['chateau_brumes/overworld', 'Château des Brumes — overworld', 'af5bbac272e3cbec7fd1e87680aa117eab87bddbabb6c8245ea3817daa129363', 'd362fc40763218a6e319ecfcd75ad90800c79ed58c345ae2ad0973ba59ea4432'],
    ['foret_murmures/dungeon', 'Forêt des Murmures — dungeon', 'ac0f5c7f372f608b80591c4c260218d94d68b1b1399ce8e2630fe33aeab9ec1b', 'db76ffa030636fee3e5a9c3e4eed10e6fd92a276b2c225f00a42ce25bd055af1', '[E738][E739][E740][E741][E742][E743][E744][E829]'],
    ['foret_murmures/overworld', 'Forêt des Murmures — overworld', 'b35e2a1f504bc266ecc12d0bac4c083bf78fe0e6c4abaf74ae5fc5e75839291b', '4f7059faf35140a09e4c8f78d2294eb931adf5482d6de7e05f7655db93af5cb1', '[E745][E746][E747][E748][E749][E750][E830]'],
    ['grottes_cristal/dungeon', 'Grottes de Cristal — dungeon', '6a35dbabf81a5cd6cbb715f86489f0f44aa735953b3369af93192c3d415dd803', '947485300a922e619c27f1261ed622730d60dfbc39ad698d9c81b93321e70f4e', '[E753]'],
    ['grottes_cristal/overworld', 'Grottes de Cristal — overworld', 'cd16f97fa767006105985c75704869ef786eee87a0ba0ac3fce912539f1071fb', '50349fddacdf81af7e4110e6ced21e3fb52970f328a0de4fba86fbac52fc7334', '[E760]'],
    ['marais_endormis/dungeon', 'Marais Endormis — dungeon', '47ca53d0ad3fce93142fa787d812a4792e39ea95953dbb9e530df9f23db1c451', '60b5af5837526bb865c426d05e846ad97a622be9334237f47f1e0d1eab228c63'],
    ['marais_endormis/overworld', 'Marais Endormis — overworld', '4fb8399e84b1696039ed25122fc400ef7bc0c19f1d6a8402c9859d8f2844e773', '6df74700c425f90abd3b1e137025471ee687a9d0fd59b2c104f92c7c5b1834cc'],
    ['montagnes_givre/dungeon', 'Montagnes de Givre — dungeon', '531838a590f788151c51c6fd1067585ea96b5ab47f046c4b6c65fbaefd5f8bbc', 'f4235a66c85e3539f8139a00d2b21ee3f13a7dd6e0760cce826197b941810a6a'],
    ['montagnes_givre/overworld', 'Montagnes de Givre — overworld', 'f30ccc4c02d8e5092b527cc82344c2d6afa96d23b35167c547d67452b6dc5151', '5446738ca334b139a628dbd842a8f5d51ae072632ffed39d4ebf12ed3f1065c1'],
    ['ruines_soleil/dungeon', 'Ruines du Soleil — dungeon', '4d4e1a6bd2c12806259221f67620a5b8997867c4be903ba3d111cb863d9f55f3', 'd65750b2d2c3a6f8720bde572884b31f25751b79b06768a67ef7377e9b17f91e'],
    ['ruines_soleil/overworld', 'Ruines du Soleil — overworld', '6cd753a9f88a938926c826d0ee82eac2b058ee16a7a1d6832084816e6cdc2fc6', '3933f09e8a7dead5ccb0bfe2aacebd6ecf123687d17022d7b179e28d5cb9cb99'],
    ['tour_vents/dungeon', 'Tour des Vents — dungeon', '4b76bf8fb8e0ec35be82ea49ab9bf4ee5e23079f790a1e6b32deac64ccec1c1f', '06d75387d11a14ed4a2b2707d66383d6cce78d4382a4946fc7db2745cc95a2e0'],
    ['tour_vents/overworld', 'Tour des Vents — overworld', 'e512f202c5c723a9b09c513cdafafbc6a5bfe8cb8ae985b1bd26289ad35a2ac9', '443c591e0ea1b00e0b2fad96375b59825c86660048372eef35e5b9547e31771b'],
    ['village_lucioles/dungeon', 'Village des Lucioles — dungeon', '1498d8d621df3018c89df80a14fc326c637f5cd8dabb59fc41dc5adfdd999b22', '0c50d413d0e597ce2f724464f29af6bf146b38b8eb31d6024599ce50349f3a1e', '[E816][E817][E818][E819][E820][E821][E841]'],
    ['village_lucioles/overworld', 'Village des Lucioles — overworld', 'e55652e5eb13668baeccef7a678fb0bdb16bc99c81fb931994a91da28567848b', '3600fb5cf3d234ec7f7c7cffb1aafbfea1ec79c4ffb2cebdd2b94832befbe5b5', '[E822][E823][E824][E825][E826][E842]'],
] as const;
const read = (path: string) => readFileSync(new URL(`../../content/maps/${path}`, import.meta.url), 'utf8');
const digest = (value: string) => createHash('sha256').update(value).digest('hex');
// Le parvis du temple (30×14, façade peinte ; décision David 26/11, bouton) n'est pas un plan source 32×24, mais il
// est la cible des sorties de la forêt et du temple : son point d'arrivée doit être praticable.
const maps = new Map([...fixtures.map(([path]) => path), 'foret_murmures/parvis'].map(path => {
    const map = JSON.parse(read(`${path}.json`)) as TileMap;
    return [map.id, map];
}));

for (const [path, caption, sourceHash, previewHash, ids] of fixtures) {
    it(`[E193][E194][E195][E196][E197][E236][E499][E843]${ids ?? ''} contrôle du plan ${path}`, () => {
        const raw = read(`${path}.json`);
        const map = JSON.parse(raw) as TileMap;
        expect(digest(raw)).toBe(sourceHash);
        expect(sourceSchemaErrors('map', map)).toEqual([]);
        expect(parseSourceMap(map)).toEqual(map);
        expect([map.width, map.height, map.tileSize]).toEqual([32, 24, 16]);
        expect(map.spawn).toEqual({ x: 16, y: 12 });
        const grid = map.terrain.map(row => row.split(''));
        expect(grid).toHaveLength(24);
        for (const [y, row] of grid.entries()) {
            expect(row).toHaveLength(32);
            for (const [x, tile] of row.entries()) {
                expect(['#', '.']).toContain(tile);
                if (x === 0 || y === 0 || x === 31 || y === 23) expect(tile).toBe('#');
            }
        }
        const start: TilePosition = { at: map.spawn, opened: [] };
        expect(map.terrain[start.at.y]?.[start.at.x]).toBe('.');
        expect(new Set([...map.exits, ...map.entities].map(e => e.id)).size).toBe(map.exits.length + map.entities.length);
        const travel = (at: typeof map.spawn) => {
            const solution = solveMap(map, start.at, at);
            expect(solution.status).toBe('solved');
            if (solution.status !== 'solved') throw new Error('Parcours introuvable');
            expect(solution.moves.reduce((state, point) => moveOnMap(map, state, point), start).at).toEqual(at);
        };
        for (const exit of map.exits) {
            expect(map.terrain[exit.at.y]?.[exit.at.x]).toBe('.');
            const required = exit.requiredFlags ?? [];
            expect(mapExitAt(map, exit.at, required)).toEqual(exit);
            for (const missing of required) {
                expect(mapExitAt(map, exit.at, required.filter(flag => flag !== missing))).toBeUndefined();
            }
            const target = maps.get(exit.targetMapId);
            expect(target?.terrain[target.spawn.y]?.[target.spawn.x]).toBe('.');
            expect(exit.targetSpawn).toBe('main');
            travel(exit.at);
        }
        for (const entity of map.entities) {
            expect(map.terrain[entity.at.y]?.[entity.at.x]).toBe('.');
            travel(entity.at);
        }
        expect(digest(mapPreview(map, caption))).toBe(previewHash);
    });
}

it('[E194][E236] le moteur refuse les murs et le solveur distingue limite et épuisement', () => {
    const source = maps.get('village_lucioles_overworld')!;
    const map = { ...source, terrain: ['######', '#..#.#', '######'] };
    const start = { at: { x: 1, y: 1 }, opened: [] };
    expect(moveOnMap(map, start, { x: 0, y: 1 })).toBe(start);
    expect(moveOnMap(map, start, { x: 4, y: 1 })).toBe(start);
    expect(moveOnMap(map, start, { x: 2, y: 1 }).at).toEqual({ x: 2, y: 1 });
    expect(solveMap(map, start.at, { x: 4, y: 1 }, 1).status).toBe('unknown');
    expect(solveMap(map, start.at, { x: 4, y: 1 }).status).toBe('unsolvable');
});

it('[E081][E083] un coffre exige sa case et reste ouvert après déplacement et sérialisation', () => {
    const source = maps.get('foret_murmures_dungeon')!;
    const chest = { id: 'cle', kind: 'chest' as const, at: { x: 17, y: 12 } };
    const map = { ...source, entities: [chest] };
    const start: TilePosition = { at: map.spawn, opened: [] };
    expect(openMapChest(map, start, chest.id)).toBe(start);
    const arrived = moveOnMap(map, start, chest.at);
    const opened = openMapChest(map, arrived, chest.id);
    expect(opened.opened).toEqual(['foret_murmures_dungeon:cle']);
    expect(arrived.opened).toEqual([]);
    const away = moveOnMap(map, opened, start.at);
    const back = moveOnMap(map, JSON.parse(JSON.stringify(away)) as TilePosition, chest.at);
    expect(openMapChest(map, back, chest.id)).toBe(back);
});


it('[E236] parcours minimaux, déterministes et immuables sur le plan ouvert', () => {
    const point = fc.record({ x: fc.integer({ min: 1, max: 30 }), y: fc.integer({ min: 1, max: 22 }) });
    const map = maps.get('foret_murmures_overworld')!;
    fc.assert(fc.property(point, point, (at, goal) => {
        const start = Object.freeze({ at: Object.freeze(at), opened: Object.freeze(['source:coffre']) });
        const result = solveMap(map, start.at, goal);
        expect(result).toEqual(solveMap(map, start.at, goal));
        if (result.status !== 'solved') throw new Error('La grille ouverte doit être connexe');
        expect(result.moves).toHaveLength(Math.abs(at.x - goal.x) + Math.abs(at.y - goal.y));
        const reached = result.moves.reduce<TilePosition>((state, move) => moveOnMap(map, state, move), start);
        expect(reached).toEqual({ at: goal, opened: ['source:coffre'] });
    }), { numRuns: 40 });
});


it('[E870] le validateur refuse le schéma invalide, le bord ouvert, le spawn bloqué et la sortie isolée', () => {
    const map = maps.get('village_lucioles_overworld')!;
    expect(() => parseSourceMap({ ...map, tileSize: 8 })).toThrow('Carte invalide');
    const patch = (row: number, x: number, tile: string) => map.terrain.map((line, y) =>
        y === row ? line.slice(0, x) + tile + line.slice(x + 1) : line);
    expect(() => parseSourceMap({ ...map, terrain: patch(0, 0, '.') })).toThrow('Frontières');
    expect(() => parseSourceMap({ ...map, terrain: patch(12, 16, '#') })).toThrow('Spawn bloqué');
    const isolated = map.terrain.map(row => row.slice(0, 29) + '#' + row.slice(30));
    expect(() => parseSourceMap({ ...map, terrain: isolated })).toThrow('Marqueur inaccessible');
    expect(() => parseSourceMap({ ...map, exits: [...map.exits, map.exits[0]] })).toThrow('Marqueur en double');
});
