/**
 * Règle C0 (relecture P12 du 26/11, décision David 26/11, bouton : « Façade = entrée ») : on ne marche jamais sur un
 * bâtiment. Une case praticable tombe sur du sol DESSINÉ :
 * - sur un fond peint, le centre de la case est dans le masque de sol du tableau (rectangles en pixels du cadre) ;
 * - sur une carte en tuiles, la case praticable porte une tuile de sol et la case bloquée une tuile de mur.
 */

// Pestouille_Planche_02_Sprites_Tilesets_Enigmes.png, tuile village-sol, boîte [795, 573, 16, 16].
// Filtre : G > R + 10, R > B + 10 et 85 < G < 220. Les 181 pixels retenus sont classés par luminance.
// Chaque vert est la moyenne autour du centile indiqué.
export const HERBE_VILLAGE = {
    ombre: [52, 111, 32], // 10e centile
    base: [83, 140, 40], // 30e centile
    lumiere: [110, 163, 42] // 50e centile
} as const;
export const TAILLE_HERBE_VILLAGE = 512;
export const GRAINE_HERBE_VILLAGE = 0x6d2b79f5;

function valeurHerbe(x: number, y: number, octave: number): number {
    let h = GRAINE_HERBE_VILLAGE ^ Math.imul(x, 0x9e3779b1) ^ Math.imul(y, 0x85ebca77) ^ Math.imul(octave, 0xc2b2ae3d);
    h = Math.imul(h ^ (h >>> 16), 0x7feb352d);
    h = Math.imul(h ^ (h >>> 15), 0x846ca68b);
    return ((h ^ (h >>> 16)) >>> 0) / 0x80000000 - 1;
}

function interpoler(a: number, b: number, t: number): number {
    return a + (b - a) * t;
}

function lisser(t: number): number {
    return t * t * (3 - 2 * t);
}

/** Génère un grain RGBA opaque sur une grille périodique de la taille demandée. */
export function pixelsHerbeVillage(largeur: number, hauteur: number): Uint8ClampedArray {
    const pixels = new Uint8ClampedArray(largeur * hauteur * 4);
    const octaves = ([[4, .16], [2, .40], [1, .40]] as const).map(([pas, poids]) => ({
        pas, poids, colonnes: Math.max(1, Math.round(largeur / pas)), lignes: Math.max(1, Math.round(hauteur / pas))
    }));
    const { ombre, base, lumiere } = HERBE_VILLAGE;
    for (let y = 0; y < hauteur; y++) {
        for (let x = 0; x < largeur; x++) {
            let bruit = 0;
            for (const { pas, poids, colonnes, lignes } of octaves) {
                const u = x * colonnes / largeur, v = y * lignes / hauteur;
                const gauche = Math.floor(u), haut = Math.floor(v);
                const droite = (gauche + 1) % colonnes, bas = (haut + 1) % lignes;
                const tx = lisser(u - gauche), ty = lisser(v - haut);
                const nord = interpoler(valeurHerbe(gauche, haut, pas), valeurHerbe(droite, haut, pas), tx);
                const sud = interpoler(valeurHerbe(gauche, bas, pas), valeurHerbe(droite, bas, pas), tx);
                bruit += poids * interpoler(nord, sud, ty);
            }
            const cible = bruit < 0 ? ombre : lumiere;
            const index = (y * largeur + x) * 4;
            for (let canal = 0; canal < base.length; canal++) {
                pixels[index + canal] = interpoler(base[canal]!, cible[canal]!, Math.abs(bruit));
            }
            pixels[index + 3] = 255;
        }
    }
    return pixels;
}

/** Sol peint de chaque fond d'exploration, en pixels du cadre de l'atlas. Un fond absent d'ici n'est pas mesuré. */
export const solPeint: Readonly<Record<string, readonly { x: number; y: number; w: number; h: number }[]>> = {
    // Façade du temple (510×234) : le palier devant la porte-arbre, puis l'escalier qui s'élargit vers le bas.
    'fond-temple': [
        { x: 229, y: 135, w: 113, h: 15 },
        { x: 244, y: 150, w: 84, h: 17 },
        { x: 238, y: 167, w: 94, h: 17 },
        { x: 232, y: 184, w: 106, h: 16 },
        { x: 224, y: 200, w: 123, h: 17 },
        { x: 209, y: 217, w: 153, h: 17 }
    ]
};

/** Tuiles du jeu de tuiles des planches (`assets/cartes/decoupe.json`, gid Tiled) pour l'intérieur du temple. */
export const TUILE_TEMPLE_SOL = 7, TUILE_TEMPLE_SOL_VARIANTE = 8, TUILE_TEMPLE_MUR = 9;
const SOLS = new Set([TUILE_TEMPLE_SOL, TUILE_TEMPLE_SOL_VARIANTE]);

/** L'intérieur du temple, vu de dessus, est dessiné en tuiles (et non sur la façade peinte). */
export const CARTES_EN_TUILES: ReadonlySet<string> = new Set(['foret_murmures_dungeon']);

/** Tuile dessinée pour chaque case : un mur pour une case bloquée, le sol (ou sa variante prévue par Tiled) sinon. */
export function tuilesInterieur(terrain: readonly string[], sol: readonly number[]): number[][] {
    return terrain.map((ligne, y) => Array.from(ligne, (c, x) => {
        if (c === '#') return TUILE_TEMPLE_MUR;
        const prevue = sol[y * ligne.length + x] ?? TUILE_TEMPLE_SOL;
        return SOLS.has(prevue) ? prevue : TUILE_TEMPLE_SOL;
    }));
}

/** Cases dont le dessin contredit la grille (praticable sur un mur, ou mur dessiné en sol). */
export function casesHorsSolTuiles(terrain: readonly string[], tuiles: readonly (readonly number[])[]): number {
    let n = 0;
    terrain.forEach((ligne, y) => { for (let x = 0; x < ligne.length; x++) if ((ligne[x] === '.') !== SOLS.has(tuiles[y]?.[x] ?? 0)) n++; });
    return n;
}

export function caseHorsSolTemple(caseTerrain: string, cle: string): boolean {
    return caseTerrain === '#' ? cle !== 'temple-pierre' : cle !== 'temple-sol' && cle !== 'temple-sol-variante';
}

/** Cases praticables dont le centre tombe hors du sol peint ; `undefined` si ce fond n'a pas de masque de sol. */
export function casesHorsSolPeint(map: { width: number; height: number; terrain: readonly string[] }, fond: string,
    cadre: { width: number; height: number }): number | undefined {
    const masque = solPeint[fond];
    if (!masque) return undefined;
    const cw = cadre.width / map.width, ch = cadre.height / map.height;
    let n = 0;
    map.terrain.forEach((ligne, y) => {
        for (let x = 0; x < ligne.length; x++) {
            if (ligne[x] !== '.') continue;
            const cx = (x + .5) * cw, cy = (y + .5) * ch;
            if (!masque.some(r => cx >= r.x && cx < r.x + r.w && cy >= r.y && cy < r.y + r.h)) n++;
        }
    });
    return n;
}

/**
 * Décor de l'intérieur du temple (verdict P12 du 26/11, sha b6b7ae4 : « salle vide, sans rapport avec la planche »).
 * Les éléments sont découpés dans `fond-temple` (planche E03, déjà livrée), en px du cadre 510×234 : braseros, lierre,
 * colonnes, filets d'eau. Aucun dessin nouveau. Ils se posent UNIQUEMENT sur des cases de mur dont la case du dessous
 * est praticable (la face visible du mur) : le sol praticable reste libre (C0).
 */
export const DECOR_TEMPLE = [
    { nom: 'brasero', x: 145, y: 107, w: 45, h: 103 },
    { nom: 'lierre', x: 452, y: 18, w: 56, h: 56 },
    { nom: 'colonne', x: 113, y: 18, w: 42, h: 116 },
    { nom: 'eau', x: 44, y: 0, w: 40, h: 176 }
] as const;
export type NomDecorTemple = typeof DECOR_TEMPLE[number]['nom'];

/** Cases de mur décorées : une face de mur adossée (mur au-dessus, case praticable dessous) sur deux, les éléments en alternance. */
export function decorTemple(terrain: readonly string[]): { x: number; y: number; nom: NomDecorTemple }[] {
    const poses: { x: number; y: number; nom: NomDecorTemple }[] = [];
    let n = 0;
    terrain.forEach((ligne, y) => {
        for (let x = 0; x < ligne.length; x++) {
            // Face d'un mur qui donne sur le sol, et adossée : du mur au-dessus. Un bloc isolé d'une case de haut au milieu
            // du sol (temple, rangée 9, x 14 à 16) n'en porte pas : l'élément y semblait flotter (revue P12 de #36).
            if (ligne[x] !== '#' || terrain[y + 1]?.[x] !== '.' || terrain[y - 1]?.[x] !== '#') continue;
            if (n++ % 2 === 0) poses.push({ x, y, nom: DECOR_TEMPLE[poses.length % DECOR_TEMPLE.length]!.nom });
        }
    });
    return poses;
}

/**
 * Palette du temple de pierre (revue P12 de #36, 26/11) : les tuiles du plan « Temple des Racines » de la planche 02 sont
 * vertes (mousse), le temple peint (fond-temple) est en pierre gris-bleu. Les formes des tuiles sont gardées et
 * recolorées par carte de dégradé : la luminance de chaque pixel choisit sa couleur sur une rampe.
 * - pierre (murs) : blocs de pierre de la planche 02 (moyenne rgb 141,154,167, teinte 210°) et pierre claire de
 *   fond-temple, de l'ombre au reflet ;
 * - dalle (sol) : briques du mur du fond de fond-temple (moyenne rgb 52,75,72, teinte 162-176°), assombries pour que
 *   les murs ressortent (≥ 3:1).
 */
export const PALETTE_TEMPLE = {
    pierre: [[44, 54, 70], [112, 126, 146], [160, 172, 188], [214, 222, 232]],
    dalle: [[12, 16, 21], [26, 34, 41], [41, 53, 61], [60, 74, 82]]
} as const satisfies Record<string, readonly (readonly [number, number, number])[]>;

/** Carte de dégradé en place (RGBA) : luminance normalisée sur les pixels opaques, puis interpolation sur la rampe. */
export function recolorer(pixels: Uint8ClampedArray, rampe: readonly (readonly [number, number, number])[]): void {
    const lum = (i: number) => 0.2126 * pixels[i]! + 0.7152 * pixels[i + 1]! + 0.0722 * pixels[i + 2]!;
    let min = Infinity, max = -Infinity;
    for (let i = 0; i < pixels.length; i += 4) {
        if (pixels[i + 3]! === 0) continue;
        min = Math.min(min, lum(i)); max = Math.max(max, lum(i));
    }
    const etendue = max - min || 1;
    for (let i = 0; i < pixels.length; i += 4) {
        if (pixels[i + 3]! === 0) continue;
        const v = (lum(i) - min) / etendue * (rampe.length - 1);
        const k = Math.min(rampe.length - 2, Math.floor(v)), f = v - k;
        for (let c = 0; c < 3; c++) pixels[i + c] = Math.round(rampe[k]![c]! * (1 - f) + rampe[k + 1]![c]! * f);
    }
}
