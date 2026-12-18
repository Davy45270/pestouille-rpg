import type { BattleEvent, GameAction, TilePoint } from '@pestouille/engine';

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

/** Trace du groupe hors du village (file en serpent, 25/11) : la case de Pestouille, puis les cases où il a marché, de
 * la plus récente à la plus ancienne, tant qu'elles se suivent (deux cases voisines, libres). Au-delà, et sans traces
 * à l'entrée d'une carte, le groupe est censé arriver de derrière lui : la trace se prolonge dans le sens où elle
 * s'éloignait (dans son dos, à défaut), en escalier quand un mur l'arrête, jamais deux fois par la même case. */
export function traceDuGroupe(terrain: readonly string[], meneur: TilePoint, regard: Regard, traces: readonly TilePoint[],
    longueur = 48): TilePoint[] {
    const libre = ({ x, y }: TilePoint) => terrain[y]?.[x] !== undefined && terrain[y][x] !== '#';
    const trace: TilePoint[] = [{ x: meneur.x, y: meneur.y }];
    for (const at of traces) {
        const dernier = trace[trace.length - 1]!;
        if (trace.length >= longueur || Math.abs(at.x - dernier.x) + Math.abs(at.y - dernier.y) !== 1 || !libre(at)) break;
        trace.push({ x: at.x, y: at.y });
    }
    // Distance de marche depuis Pestouille : la trace prolongée s'en éloigne à chaque case, sans jamais tourner autour.
    const cle = ({ x, y }: TilePoint) => `${x},${y}`;
    const distance = new Map([[cle(meneur), 0]]);
    for (const file = [trace[0]!]; file.length;) {
        const depuis = file.shift()!;
        for (const [dx, dy] of Object.values(PAS_REGARD)) {
            const at = { x: depuis.x + dx, y: depuis.y + dy };
            if (!libre(at) || distance.has(cle(at))) continue;
            distance.set(cle(at), distance.get(cle(depuis))! + 1);
            file.push(at);
        }
    }
    // Profondeur : longueur du plus long chemin qui s'éloigne encore de Pestouille depuis une case (on évite les poches).
    const profondeur = new Map<string, number>();
    for (const [c, d] of [...distance].sort((a, b) => b[1] - a[1])) {
        const [cx, cy] = c.split(',').map(Number) as [number, number];
        profondeur.set(c, 1 + Math.max(0, ...Object.values(PAS_REGARD).map(([dx, dy]) => {
            const n = `${cx + dx},${cy + dy}`;
            return distance.get(n) === d + 1 ? profondeur.get(n) ?? 0 : 0;
        })));
    }
    const vues = new Set(trace.map(cle));
    const fin = trace[trace.length - 1]!, avant = trace[trace.length - 2];
    const sens: readonly [number, number] = avant ? [fin.x - avant.x, fin.y - avant.y] : PAS_REGARD[DOS[regard]];
    // Tout droit d'abord, sinon de côté (le côté déjà pris de préférence : un escalier), en s'éloignant de lui.
    let cote: readonly [number, number] | undefined;
    while (trace.length < longueur) {
        const depuis = trace[trace.length - 1]!, ici = distance.get(cle(depuis)) ?? 0;
        const cotes: (readonly [number, number])[] = [[sens[1], sens[0]], [-sens[1], -sens[0]]];
        if (cote) cotes.sort(c => (c[0] === cote![0] && c[1] === cote![1] ? -1 : 1));
        const candidats = [sens, ...cotes, [-sens[0], -sens[1]] as const].filter(([dx, dy]) => {
            const at = { x: depuis.x + dx, y: depuis.y + dy };
            return libre(at) && !vues.has(cle(at));
        });
        const loin = ([dx, dy]: readonly [number, number]) => distance.get(cle({ x: depuis.x + dx, y: depuis.y + dy })) ?? -1;
        // Au fond d'une impasse, la trace revient le long de Pestouille par la case la plus éloignée qui reste.
        const profond = ([dx, dy]: readonly [number, number]) => profondeur.get(cle({ x: depuis.x + dx, y: depuis.y + dy })) ?? 0;
        // Une file de quatre tient sur 16 cases au plus (Pestouille plus 3 rangs de 4 lignes, en portrait).
        const reste = Math.min(16, longueur - trace.length);
        const eloignes = candidats.filter(c => loin(c) > ici);
        // Dans l'ordre de préférence, la première case d'où la trace peut encore s'éloigner assez ; sinon la plus profonde.
        const pris = eloignes.find(c => profond(c) >= reste)
            ?? eloignes.reduce<readonly [number, number] | undefined>((m, c) => (m && profond(m) >= profond(c) ? m : c), undefined)
            ?? candidats.reduce<readonly [number, number] | undefined>((m, c) => (m && loin(m) >= loin(c) ? m : c), undefined);
        if (!pris) break;
        if (pris !== sens) cote = pris;
        const at = { x: depuis.x + pris[0], y: depuis.y + pris[1] };
        vues.add(cle(at));
        trace.push(at);
    }
    return trace;
}

/** Boîte affichée d'un héros, relative au point de ses pieds. */
export type BoiteHeros = { x: number; y: number; width: number; height: number };
/** Position d'un membre sur la trace : point affiché et indice du segment de la trace où il se tient. */
export type PlaceSurTrace = { x: number; y: number; segment: number };

/** File en serpent (25/11) : Pestouille au début de la ligne brisée `trace` (en pixels), chaque suiveur, dans l'ordre
 * fixe du groupe, au premier point de la trace derrière le précédent où sa boîte, élargie de `jeu`, ne touche aucun
 * héros déjà placé. Personne ne quitte la trace ni ne double un autre : la file ne se réordonne jamais, et deux héros
 * ne se chevauchent à aucun instant d'un pas, puisque la vue rappelle ce placement à chaque image du glissement. */
export function placerSurTrace(trace: readonly (readonly [number, number])[], boites: readonly BoiteHeros[], jeu = 6,
    pasBalayage = 2): PlaceSurTrace[] {
    const longueurs = trace.slice(1).map((p, i) => Math.hypot(p[0] - trace[i]![0], p[1] - trace[i]![1]));
    const total = longueurs.reduce((a, b) => a + b, 0);
    const point = (abscisse: number): PlaceSurTrace => {
        let reste = Math.max(0, abscisse);
        for (const [i, l] of longueurs.entries()) {
            if (reste <= l || i === longueurs.length - 1) {
                const f = l > 0 ? Math.min(1, reste / l) : 1, a = trace[i]!, b = trace[i + 1]!;
                return { x: a[0] + (b[0] - a[0]) * f, y: a[1] + (b[1] - a[1]) * f, segment: i };
            }
            reste -= l;
        }
        return { x: trace[0]![0], y: trace[0]![1], segment: 0 };
    };
    const touche = (p: PlaceSurTrace, b: BoiteHeros, q: PlaceSurTrace, c: BoiteHeros) =>
        Math.min(p.x + b.x + b.width, q.x + c.x + c.width) - Math.max(p.x + b.x, q.x + c.x) > -jeu
        && Math.min(p.y + b.y + b.height, q.y + c.y + c.height) - Math.max(p.y + b.y, q.y + c.y) > -jeu;
    const places: PlaceSurTrace[] = [point(0)];
    let abscisse = 0;
    for (let rang = 1; rang < boites.length; rang++) {
        let p = point(abscisse);
        while (abscisse < total && places.some((q, j) => touche(p, boites[rang]!, q, boites[j]!))) {
            abscisse = Math.min(total, abscisse + pasBalayage);
            p = point(abscisse);
        }
        places.push(p);
    }
    return places;
}

/** Cases de combat en pixels affichés. Un cadre entier tient dans chaque case. */
export function battleFormation(width: number, height: number, insets: { top: number; bottom: number; right?: number; minEnemySize?: number; actionsTop?: number }, heroCount = 4) {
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
            const rangee = (largeur: number) => {
                const first = Math.min(largeur - (count - 1) * (32 + gap), Math.max(largeur / count, minEnemySize + gap));
                const rest = count > 1 ? (largeur - first) / (count - 1) : 0;
                const slot = index === 0 ? first : rest;
                const size = Math.min(Math.max((boss ? 680 : 230) * zoom, minEnemySize), slot - gap, Math.max(1, enemySpace));
                return { x: index === 0 ? first / 2 : first + (index - 0.5) * rest, bottom: insets.top + size, size };
            };
            // La colonne du menu d'action n'est retirée qu'à sa hauteur : si toute la rangée ennemie tient au-dessus du
            // menu, elle se centre sur la largeur entière de la scène (25/11, 1280×800 : moitié droite vide sinon).
            const etroite = rangee(arenaWidth);
            if (insets.actionsTop === undefined || arenaWidth >= width) return etroite;
            const large = rangee(width);
            // Sur la largeur entière, la rangée est plafonnée à la hauteur libre au-dessus du menu. Elle ne revient à la
            // colonne étroite que si ce plafond descend sous la taille minimale d'un ennemi. Le choix ne dépend que de
            // la scène, il est donc le même pour chaque ennemi. Le 26/11 en 1280×800, le menu agrandi (×1,5) dépassait
            // la rangée large non plafonnée de quelques pixels : les trois ennemis du Roncier se serraient dans les
            // 54 % de gauche, au-dessus d'une moitié droite vide.
            const plafond = insets.actionsTop - gap - insets.top;
            if (plafond < minEnemySize) return etroite;
            const size = Math.min(large.size, plafond);
            return { ...large, size, bottom: insets.top + size };
        }
    };
}

/** Rapproche la rangée commune en conservant la taille réservée à chaque cadre. */
export function avanceRangee(hero: { bottom: number; size: number }, ennemis: readonly { bottom: number }[]): number {
    if (!ennemis.length) return 0;
    const vide = hero.bottom - hero.size - Math.max(...ennemis.map(ennemi => ennemi.bottom));
    return Math.max(0, vide * .30);
}

export function dureeFondu(avant: string | undefined, apres: string | undefined, reduit: boolean) {
    if (!avant || !apres || avant === apres || reduit) return 0;
    return apres === 'combat' ? 320 : 220;
}

export function ombreAuSol(largeur: number, hauteur: number) {
    const rayon = Math.min(largeur, hauteur) * .35;
    return { largeur: rayon * 2, hauteur: Math.max(2, rayon * .44) };
}

export function impacts(events: readonly BattleEvent[], action?: GameAction) {
    const totaux = new Map<string, { degats?: number; soin?: number; objet?: string }>();
    for (const { type, targetId, actorId, amount } of events) {
        if (!targetId || amount === undefined || (type !== 'damage' && type !== 'heal')) continue;
        const bilan = totaux.get(targetId) ?? {};
        if (type === 'damage') bilan.degats = (bilan.degats ?? 0) + amount;
        else {
            bilan.soin = (bilan.soin ?? 0) + amount;
            const commande = action?.type === 'battle' && action.commands.find(c => c.actorId === actorId);
            if (commande && commande.type === 'item') bilan.objet = commande.itemId;
        }
        totaux.set(targetId, bilan);
    }
    return totaux;
}
