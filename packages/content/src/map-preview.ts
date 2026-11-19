import type { TileMap, TilePoint } from '@pestouille/engine';

const symbols = { checkpoint: 'C', npc: 'N', boss: 'B', chest: 'T', puzzle: 'P', enemy: 'M' } as const;

export function mapPreview(map: TileMap, caption: string): string {
    const rows = map.terrain.map(row => row.split(''));
    const mark = ({ x, y }: TilePoint, symbol: string): void => {
        const row = rows[y];
        if (!row || row[x] !== '.') throw new RangeError(`Marqueur hors du sol dans ${map.id} en (${x}, ${y})`);
        row[x] = symbol;
    };
    mark(map.spawn, 'S');
    for (const exit of map.exits) mark(exit.at, 'E');
    for (const entity of map.entities) mark(entity.at, symbols[entity.kind]);
    return [
        caption, ...rows.map(row => row.join('')),
        'Legend: # mur, . sol, S spawn, C checkpoint, N PNJ, E sortie, B boss', ''
    ].join('\n');
}
