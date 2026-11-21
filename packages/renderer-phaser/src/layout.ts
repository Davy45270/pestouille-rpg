import type { BattleEvent, TilePoint } from '@pestouille/engine';

export const WIDTH = 960, HEIGHT = 540, STEP_MS = 105;
export const regionOf = (node: string): string => node.split('.')[0] ?? node;

/** Le fond entier conserve son rapport d'aspect. La grille se projette dans son rectangle affiché. */
export function mapProjection(map: { width: number; height: number }, frame: { width: number; height: number }) {
    const scale = Math.min(WIDTH / frame.width, HEIGHT / frame.height);
    const width = frame.width * scale, height = frame.height * scale;
    const left = (WIDTH - width) / 2, top = (HEIGHT - height) / 2;
    const cellWidth = width / map.width, cellHeight = height / map.height;
    return {
        scale, cellWidth, cellHeight, bounds: { left, top, width, height },
        point: ({ x, y }: TilePoint): [number, number] =>
            [left + (x + 0.5) * cellWidth, top + (y + 0.85) * cellHeight]
    };
}

/** Échelle en pixels du canevas par unité de scène, en couvrant toute la fenêtre. */
export function coverZoom(width: number, height: number, artWidth: number, artHeight: number): number {
    return Math.max(width / artWidth, height / artHeight);
}

export const explorationZoom = (width: number, height: number, bounds: { width: number; height: number }): number =>
    1.55 * coverZoom(width, height, bounds.width, bounds.height);

export function battleFeedback(events: readonly BattleEvent[], id: string): { strikes: boolean; hit: boolean } {
    return {
        strikes: events.some(event => event.actorId === id && (event.type === 'damage' || event.type === 'heal')),
        hit: events.some(event => event.targetId === id && event.type === 'damage')
    };
}
