import tableVillage from '../../../assets/cartes/tuiles-village.json' with { type: 'json' };
import { samePoint, type TileMap, type TilePoint } from '@pestouille/engine';
import { tiledMap } from './generated/validators.mjs';
import { parseSourceMap } from './map-validation.ts';

type ObjectKind = 'lieu' | 'rencontre' | 'sortie' | 'source' | 'spawn' | 'pnj';
export interface TiledObject extends TilePoint {
    id: number;
    name: string;
    type: ObjectKind;
    properties?: { name: string; value: string }[];
}
interface RectangleTiled extends TilePoint { id: number; name: string; width: number; height: number }
interface DecorTiled extends RectangleTiled { gid: number; properties?: { name: string; value: string }[] }
interface CollectionTiled {
    firstgid: number;
    tilecount: number;
    tiles: { id: number; image: string; imagewidth: number; imageheight: number }[];
}
interface TileLayer { name: string; width: number; height: number; data: number[] }
export interface TiledMap {
    width: number;
    height: number;
    tilewidth: number;
    tileheight: number;
    tilesets: [{ name: string; image: string; tilecount: number; columns: number; imagewidth: number; imageheight: number }, CollectionTiled?];
    layers: [TileLayer, TileLayer, { objects: TiledObject[] },
        { objects: RectangleTiled[] }?, { objects: DecorTiled[] }?];
}

export function readTiledMap(raw: unknown): TiledMap {
    if (!tiledMap(raw)) {
        const errors = tiledMap.errors?.map(e => `${e.instancePath} ${e.message ?? ''}`) ?? [];
        throw new Error(`Carte Tiled invalide : ${errors.join(', ')}`);
    }
    const map = raw as TiledMap;
    const [floor, collision, markers] = map.layers;
    const [tiles] = map.tilesets;
    if (tiles.columns !== tiles.tilecount || tiles.imagewidth !== tiles.columns * map.tilewidth
        || floor.name !== 'sol' || collision.name !== 'collisions'
        || [floor, collision].some(layer => layer.width !== map.width || layer.height !== map.height
            || layer.data.length !== map.width * map.height)
        || floor.data.some(gid => gid < 1 || gid > tiles.tilecount) || collision.data.some(gid => gid > 1)) {
        throw new Error('Calques ou tuiles Tiled invalides');
    }
    const ids = new Set<number>();
    for (const object of markers.objects) {
        const { x, y } = tiledPoint(map, object);
        const properties = object.properties ?? [];
        if (!Number.isInteger(x) || !Number.isInteger(y) || x >= map.width || y >= map.height
            || collision.data[y * map.width + x] !== 0 || ids.has(object.id)
            || new Set(properties.map(p => p.name)).size !== properties.length) {
            throw new Error(`Repère Tiled invalide : ${object.name}`);
        }
        ids.add(object.id);
    }
    const [, , , pieds, decors] = map.layers;
    const collection = map.tilesets[1];
    if (tiles.name === 'village-sol') {
        if (!pieds || !decors || !collection || tiles.image !== '../../assets/cartes/tuiles-village.png'
            || tiles.tilecount !== Object.keys(tableVillage.gids).length
            || collection.firstgid !== tiles.tilecount + 1 || collection.tilecount !== collection.tiles.length
            || collection.tiles.some((tile, i) => tile.id !== i)) throw new Error('Calques du village incomplets');
        const impraticables = new Set(tableVillage.impraticables);
        for (const pied of pieds.objects) {
            const { x, y, width, height } = pied;
            if (ids.has(pied.id) || [x, y, width, height].some(n => n % map.tilewidth !== 0)
                || x + width > map.width * map.tilewidth || y + height > map.height * map.tileheight) {
                throw new Error(`Emprise Tiled invalide : ${pied.name}`);
            }
            ids.add(pied.id);
        }
        for (const decor of decors.objects) {
            const tile = collection.tiles[decor.gid - collection.firstgid];
            if (ids.has(decor.id) || !tile || !tile.image.endsWith(`/${decor.name}.png`)
                || tile.imagewidth !== decor.width || tile.imageheight !== decor.height) {
                throw new Error(`Décor Tiled invalide : ${decor.name}`);
            }
            ids.add(decor.id);
        }
        for (const [i, gid] of floor.data.entries()) {
            if ((impraticables.has(gid) || piedTiled(map, i % map.width, Math.floor(i / map.width))) !== Boolean(collision.data[i])) {
                throw new Error(`Emprise et collision Tiled divergentes : ${i}`);
            }
        }
    } else if (collection || pieds || decors || tiles.image !== '../../assets/cartes/tuiles.png') {
        throw new Error('Jeu de tuiles incompatible');
    }
    return map;
}

export function piedTiled(map: TiledMap, x: number, y: number): boolean {
    const px = x * map.tilewidth, py = y * map.tileheight;
    return map.layers[3]?.objects.some(o => px >= o.x && px < o.x + o.width && py >= o.y && py < o.y + o.height) ?? false;
}

export const tiledPoint = (map: TiledMap, { x, y }: TilePoint): TilePoint =>
    ({ x: x / map.tilewidth, y: y / map.tileheight });

export function tiledTerrain(map: TiledMap): string[] {
    const collision = map.layers[1].data;
    return Array.from({ length: map.height }, (_, y) =>
        collision.slice(y * map.width, (y + 1) * map.width).map(gid => gid ? '#' : '.').join(''));
}

export function withTiledGeometry(source: TileMap, map: TiledMap): TileMap {
    const spawns = map.layers[2].objects.filter(object => object.type === 'spawn' && object.name === 'main');
    const spawn = spawns[0];
    if (spawns.length !== 1 || !spawn || map.width !== source.width || map.height !== source.height
        || map.tilewidth !== source.tileSize || map.tileheight !== source.tileSize) {
        throw new Error(`Géométrie Tiled incompatible : ${source.id}`);
    }
    const terrain = tiledTerrain(map);
    if (terrain.some((row, y) => row !== source.terrain[y])) throw new Error(`Collisions Tiled divergentes : ${source.id}`);
    const arrival = tiledPoint(map, spawn);
    const compiled = parseSourceMap({ ...source, terrain, spawn: arrival });
    return samePoint(arrival, source.spawn) ? compiled : { ...compiled, spawn: { ...source.spawn }, arrival };
}
