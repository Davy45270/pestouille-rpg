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

export const DESKTOP_WIDTH = 800;
export const WORLD_HERO_SIZE = 52;

/** Centre la rangée sur le groupe, y compris quand le meneur approche du bord de la carte. */
export function explorationFormation(x: number, count: number, bounds: { left: number; width: number }) {
    const spacing = WORLD_HERO_SIZE + 6;
    const width = WORLD_HERO_SIZE + spacing * (count - 1);
    const center = Math.min(bounds.left + bounds.width - width / 2, Math.max(bounds.left + width / 2, x));
    return {
        width,
        x: (index: number) => center + (index - (count - 1) / 2) * spacing
    };
}

/** Cases de combat en pixels affichés. Un cadre entier tient dans chaque case. */
export function battleFormation(width: number, height: number, insets: { top: number; bottom: number }) {
    const sideBySide = width >= DESKTOP_WIDTH;
    const zoom = coverZoom(width, height, WIDTH, HEIGHT);
    const gap = 8;
    const teamWidth = sideBySide ? width / 2 : width;
    const arenaBottom = height - insets.bottom - gap;
    const space = arenaBottom - insets.top;
    const heroSize = Math.min(196 * zoom, teamWidth / 4 - gap, Math.max(1, (space - gap) / (sideBySide ? 1 : 2)));
    const enemySpace = sideBySide ? space : space - heroSize - gap;
    return {
        hero: (index: number) => ({
            x: (index + 0.5) * teamWidth / 4,
            bottom: arenaBottom,
            size: heroSize
        }),
        enemy: (index: number, boss: boolean, count: number) => {
            const slot = teamWidth / count;
            const size = Math.min((boss ? 680 : 230) * zoom, slot - gap, Math.max(1, enemySpace));
            return {
                x: (sideBySide ? teamWidth : 0) + (index + 0.5) * slot,
                bottom: insets.top + size,
                size
            };
        }
    };
}
