import type { TilePoint } from '@pestouille/engine';
import { gridProjection } from './layout';

export const TAILLE_CASE_VILLAGE = 24;
export const TAILLE_HEROS_VILLAGE = 54;
export const TUILE_PAVE = 2;

interface DecorVillage {
    id: string;
    atlas: string;
    ancre: TilePoint;
    taille: number;
    porte?: { id: string; at: TilePoint };
    /** Case devant la porte dessinée du bâtiment, où arrive l'allée pavée qui le relie à la place (24/11). */
    entree?: TilePoint;
    /** Mobilier : posé à plat (dalle, tapis, fleurs au ras du sol), donc franchissable. Absent : il dépasse du sol. */
    plat?: boolean;
}

function facade(id: string, x: number, y: number, porte?: DecorVillage['porte'], taille = 160): DecorVillage {
    return { id, atlas: `v2-${id}`, ancre: { x, y }, taille, ...(porte ? { porte } : {}) };
}

function mobilier(id: string, x: number, y: number, taille: number, plat = false): DecorVillage {
    return { id, atlas: 'v2-place', ancre: { x, y }, taille, ...(plat ? { plat } : {}) };
}

function lisiere(id: string, x: number, y: number, taille: number, plat = false): DecorVillage {
    return { id, atlas: 'v2-arbre-village', ancre: { x, y }, taille, ...(plat ? { plat } : {}) };
}

/** Objet des planches e03 posé devant un bâtiment, comme repère de son identité (arbitrage du 24/11). */
function objet(id: string, x: number, y: number, taille: number): DecorVillage {
    return { id, atlas: 'e03-objets', ancre: { x, y }, taille };
}

function sol(id: string, x: number, y: number, taille: number): DecorVillage {
    return { id, atlas: 'v2-place-sol', ancre: { x, y }, taille, plat: true };
}

const arbresBordure: readonly (readonly [number, number, number])[] = [
    // Au nord, laisser le puits dégagé entre les deux groupes.
    [1.8, 2.4, 116], [5.1, 1.05, 111], [8.6, 1.15, 122], [12.3, 1.05, 105],
    [20.3, 2.2, 114], [24.1, 2.5, 124], [27.7, 2.7, 117], [31.1, 2.9, 125],
    [0.15, 6.8, 122], [-.95, 10.65, 110], [-.85, 14.65, 121], [0.05, 18.7, 114], [0.6, 22.5, 125],
    // La couronne du premier arbre au sud de la sortie commence après l’allée.
    [31.85, 6.8, 120], [31.9, 10.75, 115], [31.75, 18.6, 120], [31.8, 22.7, 117],
    [3.9, 26.7, 126], [7.6, 26.8, 118], [11.25, 27.1, 128], [15.2, 27.8, 124],
    [19.1, 26.8, 117], [22.9, 26.9, 125], [26.65, 26.7, 118], [30, 26.8, 126]
];

/** Prolonge les bois dans les marges visibles de la caméra, hors de la grille jouable. */
export function boisHorsCarte({ width, height }: { width: number; height: number }): DecorVillage[] {
    const arbres: DecorVillage[] = [];
    for (let y = -4; y <= height + 8; y += 4) {
        for (let x = -12; x <= width + 12; x += 4) {
            const rangPair = y % 8 === 0;
            const ancreX = x + (rangPair ? .6 : -.6);
            const ancreY = y - .35 * Number(rangPair);
            if (ancreX <= -2.7 || ancreX >= width + 2.7 || ancreY <= 0 || ancreY >= height + 6) {
                arbres.push(lisiere('arbre', ancreX, ancreY, rangPair ? 125 : 118));
            }
        }
    }
    return arbres;
}

export const decorsVillage: readonly DecorVillage[] = [
    facade('maison-paysan', 8.5, 8.95, { id: 'village.home', at: { x: 10, y: 8 } }),
    facade('temple-soigneur', 13.7, 10.95, { id: 'village.clinic', at: { x: 13, y: 10 } }, 144),
    // Décaler la façade d’un quart de pixel pour éviter d’échantillonner un bord de pixel après projection.
    facade('forgeron', 22.49, 8.95, { id: 'village.forge', at: { x: 22, y: 8 } }),
    { ...facade('auberge', 24.5, 18.35, { id: 'village.inn', at: { x: 22, y: 16 } }, 136), entree: { x: 24, y: 18 } },
    { ...facade('armurier', 10.8, 22.6, undefined), entree: { x: 14, y: 21 } },
    { ...facade('herboriste', 5.8, 16.5, undefined), entree: { x: 7, y: 17 } },
    facade('puits', 16.5, 2.95, { id: 'enter_dungeon', at: { x: 16, y: 2 } }, 114),
    mobilier('fontaine', 16.7, 10.9, 68),
    mobilier('banc', 13.4, 14.8, 53),
    mobilier('lanterne', 15.4, 15.8, 47),
    mobilier('banniere-bleue', 11.2, 13.5, 54),
    mobilier('etal', 14.5, 18.5, 69),
    mobilier('caisses', 16.6, 18.5, 42),
    mobilier('pot-fleurs-rose', 17.9, 14.95, 42),
    mobilier('panneau-indicateur', 28.5, 14.9, 44),
    mobilier('banniere-rouge', 24.5, 9.95, 54),
    mobilier('panneau-affichage', 18.5, 20.95, 48),
    mobilier('pot-fleurs-blanc', 28.5, 20.95, 38),
    // Un objet par bâtiment, repère de son identité : tonneau de l'auberge, chaudron de l'herboriste, pot du paysan.
    objet('tonneau', 26.5, 18.95, 34),
    objet('chaudron', 3.5, 18.95, 36),
    objet('pot', 3.5, 8.95, 30),
    // Dalles posées à plat : franchissables.
    sol('dalle-carree', 24.5, 20.2, 40),
    lisiere('dalle-grise', 5.5, 20.2, 44, true),
    ...arbresBordure.map(([x, y, taille]) => lisiere('arbre', x, y, taille)),
    lisiere('barriere', 30.65, 11.95, 53),
    lisiere('barriere', 30.6, 14.25, 53),
    lisiere('souche', 2.4, 19.3, 40)
];

/** Atlas, pose et animation en toutes lettres : la barrière de qualité (P16) reconnaît un cadre employé à sa citation. */
interface HabitantVillage { id: string; atlas: string; pose: string; animation: string; at: TilePoint; lieu?: string }

/** Les visiteurs utilisent une case libre. Les habitants associés à un lieu permettent aussi de le toucher. */
export const habitantsVillage: readonly HabitantVillage[] = [
    { id: 'corbeau-saltimbanque', atlas: 'v2-pnj-corbeau-saltimbanque', pose: 'corbeau-saltimbanque-bas-repos-a', animation: 'corbeau-saltimbanque/idle', at: { x: 19, y: 9 }, lieu: 'village.place' },
    { id: 'paysan-renard', atlas: 'v2-pnj-paysan-renard', pose: 'paysan-renard-bas-repos-a', animation: 'paysan-renard/idle', at: { x: 9, y: 9 }, lieu: 'village.home' },
    { id: 'cochon-moine-soigneur', atlas: 'v2-pnj-cochon-moine-soigneur', pose: 'cochon-moine-soigneur-bas-repos-a', animation: 'cochon-moine-soigneur/idle', at: { x: 9, y: 10 }, lieu: 'village.clinic' },
    { id: 'medecin-zebre', atlas: 'v2-pnj-medecin-zebre', pose: 'medecin-zebre-bas-repos-a', animation: 'medecin-zebre/idle', at: { x: 9, y: 11 } },
    { id: 'girafe-barde', atlas: 'v2-pnj-girafe-barde', pose: 'girafe-barde-bas-repos-a', animation: 'girafe-barde/idle', at: { x: 21, y: 16 }, lieu: 'village.inn' },
    { id: 'zebre-cuisinier', atlas: 'v2-pnj-zebre-cuisinier', pose: 'zebre-cuisinier-bas-repos-a', animation: 'zebre-cuisinier/idle', at: { x: 21, y: 17 } },
    { id: 'garde-zebre', atlas: 'v2-pnj-garde-zebre', pose: 'garde-zebre-bas-repos-a', animation: 'garde-zebre/idle', at: { x: 30, y: 12 }, lieu: 'village.forest_gate' },
    { id: 'paysanne-renard', atlas: 'v2-pnj-paysanne-renard', pose: 'paysanne-renard-bas-repos-a', animation: 'paysanne-renard/idle', at: { x: 6, y: 18 } },
    { id: 'paysan-zebre', atlas: 'v2-pnj-paysan-zebre', pose: 'paysan-zebre-bas-repos-a', animation: 'paysan-zebre/idle', at: { x: 14, y: 22 } },
    { id: 'enfant-renard', atlas: 'v2-pnj-enfant-renard', pose: 'enfant-renard-bas-repos-a', animation: 'enfant-renard/idle', at: { x: 11, y: 15 } },
    { id: 'garde-renard', atlas: 'v2-pnj-garde-renard', pose: 'garde-renard-bas-repos-a', animation: 'garde-renard/idle', at: { x: 22, y: 9 }, lieu: 'village.forge' },
    { id: 'villageoise-lemurienne', atlas: 'v2-pnj-villageoise-lemurienne', pose: 'villageoise-lemurienne-bas-repos-a', animation: 'villageoise-lemurienne/idle', at: { x: 18, y: 15 } }
];

export function cadreHabitant({ atlas, pose, animation }: HabitantVillage) {
    return { atlas, pose, animation: `${atlas}/${animation}` };
}

export function projectionVillage(map: { width: number; height: number }) {
    return gridProjection(map, { left: 0, top: 0, width: map.width * TAILLE_CASE_VILLAGE, height: map.height * TAILLE_CASE_VILLAGE });
}

export function boiteDecorVillage(decor: DecorVillage, cadre: { w: number; h: number }) {
    const scale = decor.taille / Math.max(cadre.w, cadre.h);
    const width = cadre.w * scale, height = cadre.h * scale;
    const baseX = decor.ancre.x * TAILLE_CASE_VILLAGE, baseY = decor.ancre.y * TAILLE_CASE_VILLAGE;
    return { baseX, baseY, scale, x: baseX - width / 2, y: baseY - height, width, height };
}

/**
 * Règle C0 étendue (arbitrage du 24/11) : tout mobilier qui dépasse du sol est un obstacle (banc, caisses, lanternes,
 * panneaux, tonneaux, pots, souche, barrières). Son pied est la rangée de cases où il repose (celle de son ancre), sur
 * toute sa largeur dessinée : une case en est si le décor en couvre au moins le quart.
 */
export function piedDecor(decor: DecorVillage, cadre: { w: number; h: number }): TilePoint[] {
    if (!estMobilier(decor) || decor.plat) return [];
    const boite = boiteDecorVillage(decor, cadre);
    const y = Math.floor(decor.ancre.y - .05);
    const gauche = Math.floor(boite.x / TAILLE_CASE_VILLAGE + .25), droite = Math.floor((boite.x + boite.width) / TAILLE_CASE_VILLAGE - .25);
    return Array.from({ length: Math.max(0, droite - gauche + 1) }, (_, i) => ({ x: gauche + i, y }));
}

/** Mobilier et éléments de lisière posés sur la grille : ceux que la règle du pied concerne. */
const estMobilier = (d: DecorVillage) => d.atlas === 'v2-place' || d.atlas === 'e03-objets' || (d.atlas === 'v2-arbre-village' && d.id !== 'arbre');
export const mobilierVillage = (): readonly DecorVillage[] => decorsVillage.filter(estMobilier);
