import { readFileSync } from 'node:fs';
import { expect, test } from 'vitest';
import tailles from '../../content/echelles.json';

test('les cadres de terrain ont la hauteur déclarée de chaque personnage', () => {
    const atlas = JSON.parse(readFileSync('public/assets/cartes/personnages-village.json', 'utf8')) as {
        frames: Record<string, { frame: { x: number; y: number; w: number; h: number }; personnage: keyof typeof tailles }>;
    };
    const png = readFileSync('public/assets/cartes/personnages-village.png');
    expect(png.toString('ascii', 12, 16)).toBe('IHDR');
    expect([png[24], png[25]]).toEqual([8, 6]);
    expect(tailles.borin / tailles.pestouille).toBe(24 / 20);
    expect(new Set(Object.values(atlas.frames).map(f => f.personnage))).toEqual(new Set(Object.keys(tailles)));
    for (const [nom, { frame, personnage }] of Object.entries(atlas.frames)) {
        expect(frame.h, nom).toBe(tailles[personnage]);
        expect(frame.x + frame.w, nom).toBeLessThanOrEqual(png.readUInt32BE(16));
        expect(frame.y + frame.h, nom).toBeLessThanOrEqual(png.readUInt32BE(20));
    }
});
