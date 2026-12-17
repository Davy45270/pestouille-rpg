import { newGame, step } from '@pestouille/engine';
import { solveMap } from '@pestouille/world';
import { expect, it } from 'vitest';
import { cibleCase, recalerSauvegardeVillage } from '../../apps/web/pilotage';
import table from '../../assets/cartes/tuiles-village.json';
import carte from '../../content/tiled/village.json';
import { readTiledMap } from '../../packages/content/src/tiled-map';
import { data } from './slice-bot';

const { width, height } = carte;
const { layers: [sol, relief, reperes, pieds, decors] } = readTiledMap(carte);
const collisions = relief.data;
const cle = (x: number, y: number) => y * width + x;

it('toutes les cases libres du village restent reliées au départ', () => {
    const libre = (i: number) => collisions[i] === 0;
    const depart = cle(16, 12), vues = new Set([depart]), file = [depart];
    while (file.length) {
        const i = file.shift()!, x = i % width, y = Math.floor(i / width);
        for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) {
            const nx = x + dx, ny = y + dy, n = cle(nx, ny);
            if (nx >= 0 && ny >= 0 && nx < width && ny < height && libre(n) && !vues.has(n)) { vues.add(n); file.push(n); }
        }
    }
    const isolees = collisions.flatMap((v, i) => v === 0 && !vues.has(i) ? [`${i % width},${Math.floor(i / width)}`] : []);
    expect(isolees, 'cases libres coupées du départ').toEqual([]);
    expect(vues.size).toBeGreaterThan(280);
});

it('le départ, les pas au doigt, l’allée de la forêt et les habitants restent sur des cases libres', () => {
    const map = data.maps!.village_lucioles_overworld!;
    const depart = { x: 16, y: 12 };
    expect(map.arrival ?? map.spawn).toEqual(depart);
    // On part dans les quatre directions dès le départ (E290 ; arbitrage du 24/11 : le village se corrige, pas le test).
    expect([[0, -1], [0, 1], [-1, 0], [1, 0]].map(([dx, dy]) => map.terrain[depart.y + dy!]?.[depart.x + dx!])).toEqual(['.', '.', '.', '.']);
    expect(solveMap(map, depart, { x: 19, y: 13 })).toMatchObject({
        status: 'solved', moves: [expect.anything(), expect.anything(), expect.anything(), { x: 19, y: 13 }]
    });
    expect(map.terrain[12]?.slice(16, 31)).toBe('.'.repeat(15));
    for (const { name, x, y } of reperes.objects.filter(o => o.type === 'pnj')) {
        expect(collisions[cle(x / 16, y / 16)], name).toBe(0);
    }
});

it('un mur refuse le toucher et le pas, et une ancienne sauvegarde sur ce mur reprend au repère', () => {
    const mapId = 'village_lucioles_overworld';
    const state = { ...newGame(data, 'village'), grid: { mapId, at: { x: 16, y: 11 } } };
    const mur = { x: 16, y: 10 };
    expect(cibleCase(state, data, mur)).toBeUndefined();
    expect(step(state, data, { type: 'walk', to: mur }).state).toBe(state);
    expect(recalerSauvegardeVillage(state, data)).toBe(state);
    const ancienne = { ...state, grid: { mapId, at: mur } };
    expect(recalerSauvegardeVillage(ancienne, data).grid).toEqual({ mapId, at: { x: 15, y: 12 } });
    expect(ancienne.grid.at).toEqual(mur);
});

it('les dalles restent franchissables et chaque bâtiment touche son accès pavé', () => {
    const plats = decors!.objects.filter(o => o.properties?.some(p => p.name === 'plan' && p.value === 'sol'));
    expect(plats.map(o => o.name).sort()).toEqual(['dalle-carree', 'dalle-grise', 'dalle-ronde']);
    for (const o of plats) {
        expect(collisions[cle(Math.floor(o.x / 16), Math.floor((o.y - 1) / 16))], o.name).toBe(0);
    }
    const emprises = pieds!.objects;
    const pres = (objet: string, batiment: string) => {
        const o = emprises.find(d => d.name === objet)!, f = emprises.find(d => d.name === batiment)!;
        const dx = Math.max(0, f.x - o.x, o.x - f.x - f.width) / 16;
        return Math.hypot(dx, (o.y + o.height - f.y - f.height) / 16);
    };
    expect(pres('tonneau', 'auberge')).toBeLessThanOrEqual(2.5);
    expect(pres('chaudron', 'herboriste')).toBeLessThanOrEqual(2.5);
    expect(pres('pot', 'maison-paysan')).toBeLessThanOrEqual(2.5);
});

it('les portes et les sorties rejoignent la place par les pavés et le pont', () => {
    const place = cle(16, 12);
    const accessibles = new Set([place]);
    const file = [place];
    const paves = [...table.paves, table.gids.pont];
    expect(paves).toContain(sol.data[place]);
    while (file.length) {
        const i = file.shift()!, x = i % width, y = Math.floor(i / width);
        for (const [nx, ny] of [[x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1]] as const) {
            const n = cle(nx, ny);
            if (nx >= 0 && ny >= 0 && nx < width && ny < height && !collisions[n]
                && paves.includes(sol.data[n]!) && !accessibles.has(n)) {
                accessibles.add(n);
                file.push(n);
            }
        }
    }
    expect(pieds!.objects.filter(p => p.width === 64).map(p => p.name).sort())
        .toEqual(['armurier', 'auberge', 'forgeron', 'herboriste', 'maison-paysan', 'temple-soigneur']);
    for (const repere of reperes.objects.filter(r => r.type === 'lieu' || r.type === 'sortie')) {
        expect(accessibles.has(cle(repere.x / 16, repere.y / 16)), repere.name).toBe(true);
    }
});
