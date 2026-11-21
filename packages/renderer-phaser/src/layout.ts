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
export function explorationFormation(x: number, count: number, bounds: { left: number; width: number }, size = WORLD_HERO_SIZE) {
    const spacing = size + 6;
    const width = size + spacing * (count - 1);
    const center = Math.min(bounds.left + bounds.width - width / 2, Math.max(bounds.left + width / 2, x));
    return {
        width,
        x: (index: number) => center + (index - (count - 1) / 2) * spacing
    };
}

/** Cases de combat en pixels affichés. Un cadre entier tient dans chaque case. */
export function battleFormation(width: number, height: number, insets: { top: number; bottom: number }, heroCount = 4) {
    const sideBySide = width >= DESKTOP_WIDTH;
    const zoom = coverZoom(width, height, WIDTH, HEIGHT);
    const gap = 8;
    const heroWidth = sideBySide ? width * .75 : width;
    const enemyWidth = sideBySide ? width - heroWidth : width;
    const columns = sideBySide ? 4 : 2;
    const slot = heroWidth / columns;
    const rows = Math.max(1, Math.ceil(heroCount / columns));
    const arenaBottom = height - insets.bottom - gap;
    const space = arenaBottom - insets.top;
    const previousSlot = width / (sideBySide ? 8 : 4);
    // Sur un écran court, garder les héros un peu plus grands que leur ancien cadre
    // tant qu'au moins 40 px restent disponibles pour le camp adverse.
    const heroMinimum = Math.min(previousSlot - gap + 1, (space - rows * gap - 40) / rows);
    const heroSpace = sideBySide ? space : Math.max(heroMinimum, (space - rows * gap) * .70 / rows);
    const heroSize = Math.min(1.5 * (previousSlot - gap), slot - gap, Math.max(1, heroSpace));
    const enemySpace = sideBySide ? space : space - rows * (heroSize + gap);
    return {
        hero: (index: number) => ({
            x: (index % columns + 0.5) * slot,
            bottom: arenaBottom - Math.floor(index / columns) * (heroSize + gap),
            size: heroSize
        }),
        enemy: (index: number, boss: boolean, count: number) => {
            const slot = enemyWidth / count;
            const size = Math.min((boss ? 680 : 230) * zoom, slot - gap, Math.max(1, enemySpace));
            return {
                x: (sideBySide ? heroWidth : 0) + (index + 0.5) * slot,
                bottom: insets.top + size,
                size
            };
        }
    };
}
