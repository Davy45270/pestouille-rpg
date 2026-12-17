import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import table from '../../assets/cartes/tuiles-village.json';
import carte from '../../content/tiled/village.json';
import { readTiledMap } from '../../packages/content/src/tiled-map';
import { decodePng } from './png';

// Centiles de luminance 10, 35, 60 et 90 mesurés directement dans les planches de David.
// Planche 02 (50 × 8 en 1060,560) et maquette 01 (24 × 40 en 236,500).
const verts = [0x2c6e3d, 0x6ba837, 0x77c51a, 0x98d00e];
const paves = [0xc38150, 0xf3c38a, 0xfee5c1, 0xfef4d5];
const { layers: [sol, relief, , , decors] } = readTiledMap(carte);

it('[E1589] garde la palette du feuillage sur chaque herbe et celle des pavés sur les allées', () => {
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
        const couleurs = new Set<number>();
        for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) {
            const j = 4 * (y * width + (gid - 1) * 16 + x);
            if (data[j + 3] !== 255) throw new Error(`Tuile ${gid} translucide en ${x},${y}`);
            couleurs.add(data[j]! * 65536 + data[j + 1]! * 256 + data[j + 2]!);
        }
        // Les raccords des pavés peuvent laisser apparaître de l’herbe.
        expect([...couleurs].filter(c => !verts.includes(c) && (herbe || !paves.includes(c))), `tuile ${gid}`).toEqual([]);
        expect(couleurs.has(herbe ? verts[1]! : paves[0]!)).toBe(true);
    }
    expect([...controles]).toEqual(expect.arrayContaining([...herbes, table.gids.pave]));
});

it('[E1589] conserve la dalle carrée sur une case libre du calque de sol', () => {
    const dalle = decors!.objects.find(o => o.name === 'dalle-carree')!;
    expect(dalle.properties).toContainEqual(expect.objectContaining({ name: 'plan', value: 'sol' }));
    expect(relief.data[(dalle.y / 16 - 1) * carte.width + dalle.x / 16]).toBe(0);
});
