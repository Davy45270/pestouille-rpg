import { readFileSync } from 'node:fs';
import { expect, test } from 'vitest';

test('les cadres de terrain ont la hauteur déclarée de chaque personnage', () => {
    const tailles: Record<string, number> = JSON.parse(readFileSync('content/echelles.json', 'utf8'));
    const atlas: { frames: Record<string, { frame: { h: number }; personnage: string }> } =
        JSON.parse(readFileSync('public/assets/cartes/personnages-village.json', 'utf8'));
    expect(tailles.borin! / tailles.pestouille!).toBe(24 / 20);
    expect(new Set(Object.values(atlas.frames).map(f => f.personnage))).toEqual(new Set(Object.keys(tailles)));
    for (const [nom, cadre] of Object.entries(atlas.frames)) expect(cadre.frame.h, nom).toBe(tailles[cadre.personnage]);
});
