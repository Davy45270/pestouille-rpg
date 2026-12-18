import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import table from '../../assets/cartes/tuiles-village.json';
import carte from '../../content/tiled/village.json';
import { readTiledMap } from '../../packages/content/src/tiled-map';
import { decodePng } from './png';

// Centiles de luminance 10, 35, 60 et 90 mesurés directement dans les planches de David.
// Planche 02 (50 × 8 en 1060,560).
const verts = [0x2c6e3d, 0x6ba837, 0x77c51a, 0x98d00e];
const pave = decodePng(readFileSync('tools/tuiles/palettes/pave.png'));
const { layers: [sol, relief, , , decors] } = readTiledMap(carte);

it('[E1589] garde la palette du feuillage sur chaque herbe et les pixels de la maquette sur les allées', () => {
    const { width, height, data } = decodePng(readFileSync('public/assets/cartes/tuiles-village.png'));
    const terrain = readFileSync('tools/tuiles/sol-village.txt', 'utf8').replace(/\s/g, '');
    expect(terrain).toHaveLength(sol.data.length);
    expect(height).toBe(16);
    const herbes = Object.entries(table.gids).filter(([nom]) => nom.startsWith('herbe')).map(([, gid]) => gid);
    expect(herbes).toHaveLength(4);
    const controles = new Set<number>();
    for (const [i, gid] of sol.data.entries()) {
        const signe = terrain[i];
        if (signe !== '.' && signe !== '+') continue;
        const herbe = signe === '.';
        expect(herbe ? herbes : table.paves, `case ${i}`).toContain(gid);
        if (controles.has(gid)) continue;
        controles.add(gid);
        const nom = Object.entries(table.gids).find(([, valeur]) => valeur === gid)![0];
        let visibles = 0;
        for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) {
            const j = 4 * (y * width + (gid - 1) * 16 + x);
            if (data[j + 3] !== 255) throw new Error(`Tuile ${gid} translucide en ${x},${y}`);
            const couleur = data[j]! * 65536 + data[j + 1]! * 256 + data[j + 2]!;
            if (verts.includes(couleur) && (herbe || nom.includes('-bord-'))) continue;
            if (herbe) throw new Error(`Herbe hors palette en ${x},${y}`);
            const sx = nom.endsWith('-v1') ? 15 - x : x;
            const sy = nom.endsWith('-v2') ? 15 - y : y;
            const k = 4 * (Math.floor((sy + .5) * pave.height / 16) * pave.width + Math.floor((sx + .5) * pave.width / 16));
            expect(couleur, nom).toBe(pave.data[k]! * 65536 + pave.data[k + 1]! * 256 + pave.data[k + 2]!);
            visibles++;
        }
        if (!herbe) expect(visibles).toBeGreaterThan(0);
    }
    expect([...controles]).toEqual(expect.arrayContaining([...herbes, table.gids.pave]));
});

it('[E1589] conserve la dalle carrée sur une case libre du calque de sol', () => {
    const dalle = decors!.objects.find(o => o.name === 'dalle-carree')!;
    expect(dalle.properties).toContainEqual(expect.objectContaining({ name: 'plan', value: 'sol' }));
    expect(relief.data[(dalle.y / 16 - 1) * carte.width + dalle.x / 16]).toBe(0);
});
