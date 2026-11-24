import type { BattleEvent, TilePoint } from '@pestouille/engine';

export const WIDTH = 960, HEIGHT = 540, STEP_MS = 105;
export const regionOf = (node: string): string => node.split('.')[0] ?? node;

/** Le fond entier conserve son rapport d'aspect. La grille se projette dans son rectangle affiché. */
export function mapProjection(map: { width: number; height: number }, frame: { width: number; height: number }) {
    const scale = Math.min(WIDTH / frame.width, HEIGHT / frame.height);
    const width = frame.width * scale, height = frame.height * scale;
    return gridProjection(map, { left: (WIDTH - width) / 2, top: (HEIGHT - height) / 2, width, height }, scale);
}

export function gridProjection(map: { width: number; height: number },
    bounds: { left: number; top: number; width: number; height: number }, scale = 1) {
    const { left, top, width, height } = bounds;
    const cellWidth = width / map.width, cellHeight = height / map.height;
    return {
        scale, cellWidth, cellHeight, bounds,
        cell: (x: number, y: number): TilePoint => ({
            x: Math.floor((x - left) / cellWidth), y: Math.floor((y - top) / cellHeight)
        }),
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

type Regard = 'north' | 'south' | 'east' | 'west';
const PAS_REGARD: Record<Regard, readonly [number, number]> = { north: [0, -1], south: [0, 1], east: [1, 0], west: [-1, 0] };
const DOS: Record<Regard, Regard> = { north: 'south', south: 'north', east: 'west', west: 'east' };

/** Cases du groupe hors du village (arbitrage du 24/11) : Pestouille sur sa case, les suiveurs sur ses traces, puis
 * derrière lui, une case libre tous les `pasCases`. Aucun suiveur ne s'arrête sur une case murée (« # »). */
export function fileDuGroupe(terrain: readonly string[], meneur: TilePoint, regard: Regard, traces: readonly TilePoint[],
    membres: number, pasCases: number): TilePoint[] {
    const libre = ({ x, y }: TilePoint) => terrain[y]?.[x] !== undefined && terrain[y][x] !== '#';
    const cle = ({ x, y }: TilePoint) => `${x},${y}`;
    const voulu = 1 + Math.max(0, membres - 1) * pasCases;
    const chemin: TilePoint[] = [{ x: meneur.x, y: meneur.y }];
    const vus = new Set([cle(meneur)]);
    for (const trace of traces) {
        const dernier = chemin[chemin.length - 1]!;
        if (chemin.length >= voulu || Math.abs(trace.x - dernier.x) + Math.abs(trace.y - dernier.y) !== 1
            || !libre(trace) || vus.has(cle(trace))) break;
        chemin.push({ x: trace.x, y: trace.y });
        vus.add(cle(trace));
    }
    let sens: Regard = DOS[regard];
    if (chemin.length > 1) {
        const [a, b] = [chemin[chemin.length - 2]!, chemin[chemin.length - 1]!];
        sens = b.x > a.x ? 'east' : b.x < a.x ? 'west' : b.y > a.y ? 'south' : 'north';
    }
    while (chemin.length < voulu) {
        const dernier = chemin[chemin.length - 1]!;
        const suivant = ([sens, DOS[regard], 'west', 'east', 'north', 'south'] as const)
            .map(vers => ({ vers, at: { x: dernier.x + PAS_REGARD[vers][0], y: dernier.y + PAS_REGARD[vers][1] } }))
            .find(({ at }) => libre(at) && !vus.has(cle(at)));
        if (!suivant) break;
        chemin.push(suivant.at);
        vus.add(cle(suivant.at));
        sens = suivant.vers;
    }
    return Array.from({ length: membres }, (_, i) => chemin[Math.min(i * pasCases, chemin.length - 1)]!);
}

/** Cases de combat en pixels affichés. Un cadre entier tient dans chaque case. */
export function battleFormation(width: number, height: number, insets: { top: number; bottom: number; right?: number; minEnemySize?: number }, heroCount = 4) {
    const zoom = coverZoom(width, height, WIDTH, HEIGHT);
    const gap = 8;
    const arenaWidth = width - (insets.right ?? 0);
    const minEnemySize = insets.minEnemySize ?? 0;
    const arenaBottom = height - insets.bottom - gap;
    const space = arenaBottom - insets.top;
    const slots = Math.max(4, heroCount);
    const previousSlot = width / (width >= DESKTOP_WIDTH ? 8 : 4);
    const target = 1.2 * (previousSlot - gap);
    const heroSize = Math.max(1, Math.min(target, (arenaWidth - (slots - 1) * gap) / slots,
        space - gap - Math.max(40, minEnemySize)));
    const step = heroSize + gap;
    const enemySpace = space - heroSize - gap;
    return {
        hero: (index: number) => ({
            x: arenaWidth / 2 + (index - (heroCount - 1) / 2) * step,
            bottom: arenaBottom,
            size: heroSize
        }),
        enemy: (index: number, boss: boolean, count: number) => {
            const first = Math.min(arenaWidth - (count - 1) * (32 + gap), Math.max(arenaWidth / count, minEnemySize + gap));
            const rest = count > 1 ? (arenaWidth - first) / (count - 1) : 0;
            const slot = index === 0 ? first : rest;
            const size = Math.min(Math.max((boss ? 680 : 230) * zoom, minEnemySize), slot - gap, Math.max(1, enemySpace));
            return {
                x: index === 0 ? first / 2 : first + (index - 0.5) * rest,
                bottom: insets.top + size,
                size
            };
        }
    };
}

/** Rapproche la rangée commune en conservant la taille réservée à chaque cadre. */
export function avanceRangee(hero: { bottom: number; size: number }, ennemis: readonly { bottom: number }[]): number {
    if (!ennemis.length) return 0;
    const vide = hero.bottom - hero.size - Math.max(...ennemis.map(ennemi => ennemi.bottom));
    return Math.max(0, vide * .30);
}
