export interface TilePoint { x: number; y: number }

export interface TileExit {
    id: string;
    at: TilePoint;
    targetMapId: string;
    targetSpawn: string;
    requiredFlags?: readonly string[];
}

export interface TileEntity {
    id: string;
    at: TilePoint;
    kind: 'checkpoint' | 'npc' | 'boss' | 'enemy' | 'chest' | 'puzzle';
    definitionId?: string;
}

export interface TileMap {
    id: string;
    regionId: string;
    width: number;
    height: number;
    tileSize: number;
    terrain: readonly string[];
    spawn: TilePoint;
    arrival?: TilePoint;
    exits: readonly TileExit[];
    entities: readonly TileEntity[];
}

export interface TilePosition { at: TilePoint; opened: readonly string[] }

export type MapSolution =
    | { status: 'solved'; moves: TilePoint[] }
    | { status: 'unknown' | 'unsolvable' };

export const samePoint = (a: TilePoint, b: TilePoint) => a.x === b.x && a.y === b.y;

export function moveOnMap(map: TileMap, state: TilePosition, to: TilePoint): TilePosition {
    if (Math.abs(state.at.x - to.x) + Math.abs(state.at.y - to.y) !== 1
        || map.terrain[to.y]?.[to.x] !== '.') return state;
    return { at: { ...to }, opened: [...state.opened] };
}

export function canUseMapExit(exit: TileExit, flags: readonly string[]): boolean {
    return (exit.requiredFlags ?? []).every(flag => flags.includes(flag));
}

export function mapExitAt(map: TileMap, at: TilePoint, flags: readonly string[]): TileExit | undefined {
    return map.exits.find(exit => samePoint(exit.at, at) && canUseMapExit(exit, flags));
}

export function openMapChest(map: TileMap, state: TilePosition, id: string): TilePosition {
    const key = `${map.id}:${id}`;
    if (state.opened.includes(key) || !map.entities.some(entity =>
        entity.kind === 'chest' && entity.id === id && samePoint(entity.at, state.at))) return state;
    return { at: { ...state.at }, opened: [...state.opened, key] };
}

interface SearchEntry { point: TilePoint; parent: SearchEntry | null }

export function solveMap(map: TileMap, start: TilePoint, goal: TilePoint, budget = Infinity): MapSolution {
    if (map.terrain[start.y]?.[start.x] !== '.' || map.terrain[goal.y]?.[goal.x] !== '.') return { status: 'unsolvable' };
    const seen = new Set([`${start.x},${start.y}`]);
    const queue: SearchEntry[] = [{ point: start, parent: null }];
    for (const [index, entry] of queue.entries()) {
        if (index >= budget) return { status: 'unknown' };
        const { x, y } = entry.point;
        if (x === goal.x && y === goal.y) {
            const moves: TilePoint[] = [];
            for (let cell = entry; cell.parent !== null; cell = cell.parent) moves.push({ ...cell.point });
            return { status: 'solved', moves: moves.reverse() };
        }
        for (const point of [{ x, y: y - 1 }, { x: x - 1, y }, { x: x + 1, y }, { x, y: y + 1 }]) {
            const key = `${point.x},${point.y}`;
            if (map.terrain[point.y]?.[point.x] !== '.' || seen.has(key)) continue;
            seen.add(key);
            queue.push({ point, parent: entry });
        }
    }
    return { status: 'unsolvable' };
}

export interface MapLocation {
    mapId: string;
    at: TilePoint;
    objectives: readonly { kind: import('@pestouille/quests').ObjectiveKind; targetId: string; questId?: string; afterEvent?: string }[];
}
