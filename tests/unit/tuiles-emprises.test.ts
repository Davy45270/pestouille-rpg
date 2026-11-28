import table from '../../assets/cartes/tuiles-village.json';
import { expect, test } from 'vitest';
import village from '../../content/tiled/village.json';
import source from '../../content/maps/village_lucioles/overworld.json';

test('les pieds et l’eau déterminent exactement les collisions du village', () => {
    const calque = village.layers.find(l => l.name === 'objets');
    expect(calque?.objects?.length).toBeGreaterThan(20);
    const pieds = new Set<number>();
    for (const o of calque?.objects ?? []) {
        for (let dy = 0; dy < o.height / 16; dy++) for (let dx = 0; dx < o.width / 16; dx++) {
            pieds.add((o.y / 16 + dy) * village.width + o.x / 16 + dx);
        }
    }
    village.layers[0]!.data!.forEach((gid, i) => {
        expect(Object.values(table.gids)).toContain(gid);
        const bloque = pieds.has(i) || table.impraticables.includes(gid);
        expect(village.layers[1]!.data![i]).toBe(Number(bloque));
        expect(source.terrain[Math.floor(i / village.width)]![i % village.width]).toBe(bloque ? '#' : '.');
    });
});
