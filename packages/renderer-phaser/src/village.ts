import type { TilePoint } from '@pestouille/engine';
import { gridProjection } from './layout';

export const TAILLE_CASE_VILLAGE = 24;
export const TAILLE_HEROS_VILLAGE = 54;
export const TUILE_HERBE = 4;

interface DecorVillage {
    id: string;
    atlas: string;
    ancre: TilePoint;
    taille: number;
    porte?: { id: string; at: TilePoint };
}

function facade(id: string, x: number, y: number, porte?: DecorVillage['porte'], taille = 160): DecorVillage {
    return { id, atlas: `v2-${id}`, ancre: { x, y }, taille, ...(porte ? { porte } : {}) };
}

function mobilier(id: string, x: number, y: number, taille: number): DecorVillage {
    return { id, atlas: 'v2-place', ancre: { x, y }, taille };
}

export const decorsVillage: readonly DecorVillage[] = [
    facade('maison-paysan', 8.5, 8.95, { id: 'village.home', at: { x: 10, y: 8 } }),
    facade('temple-soigneur', 13.7, 10.95, { id: 'village.clinic', at: { x: 13, y: 10 } }, 144),
    // Décaler la façade d’un quart de pixel pour éviter d’échantillonner un bord de pixel après projection.
    facade('forgeron', 22.49, 8.95, { id: 'village.forge', at: { x: 22, y: 8 } }),
    facade('auberge', 24.5, 18.35, { id: 'village.inn', at: { x: 22, y: 16 } }, 136),
    facade('armurier', 10.8, 22.6, undefined),
    facade('herboriste', 5.8, 16.5, undefined),
    facade('puits', 16.5, 2.95, { id: 'enter_dungeon', at: { x: 16, y: 2 } }, 114),
    mobilier('fontaine', 16.7, 10.9, 68),
    mobilier('banc', 13.4, 14.8, 53),
    mobilier('lanterne', 15.4, 15.8, 47),
    mobilier('banniere-bleue', 10.8, 13.5, 54),
    mobilier('etal', 14.5, 18.5, 69),
    mobilier('caisses', 16.6, 18.5, 42),
    mobilier('pot-fleurs-rose', 17.5, 14.6, 42),
    mobilier('panneau-indicateur', 28.5, 14.9, 44)
];

interface HabitantVillage { id: string; at: TilePoint; lieu?: string }

/** Les visiteurs utilisent une case libre. Les habitants associés à un lieu permettent aussi de le toucher. */
export const habitantsVillage: readonly HabitantVillage[] = [
    { id: 'corbeau-saltimbanque', at: { x: 19, y: 9 }, lieu: 'village.place' },
    { id: 'paysan-renard', at: { x: 9, y: 9 }, lieu: 'village.home' },
    { id: 'cochon-moine-soigneur', at: { x: 9, y: 10 }, lieu: 'village.clinic' },
    { id: 'medecin-zebre', at: { x: 9, y: 11 } },
    { id: 'girafe-barde', at: { x: 21, y: 16 }, lieu: 'village.inn' },
    { id: 'zebre-cuisinier', at: { x: 21, y: 17 } },
    { id: 'garde-zebre', at: { x: 30, y: 12 }, lieu: 'village.forest_gate' },
    { id: 'paysanne-renard', at: { x: 6, y: 17 } },
    { id: 'paysan-zebre', at: { x: 14, y: 22 } },
    { id: 'enfant-renard', at: { x: 11, y: 15 } },
    { id: 'garde-renard', at: { x: 22, y: 9 }, lieu: 'village.forge' },
    { id: 'villageoise-lemurienne', at: { x: 18, y: 15 } }
];

export function projectionVillage(map: { width: number; height: number }) {
    return gridProjection(map, { left: 0, top: 0, width: map.width * TAILLE_CASE_VILLAGE, height: map.height * TAILLE_CASE_VILLAGE });
}

export function boiteDecorVillage(decor: DecorVillage, cadre: { w: number; h: number }) {
    const scale = decor.taille / Math.max(cadre.w, cadre.h);
    const width = cadre.w * scale, height = cadre.h * scale;
    const baseX = decor.ancre.x * TAILLE_CASE_VILLAGE, baseY = decor.ancre.y * TAILLE_CASE_VILLAGE;
    return { baseX, baseY, scale, x: baseX - width / 2, y: baseY - height, width, height };
}
