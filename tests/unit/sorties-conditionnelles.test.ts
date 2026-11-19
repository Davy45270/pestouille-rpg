// Sorties conditionnelles : une sortie PRÉSENTE sur la carte peut exiger un drapeau que le groupe n'a pas encore.
// Le test prend les sorties réelles des plans de David (content/maps/) et ne donne jamais au filtre les drapeaux que
// la sortie exige déjà : il lui donne tous les AUTRES drapeaux du jeu, puis ajoute le drapeau manquant.
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { parseSourceMap } from '@pestouille/content';
import { mapExitAt, newGame, step, type GameData, type GameState, type TileExit, type TileMap } from '@pestouille/engine';
import { describe, expect, it } from 'vitest';
import { data } from './slice-bot';

const root = 'content/maps';
const sourceMaps: TileMap[] = readdirSync(root).flatMap(region => readdirSync(join(root, region))
    .filter(file => file.endsWith('.json'))
    .map(file => parseSourceMap(JSON.parse(readFileSync(join(root, region, file), 'utf8')))));
const gated = sourceMaps.flatMap(map => map.exits.filter(exit => (exit.requiredFlags ?? []).length > 0)
    .map(exit => ({ map, exit })));
// Tous les drapeaux que le contenu sait poser ou exiger : ceux des sorties, des portes du graphe et des événements.
const knownFlags = [...new Set([
    ...sourceMaps.flatMap(map => map.exits.flatMap(exit => exit.requiredFlags ?? [])),
    ...data.world.gates.map(gate => gate.requires), ...Object.values(data.world.grants), data.partyFlag.flag,
    ...Object.values(data.nodes).flatMap(node => node.event && 'flag' in node.event ? [node.event.flag] : [])
])].sort();

describe('[E196] sorties accessibles selon les capacités du chapitre', () => {
    it('[E196] les plans livrés portent des sorties présentes qui exigent un drapeau', () => {
        // Sans sortie conditionnelle, les tests suivants seraient vides : le contenu en porte une par région sauf le village.
        expect(gated.length).toBeGreaterThanOrEqual(12);
        expect(knownFlags).toEqual(expect.arrayContaining(['flame_1', 'flame_6', 'party_four', 'root_key']));
    });

    it('[E196] chaque sortie conditionnelle reste fermée avec TOUS les autres drapeaux, et s’ouvre avec le sien', () => {
        for (const { map, exit } of gated) {
            const required = exit.requiredFlags ?? [];
            const others = knownFlags.filter(flag => !required.includes(flag));
            expect(others.length, `${map.id}/${exit.id}`).toBeGreaterThan(0);
            expect(mapExitAt(map, exit.at, others), `${map.id}/${exit.id} ouverte sans ${required.join(', ')}`).toBeUndefined();
            expect(mapExitAt(map, exit.at, [...others, ...required]), `${map.id}/${exit.id}`).toEqual(exit);
            for (const missing of required) {
                const almost = [...others, ...required.filter(flag => flag !== missing)];
                expect(mapExitAt(map, exit.at, almost), `${map.id}/${exit.id} sans ${missing}`).toBeUndefined();
            }
        }
    });

    // La campagne : le groupe se tient dans la forêt (ou au fond du temple) et veut emprunter la sortie suivante,
    // qui mène aux Grottes de Cristal et exige « flame_1 ». Le graphe logique NE pose AUCUNE porte sur ce passage :
    // seule la sortie de la carte peut le refuser.
    const grottes = sourceMaps.find(map => map.id === 'grottes_cristal_overworld')!;
    const withGrottes = (from: string): GameData => ({
        ...data,
        maps: { ...data.maps, [grottes.id]: grottes },
        mapLocations: { ...data.mapLocations, 'grottes.entry': { mapId: grottes.id, at: grottes.spawn, objectives: [] } },
        nodes: { ...data.nodes, 'grottes.entry': { name: 'Grottes de Cristal' } },
        world: {
            ...data.world,
            regions: { ...data.world.regions, grottes: ['entry'] },
            transitions: [...data.world.transitions, [from, 'grottes.entry']]
        }
    });
    const at = (node: string, flags: readonly string[]): GameState => ({ ...newGame(data, 'sortie-conditionnelle'), node, flags: [...flags] });

    for (const [from, mapId] of [['forest.camp', 'foret_murmures_overworld'], ['temple.boss', 'foret_murmures_dungeon']] as const) {
        it(`[E212][E196] la campagne refuse la sortie de ${mapId} vers les grottes sans la première flamme, l’ouvre avec`, () => {
            const exit: TileExit | undefined = data.maps?.[mapId]?.exits.find(e => e.targetMapId === grottes.id);
            expect(exit?.requiredFlags).toEqual(['flame_1']);
            const scenario = withGrottes(from);
            const move = { type: 'move', to: 'grottes.entry' } as const;
            const others = knownFlags.filter(flag => flag !== 'flame_1');
            const closed = at(from, others);
            const refused = step(closed, scenario, move);
            expect(refused.state, 'la sortie s’ouvre sans flame_1').toBe(closed);
            expect(refused.lines).toEqual(['Passage fermé.']);
            const open = at(from, [...others, 'flame_1']);
            expect(step(open, scenario, move).state.node).toBe('grottes.entry');
        });
    }
});
