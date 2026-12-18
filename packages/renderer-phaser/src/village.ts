import sources from './sources-village.json';
import { gridProjection } from './layout';

export const ZOOM_VILLAGE_CSS = 2;
export const PERSONNAGES_VILLAGE = 'personnages-village';

export function projectionVillage(map: { width: number; height: number; tileWidth?: number }) {
    const cote = map.tileWidth ?? 16;
    return gridProjection(map, { left: 0, top: 0, width: map.width * cote, height: map.height * cote });
}

export function bornesCameraVillage(
    carte: ReturnType<typeof projectionVillage>['bounds'], largeurVue: number, nord: number, sud: number
) {
    // Quand toute la carte tient, la largeur exacte du champ bloque le suivi horizontal au centre.
    const width = Math.max(carte.width, largeurVue);
    return { left: carte.left - (width - carte.width) / 2, top: carte.top - nord, width, height: carte.height + nord + sud };
}

/** Déplace le centre de la caméra juste assez pour garder le sprite entier dans la zone dégagée. */
export function centreLocuteurVillage(
    champ: { x: number; y: number; width: number; height: number },
    sprite: { left: number; right: number; top: number; bottom: number },
    haut: number, bas: number
): { x: number; y: number } | undefined {
    const marge = 2;
    if (sprite.right - sprite.left + 2 * marge > champ.width
        || sprite.bottom - sprite.top + 2 * marge > champ.height - haut - bas) return undefined;
    const dx = Math.max(sprite.right + marge - (champ.x + champ.width), Math.min(0, sprite.left - marge - champ.x));
    const dy = Math.max(sprite.bottom + marge - (champ.y + champ.height - bas), Math.min(0, sprite.top - marge - (champ.y + haut)));
    return { x: champ.x + champ.width / 2 + dx, y: champ.y + champ.height / 2 + dy };
}

export function margeNordVillage(garde: number, zoom: number, fond: number) {
    return Math.ceil(Math.max(garde / zoom - fond, 0));
}

/** Le villageois fait un pas sur place, sans quitter le repère ou encombrer le chemin. */
export function poseHabitant(dx: number, dy: number, dialogue: boolean, reduit: boolean) {
    const proche = Math.max(Math.abs(dx), Math.abs(dy)) <= 16;
    const sens = !proche && !dialogue ? 'bas' : Math.abs(dx) > Math.abs(dy)
        ? dx < 0 ? 'gauche' : 'droite' : dy < 0 ? 'haut' : 'bas';
    return {
        repos: sens === 'bas' ? 'idle' : `idle-${sens}`,
        pas: proche && !dialogue && !reduit && (dx !== 0 || dy !== 0) ? `walk-${sens}` : undefined
    };
}

export const cadrePersonnageVillage = (id: string | number, atlas?: string): string =>
    atlas ? `sprite-${atlas}-${String(id).replace(/^sprite-/u, '')}` : `sprite-${id}`;

// Les douze planches partagent le même cycle. Les tests comparent chaque pose et durée aux manifestes.
function cycleHabitant(atlas: string, repos: string[]) {
    const nom = atlas.slice('v2-pnj-'.length);
    const tags: Record<string, { frames: string[]; durations: number[] }> = {};
    for (const sens of ['droite', 'gauche', 'bas', 'haut']) {
        for (const [action, tag, lettres, duree] of [['repos', 'idle', 'abcd', 250], ['marche', 'walk', 'abcdef', 100]] as const) {
            const suffixe = tag === 'idle' && sens === 'bas' ? '' : `-${sens}`;
            const frames = suffixe === '' ? repos : lettres.split('').map(l => `sprite-${nom}-${sens}-${action}-${l}`);
            tags[`${nom}/${tag}${suffixe}`] = { frames, durations: frames.map(() => duree) };
        }
    }
    return tags;
}

const cycles = new Map(Object.entries(sources.pnj).map(([key, repos]) => [key, cycleHabitant(key, repos)]));
export const animationsHabitant = (key: string) => cycles.get(key);
