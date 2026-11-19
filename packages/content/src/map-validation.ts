import { solveMap, type TileMap } from '@pestouille/engine';
import { sourceSchemaErrors } from './source-schemas.ts';

export function parseSourceMap(raw: unknown): TileMap {
    const schemaErrors = sourceSchemaErrors('map', raw);
    if (schemaErrors.length > 0) throw new Error(`Carte invalide : ${schemaErrors.join(', ')}`);
    const map = raw as TileMap;
    const { width, height, terrain, spawn } = map;
    if (terrain.length !== height || terrain.some((row, y) => row.length !== width || /[^#.]/.test(row)
        || (y === 0 || y === height - 1 ? row.includes('.') : row[0] !== '#' || row[width - 1] !== '#'))) {
        throw new Error(`Frontières ou terrain invalides : ${map.id}`);
    }
    if (terrain[spawn.y]?.[spawn.x] !== '.') throw new Error(`Spawn bloqué : ${map.id}`);
    const usedIds = new Set<string>();
    const occupied = new Set([`${spawn.x},${spawn.y}`]);
    for (const { id, at } of [...map.exits, ...map.entities]) {
        const cell = `${at.x},${at.y}`;
        if (usedIds.has(id) || occupied.has(cell)) throw new Error(`Marqueur en double : ${map.id}/${id}`);
        if (solveMap(map, spawn, at).status !== 'solved') throw new Error(`Marqueur inaccessible : ${map.id}/${id}`);
        usedIds.add(id);
        occupied.add(cell);
    }
    return structuredClone(map);
}
