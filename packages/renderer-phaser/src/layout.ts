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
 * derrière lui, sur des cases libres ; jamais sur une case murée (« # »). Deux membres sont toujours séparés d'au moins
 * `ecart.x` cases en colonnes ou `ecart.y` cases en lignes : leurs silhouettes ne se chevauchent pas. */
export function fileDuGroupe(terrain: readonly string[], meneur: TilePoint, regard: Regard, traces: readonly TilePoint[],
    membres: number, ecart: { x: number; y: number }, cadre: { x: number; y: number } = { x: Infinity, y: Infinity }): TilePoint[] {
    const libre = ({ x, y }: TilePoint) => terrain[y]?.[x] !== undefined && terrain[y][x] !== '#';
    const cle = ({ x, y }: TilePoint) => `${x},${y}`;
    const file: TilePoint[] = [{ x: meneur.x, y: meneur.y }];
    const vus = new Set([cle(meneur)]);
    let serre = 1;
    const separee = (at: TilePoint) => file.every(autre => Math.abs(at.x - autre.x) >= serre * ecart.x || Math.abs(at.y - autre.y) >= serre * ecart.y);
    // La file tient dans le champ de la caméra, qui vise Pestouille (25/11) : chaque suiveur reste à `cadre.x` colonnes et
    // `cadre.y` lignes de lui au plus. Faute de place sur sa ligne, il se range sur une autre plutôt que hors champ.
    let borne = true;
    const tient = (at: TilePoint) => !borne || (Math.abs(at.x - meneur.x) <= cadre.x && Math.abs(at.y - meneur.y) <= cadre.y);
    let dernier: TilePoint = file[0]!;
    const avancer = (at: TilePoint): void => {
        vus.add(cle(at));
        dernier = at;
        if (file.length < membres && separee(at) && tient(at)) file.push(at);
    };
    for (const trace of traces) {
        if (file.length >= membres || Math.abs(trace.x - dernier.x) + Math.abs(trace.y - dernier.y) !== 1
            || !libre(trace) || vus.has(cle(trace))) break;
        avancer({ x: trace.x, y: trace.y });
    }
    // Puis les cases libres atteignables depuis Pestouille (parcours en largeur), classées pour former une file derrière
    // lui : distance de marche, plus trois fois l'écart latéral à sa ligne. D'abord sans dépasser sa ligne dans le sens
    // de son regard (ce qui est devant lui reste dégagé), ensuite partout s'il manque de la place, enfin hors du cadre.
    const [fx, fy] = PAS_REGARD[regard];
    const derriere = (at: TilePoint) => (at.x - meneur.x) * fx + (at.y - meneur.y) * fy <= 0;
    const lateral = (at: TilePoint) => Math.abs((at.x - meneur.x) * fy - (at.y - meneur.y) * fx);
    const ordre = [DOS[regard], 'west', 'east', 'north', 'south'] as const;
    // Passes : derrière lui dans le cadre ; partout dans le cadre ; dans le cadre en se serrant (écart moitié) plutôt que
    // sortir du champ ; enfin hors du cadre s'il le faut.
    const cadreFini = Number.isFinite(cadre.x) || Number.isFinite(cadre.y);
    const passes = [[derriere, true, 1], [null, true, 1], ...(cadreFini ? [[null, true, .5], [null, false, 1]] as const : [])] as const;
    const classement = new Map<unknown, TilePoint[]>();
    const classer = (permis: ((at: TilePoint) => boolean) | null): TilePoint[] => {
        const deja = classement.get(permis);
        if (deja) return deja;
        const distance = new Map([[cle(meneur), 0]]);
        const atteintes: TilePoint[] = [{ x: meneur.x, y: meneur.y }];
        for (let tete = 0; tete < atteintes.length; tete++) {
            const depuis = atteintes[tete]!;
            for (const vers of ordre) {
                const at = { x: depuis.x + PAS_REGARD[vers][0], y: depuis.y + PAS_REGARD[vers][1] };
                if (distance.get(cle(depuis))! >= 12 || !libre(at) || (permis && !permis(at)) || distance.has(cle(at))) continue;
                distance.set(cle(at), distance.get(cle(depuis))! + 1);
                atteintes.push(at);
            }
        }
        const classees = atteintes.slice(1).map(at => ({ at, score: distance.get(cle(at))! + 3 * lateral(at) }))
            .sort((a, b) => a.score - b.score).map(({ at }) => at);
        classement.set(permis, classees);
        return classees;
    };
    for (const [permis, dansCadre, resserrement] of passes) {
        if (file.length >= membres) break;
        borne = dansCadre;
        serre = resserrement;
        for (const at of classer(permis)) {
            if (file.length >= membres) break;
            if (!vus.has(cle(at)) || !dansCadre || serre < 1) avancer(at);
        }
    }
    while (file.length < membres) file.push(file[file.length - 1]!);
    return file;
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
