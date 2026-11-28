import { gridProjection } from './layout';

export const ZOOM_VILLAGE_CSS = 2;
export const PERSONNAGES_VILLAGE = 'personnages-village';

export function projectionVillage(map: { width: number; height: number; tileWidth?: number }) {
    const cote = map.tileWidth ?? 16;
    return gridProjection(map, { left: 0, top: 0, width: map.width * cote, height: map.height * cote });
}
