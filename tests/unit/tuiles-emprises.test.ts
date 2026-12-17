import table from '../../assets/cartes/tuiles-village.json';
import { expect, test } from 'vitest';
import village from '../../content/tiled/village.json';
import { data } from './slice-bot';

test('les pieds et l’eau déterminent exactement les collisions du village', () => {
    const calque = village.layers.find(l => l.name === 'objets');
    expect(calque?.objects?.length).toBeGreaterThan(20);
    const pieds = new Set<number>();
    for (const o of calque?.objects ?? []) {
        for (let dy = 0; dy < o.height / 16; dy++) for (let dx = 0; dx < o.width / 16; dx++) {
            pieds.add((o.y / 16 + dy) * village.width + o.x / 16 + dx);
        }
    }
    const terrain = data.maps!.village_lucioles_overworld!.terrain;
    village.layers[0]!.data!.forEach((gid, i) => {
        expect(Object.values(table.gids)).toContain(gid);
        const bloque = pieds.has(i) || table.impraticables.includes(gid);
        expect(village.layers[1]!.data![i]).toBe(Number(bloque));
        expect(terrain[Math.floor(i / village.width)]![i % village.width]).toBe(bloque ? '#' : '.');
    });
});

test('le mobilier dressé bloque sous son sprite et les dalles restent libres', () => {
    const objets = village.layers[3]!.objects!;
    const decors = village.layers[4]!.objects!;
    const mobilier = ['fontaine', 'etal', 'banc', 'lanterne', 'caisses', 'pot-fleurs-rose', 'pot-fleurs-blanc',
        'panneau-indicateur', 'panneau-affichage', 'tonneau'];
    for (const nom of mobilier) {
        const sprites = decors.filter(o => o.name === nom);
        expect(sprites.length, nom).toBeGreaterThan(0);
        for (const sprite of sprites) {
            const centre = sprite.x + sprite.width / 2;
            expect(objets.some(o => o.name === nom && o.x <= centre && centre < o.x + o.width
                && o.y + o.height === sprite.y && o.height === 16 && o.width === (nom === 'fontaine' ? 32 : 16)),
            nom).toBe(true);
        }
    }
    for (const dalle of decors.filter(o => o.name.startsWith('dalle-'))) {
        const i = Math.floor((dalle.y - 1) / 16) * village.width + Math.floor(dalle.x / 16);
        expect(village.layers[1]!.data![i], dalle.name).toBe(0);
    }
});

test('le village pose les raccords de pavé, de terre et de berge sans tuile de brique', () => {
    const sol = village.layers[0]!.data!;
    expect(sol).not.toContain(table.gids.roche);
    for (const terrain of ['pave', 'terre', 'eau']) {
        const raccords = Object.entries(table.gids).filter(([nom]) => nom.startsWith(terrain + '-bord-'));
        expect(raccords.length).toBeGreaterThanOrEqual(12);
        expect(raccords.some(([, gid]) => sol.includes(gid)), terrain).toBe(true);
    }
});

test('chaque porte du village ouvre directement sur un chemin praticable relié à la place', () => {
    const [sol, collisions, reperes, objets] = village.layers;
    const { width, height, tilewidth } = village;
    const index = (x: number, y: number) => y * width + x;
    const chemins = new Map(Object.entries(table.gids)
        .filter(([nom]) => /^(pave|terre)(-|$)/.test(nom))
        .map(([nom, gid]) => [gid, nom]));
    const pavage = (i: number) => chemins.get(sol!.data![i]!);
    const praticable = (i: number) => collisions!.data![i] === 0 && pavage(i) !== undefined;

    const place = reperes!.objects!.find(o => o.name === 'village.place')!;
    const depart = index(place.x / tilewidth, place.y / tilewidth);
    expect(praticable(depart), 'place du village').toBe(true);
    const visites = new Set([depart]);
    const file = [depart];
    for (const i of file) {
        const x = i % width;
        const y = Math.floor(i / width);
        for (const [nx, ny] of [[x - 1, y], [x + 1, y], [x, y - 1], [x, y + 1]] as const) {
            const voisin = index(nx, ny);
            if (nx >= 0 && nx < width && ny >= 0 && ny < height && praticable(voisin) && !visites.has(voisin)) {
                visites.add(voisin);
                file.push(voisin);
            }
        }
    }

    const colonneSeuil = new Map([
        ['maison-paysan', 2], ['temple-soigneur', 2], ['forgeron', 3],
        ['auberge', 2], ['armurier', 2], ['herboriste', 2],
    ]);
    const maisons = objets!.objects!.filter(o => o.width === 4 * tilewidth && o.height === 2 * tilewidth);
    expect(maisons.map(o => o.name).sort()).toEqual([...colonneSeuil.keys()].sort());
    for (const maison of maisons) {
        const i = index(maison.x / tilewidth + colonneSeuil.get(maison.name)!, (maison.y + maison.height) / tilewidth);
        // Le raccord nord créerait une bande d’herbe entre le seuil et l’allée.
        const seuil = pavage(i);
        const masque = Number(seuil?.match(/-bord-(\d+)/)?.[1] ?? 0);
        expect.soft(visites.has(i) && seuil?.startsWith('pave') === true && (masque & 1) === 0, maison.name).toBe(true);
    }
});
