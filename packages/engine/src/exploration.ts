import { blockTile } from '@pestouille/world';
import type { GameData, GameState, GridAction } from './game.ts';
import { canUseMapExit, samePoint, solveMap, type TileExit, type TileMap, type TilePoint } from '@pestouille/world';
import { canEnter, transitionWorld } from '@pestouille/world';

export interface GridPosition { mapId: string; at: TilePoint }
export type Facing = 'north' | 'south' | 'east' | 'west';

/** Un pas sur la grille oriente le groupe. Sans pas, la pose courante est conservée. */
export function facingAfterStep(facing: Facing, from?: GridPosition, to?: GridPosition): Facing {
    if (!from || !to || from.mapId !== to.mapId) return facing;
    const dx = to.at.x - from.at.x, dy = to.at.y - from.at.y;
    if (Math.abs(dx) + Math.abs(dy) !== 1) return facing;
    if (dx !== 0) return dx < 0 ? 'west' : 'east';
    return dy < 0 ? 'north' : 'south';
}

/** Les sauvegardes et journaux historiques retrouvent les coordonnées de leur dernier repère. */
export function gridPosition(state: GameState, data: GameData): GridPosition | undefined {
    const position = state.grid ?? data.mapLocations?.[state.node];
    if (!position) return undefined;
    const at = !state.grid && state.puzzle?.kind === 'blocks'
        ? blockTile(position.at, ...state.puzzle.player) : { ...position.at };
    return { mapId: position.mapId, at };
}

export function gridNode(data: GameData, mapId: string, at: TilePoint): string | undefined {
    return Object.entries(data.mapLocations ?? {}).find(([, l]) => l.mapId === mapId && samePoint(l.at, at))?.[0];
}

export function exitDestination(data: GameData, mapId: string, exit: TileExit): string | undefined {
    if (exit.targetSpawn !== 'main' || !data.maps?.[exit.targetMapId]) return undefined;
    // La tranche jouable relie les deux régions aux repères du graphe existant.
    for (const [a, b] of data.world.transitions) {
        const from = data.mapLocations?.[a]?.mapId;
        const to = data.mapLocations?.[b]?.mapId;
        if (from === mapId && to === exit.targetMapId) return b;
        if (to === mapId && from === exit.targetMapId) return a;
    }
    return undefined;
}

function mapDoor(data: GameData, mapId: string, exit: TileExit, flags: readonly string[]) {
    const to = exitDestination(data, mapId, exit);
    if (!to) return undefined;
    const target = data.maps?.[exit.targetMapId];
    const arrival = target && gridNode(data, target.id, target.arrival ?? target.spawn);
    const open = canUseMapExit(exit, flags) && canEnter(data.world, to, flags)
        && (!arrival || canEnter(data.world, arrival, flags));
    return { id: exit.id, targetMapId: exit.targetMapId, to, open };
}

export function gridExits(state: GameState, data: GameData) {
    const position = gridPosition(state, data);
    if (!position || state.battle) return [];
    const available = data.maps?.[position.mapId]?.exits ?? [];
    return available.flatMap(exit => {
        if (!samePoint(position.at, exit.at)) return [];
        const passage = mapDoor(data, position.mapId, exit, state.flags);
        return passage ? [passage] : [];
    });
}

export function walkingRoute(data: GameData, map: TileMap, from: TilePoint, to: TilePoint): GridAction[] | undefined {
    const occupied = [
        ...Object.values(data.mapLocations ?? {}).filter(l => l.mapId === map.id).map(l => l.at),
        ...map.exits.map(exit => exit.at)
    ].filter(at => !samePoint(at, from) && !samePoint(at, to));
    const terrain = map.terrain.map((row, y) => Array.from(row, (cell, x) =>
        occupied.some(at => at.x === x && at.y === y) ? '#' : cell).join(''));
    const route = solveMap({ ...map, terrain }, from, to);
    return route.status === 'solved' ? route.moves.map(at => ({ type: 'walk', to: at })) : undefined;
}

/** Les raccourcis visent un repère et évitent de déclencher les autres en route. */
export function gridRoute(state: GameState, data: GameData, to: string): GridAction[] | undefined {
    if (state.battle || !transitionWorld(state, data.world, to).ok) return undefined;
    const from = gridPosition(state, data);
    const goal = data.mapLocations?.[to];
    const map = from && data.maps?.[from.mapId];
    const target = goal && data.maps?.[goal.mapId];
    if (!from || !goal || !map || !target) return undefined;
    if (map.id === target.id) return walkingRoute(data, map, from.at, goal.at);
    for (const exit of map.exits) {
        const passage = mapDoor(data, map.id, exit, state.flags);
        if (passage?.to !== to || !passage.open) continue;
        const before = walkingRoute(data, map, from.at, exit.at);
        const after = walkingRoute(data, target, target.arrival ?? target.spawn, goal.at);
        if (before && after) return [...before, { type: 'use_exit', id: exit.id }, ...after];
    }
    return undefined;
}
