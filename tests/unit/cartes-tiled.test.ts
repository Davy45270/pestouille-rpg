import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import { contentErrors, playableTiledMaps } from '@pestouille/content';
import { gridRoute, newGame, step } from '@pestouille/engine';
import { loadContent } from '../../scripts/load-content';
import { checkMaps, checkProgression, simulateMapEncounters } from '../../tools/cartes/valider';
import { data } from './slice-bot';

it('livre une copie exacte de la planche de tuiles de Tiled', () => {
    expect(readFileSync('public/assets/cartes/tuiles.png')).toEqual(readFileSync('assets/cartes/tuiles.png'));
});

it('[E141][E344][E345] les quatre cartes Tiled (parvis du temple compris) passent le schéma, les références et les parcours portes et clés', () => {
    const maps = checkMaps(data);
    expect(maps).toHaveLength(4);
    // Le parvis (façade peinte, décision David 26/11, bouton) ne porte que son lieu, son départ et ses deux sorties.
    expect(maps.every(map => map.id === 'foret_murmures_parvis' ? map.walls > 300 && map.objects === 4 : map.walls > 100 && map.objects >= 10)).toBe(true);
    const missingEncounter = structuredClone(playableTiledMaps);
    const forest = missingEncounter['foret_murmures_overworld']!;
    forest.layers[2].objects = forest.layers[2].objects.filter(object => object.name !== 'veille_des_spores');
    expect(() => checkMaps(data, missingEncounter)).toThrow('Repères absents');
    expect(checkProgression(data).flags).toEqual(expect.arrayContaining(['party_four', 'root_key', 'fresque_solved']));
    const broken = structuredClone(data);
    broken.nodes['temple.key']!.event = { kind: 'talk', lines: [] };
    expect(() => checkProgression(broken)).toThrow();
    const reports = simulateMapEncounters(data);
    expect(reports).toHaveLength(Object.keys(data.encounters).length + 1);
    expect(reports.every(result => result.unfinished === 0)).toBe(true);
});

it('[E966] la rencontre du champignon référence sa créature, ses compétences et son évolution', () => {
    const content = loadContent('content');
    const mushroom = content.creatures.find(entry => (entry as { id: string }).id === 'sporillon');
    expect(mushroom).toMatchObject({
        skills: ['pollen_vif', 'voile_spore'],
        evolutions: [{ targetId: 'groveguard', minLevel: 13, minAffinity: 55 }]
    });
    expect(contentErrors(content)).toEqual([]);
    expect(data.encounters['veille_des_spores']?.foes[0]).toMatchObject({
        definitionId: 'sporillon', skills: ['pollen_vif', 'voile_spore']
    });
    const forest = { ...newGame(data, 'spores'), node: 'forest.camp' };
    const route = gridRoute(forest, data, 'forest.pond');
    expect(route).toBeDefined();
    const battle = route!.reduce((state, action) => step(state, data, action).state, forest).battle;
    expect(battle?.units.find(unit => unit.team === 'enemy')).toMatchObject({
        definitionId: 'sporillon', skills: ['pollen_vif', 'voile_spore']
    });
});
