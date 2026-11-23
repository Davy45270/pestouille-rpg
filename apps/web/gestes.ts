import type { Dir, TilePoint } from '@pestouille/engine';

export const SEUIL_GLISSER = 24;

export function directionDominante(dx: number, dy: number): Dir | undefined {
    if (dx === 0 && dy === 0) return undefined;
    return Math.abs(dx) >= Math.abs(dy) ? (dx < 0 ? 'left' : 'right') : (dy < 0 ? 'up' : 'down');
}

export function lireGeste(depart: TilePoint, point: TilePoint, dejaGlisse: boolean) {
    const dx = point.x - depart.x, dy = point.y - depart.y;
    const aDistance = Math.hypot(dx, dy) >= SEUIL_GLISSER;
    return { glisse: dejaGlisse || aDistance, direction: aDistance ? directionDominante(dx, dy) : undefined };
}
