import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import decode, { init } from '@jsquash/webp/decode.js';
import { newGame, step } from '@pestouille/engine';
import { solveMap } from '@pestouille/world';
import { expect, it } from 'vitest';
import { cibleCase, recalerSauvegardeVillage } from '../../apps/web/pilotage';
import carte from '../../content/tiled/village.json';
import { boiteDecorVillage, decorsVillage, habitantsVillage, mobilierVillage, piedDecor, TAILLE_CASE_VILLAGE } from '../../packages/renderer-phaser/src/village';
import { data } from './slice-bot';

const { width, height } = carte;
const collisions = carte.layers.find(layer => layer.name === 'collisions')!.data!;
const reperes = carte.layers.find(layer => layer.name === 'reperes')!.objects!;
const points = [[.5, .5], [.25, .25], [.75, .25], [.25, .75], [.75, .75]] as const;
const cle = (x: number, y: number) => y * width + x;

it('le calque du village recouvre l’alpha des cadres livrés, avec les seules portes déclarées', async () => {
    const wasm = createRequire(import.meta.url).resolve('@jsquash/webp/codec/dec/webp_dec.wasm');
    await init(await WebAssembly.compile(readFileSync(wasm)));
    const atlases = new Map(await Promise.all([...new Set(decorsVillage.map(d => d.atlas))].map(async atlas => {
        const fichier = readFileSync(`public/assets/${atlas}.webp`);
        const image = await decode(Uint8Array.from(fichier).buffer);
        const { frames } = JSON.parse(readFileSync(`public/assets/${atlas}.json`, 'utf8')) as {
            frames: Record<string, { frame: { x: number; y: number; w: number; h: number } }>;
        };
        return [atlas, { image, frames }] as const;
    })));
    // Une translation fractionnaire de caméra doit conserver les mêmes échantillons d’alpha.
    for (const origine of [{ x: 0, y: 0 }, { x: -211.6, y: 115.15 }]) {
        const couvertes = new Set<number>(), portes = new Set<number>();
        for (const decor of decorsVillage) {
            const { image, frames } = atlases.get(decor.atlas)!;
            const cadre = frames[`sprite-${decor.id}`]!.frame;
            const boite = boiteDecorVillage(decor, cadre);
            const gauche = boite.x + origine.x, haut = boite.y + origine.y;
            const largeur = boite.x + boite.width + origine.x - gauche;
            const hauteur = boite.y + boite.height + origine.y - haut;
            const couvre = (x: number, y: number): boolean => !decor.plat && points.some(([dx, dy]) => {
                const u = (origine.x + (x + dx) * TAILLE_CASE_VILLAGE - gauche) / largeur;
                const v = (origine.y + (y + dy) * TAILLE_CASE_VILLAGE - haut) / hauteur;
                if (u < 0 || v < 0 || u >= 1 || v >= 1) return false;
                const px = cadre.x + Math.floor(u * cadre.w), py = cadre.y + Math.floor(v * cadre.h);
                return image.data[(py * image.width + px) * 4 + 3]! >= 128;
            });
            for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
                if (couvre(x, y)) couvertes.add(cle(x, y));
            }
            // C0 étendue : le pied d'un mobilier qui dépasse du sol est un mur, même là où son alpha est mince.
            for (const { x, y } of piedDecor(decor, cadre)) couvertes.add(cle(x, y));
            if (decor.porte) {
                const { id, at: { x, y } } = decor.porte;
                const repere = reperes.find(r => r.name === id && (r.type === 'lieu' || r.type === 'sortie'));
                expect(repere, id).toMatchObject({ x: x * carte.tilewidth, y: y * carte.tileheight });
                expect(couvre(x, y), id).toBe(true);
                portes.add(cle(x, y));
            }
        }
        expect(portes.size).toBe(5);
        expect(couvertes.size).toBeGreaterThan(20);
        const attendu = collisions.map((_, i) => {
            const x = i % width, y = Math.floor(i / width);
            const bord = x === 0 || y === 0 || x === width - 1 || y === height - 1;
            return Number(bord || couvertes.has(i) && !portes.has(i));
        });
        // Une poche libre coupée du départ (entre des arbres de la lisière) est murée : personne ne peut y entrer.
        const relies = new Set([cle(16, 12)]), file = [cle(16, 12)];
        while (file.length) {
            const i = file.shift()!, x = i % width, y = Math.floor(i / width);
            for (const [nx, ny] of [[x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1]] as const) {
                const n = cle(nx, ny);
                if (nx >= 0 && ny >= 0 && nx < width && ny < height && attendu[n] === 0 && !relies.has(n)) { relies.add(n); file.push(n); }
            }
        }
        expect(collisions).toEqual(attendu.map((v, i) => v === 0 && !relies.has(i) ? 1 : v));
    }
});

it('C0 étendue : tout mobilier qui dépasse du sol (banc, caisses, lanterne, panneaux, pots, souche, barrières) est un obstacle', () => {
    const frames = (atlas: string) => (JSON.parse(readFileSync(`public/assets/${atlas}.json`, 'utf8')) as {
        frames: Record<string, { frame: { w: number; h: number } }> }).frames;
    const mobilier = mobilierVillage();
    expect(mobilier.map(d => d.id)).toEqual(expect.arrayContaining(['banc', 'caisses', 'lanterne', 'panneau-indicateur', 'pot-fleurs-rose', 'souche', 'barriere',
        // Arbitrage du 24/11 : les objets e03 reviennent comme repères des bâtiments, et les éléments v2 jamais placés entrent.
        'tonneau', 'chaudron', 'pot', 'banniere-rouge', 'panneau-affichage', 'pot-fleurs-blanc']));
    const libres: string[] = [];
    for (const decor of mobilier.filter(d => !d.plat)) {
        const pied = piedDecor(decor, frames(decor.atlas)[`sprite-${decor.id}`]!.frame);
        expect(pied.length, `${decor.id} a un pied sur la grille`).toBeGreaterThan(0);
        for (const { x, y } of pied) if (collisions[cle(x, y)] !== 1) libres.push(`${decor.id} (${x},${y})`);
    }
    expect(libres, 'cases de pied de mobilier encore franchissables').toEqual([]);
});

it('toutes les cases libres du village restent reliées au départ', () => {
    const libre = (i: number) => collisions[i] === 0;
    const depart = cle(16, 12), vues = new Set([depart]), file = [depart];
    while (file.length) {
        const i = file.shift()!, x = i % width, y = Math.floor(i / width);
        for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) {
            const nx = x + dx, ny = y + dy, n = cle(nx, ny);
            if (nx >= 0 && ny >= 0 && nx < width && ny < height && libre(n) && !vues.has(n)) { vues.add(n); file.push(n); }
        }
    }
    const isolees = collisions.flatMap((v, i) => v === 0 && !vues.has(i) ? [`${i % width},${Math.floor(i / width)}`] : []);
    expect(isolees, 'cases libres coupées du départ').toEqual([]);
    expect(vues.size).toBeGreaterThan(280);
});

it('le départ, les pas au doigt, l’allée de la forêt et les habitants restent sur des cases libres', () => {
    const map = data.maps!.village_lucioles_overworld!;
    const depart = { x: 16, y: 12 };
    expect(map.arrival ?? map.spawn).toEqual(depart);
    // On part dans les quatre directions dès le départ (E290 ; arbitrage du 24/11 : le village se corrige, pas le test).
    expect([[0, -1], [0, 1], [-1, 0], [1, 0]].map(([dx, dy]) => map.terrain[depart.y + dy!]?.[depart.x + dx!])).toEqual(['.', '.', '.', '.']);
    expect(solveMap(map, depart, { x: 19, y: 13 })).toMatchObject({
        status: 'solved', moves: [expect.anything(), expect.anything(), expect.anything(), { x: 19, y: 13 }]
    });
    expect(map.terrain[12]?.slice(16, 31)).toBe('.'.repeat(15));
    for (const { id, at } of habitantsVillage) expect(collisions[cle(at.x, at.y)], id).toBe(0);
});

it('un mur refuse le toucher et le pas, et une ancienne sauvegarde sur ce mur reprend au repère', () => {
    const mapId = 'village_lucioles_overworld';
    const state = { ...newGame(data, 'village'), grid: { mapId, at: { x: 16, y: 11 } } };
    const mur = { x: 16, y: 10 };
    expect(cibleCase(state, data, mur)).toBeUndefined();
    expect(step(state, data, { type: 'walk', to: mur }).state).toBe(state);
    expect(recalerSauvegardeVillage(state, data)).toBe(state);
    const ancienne = { ...state, grid: { mapId, at: mur } };
    expect(recalerSauvegardeVillage(ancienne, data).grid).toEqual({ mapId, at: { x: 15, y: 12 } });
    expect(ancienne.grid.at).toEqual(mur);
});

it('les dalles posées à plat sont franchissables, les repères des bâtiments sont à leur porte', () => {
    const frames = (atlas: string) => (JSON.parse(readFileSync(`public/assets/${atlas}.json`, 'utf8')) as {
        frames: Record<string, { frame: { w: number; h: number } }> }).frames;
    const plats = decorsVillage.filter(d => d.plat);
    expect(plats.map(d => d.id).sort()).toEqual(['dalle-carree', 'dalle-grise']);
    for (const dalle of plats) {
        const b = boiteDecorVillage(dalle, frames(dalle.atlas)[`sprite-${dalle.id}`]!.frame);
        const x = Math.floor(b.baseX / TAILLE_CASE_VILLAGE), y = Math.floor((b.baseY - b.height / 2) / TAILLE_CASE_VILLAGE);
        expect(collisions[cle(x, y)], `${dalle.id} (${x},${y}) franchissable`).toBe(0);
    }
    // Un objet par bâtiment, comme repère d'identité : à deux cases et demie au plus du pied de la façade qu'il signale.
    const pres = (objet: string, batiment: string) => {
        const o = decorsVillage.find(d => d.id === objet)!, f = decorsVillage.find(d => d.id === batiment)!;
        const b = boiteDecorVillage(f, frames(f.atlas)[`sprite-${f.id}`]!.frame);
        const dx = Math.max(0, b.x / TAILLE_CASE_VILLAGE - o.ancre.x, o.ancre.x - (b.x + b.width) / TAILLE_CASE_VILLAGE);
        return Math.hypot(dx, o.ancre.y - f.ancre.y);
    };
    expect(pres('tonneau', 'auberge')).toBeLessThanOrEqual(2.5);
    expect(pres('chaudron', 'herboriste')).toBeLessThanOrEqual(2.5);
    expect(pres('pot', 'maison-paysan')).toBeLessThanOrEqual(2.5);
});

it('une allée pavée continue relie la porte de chaque bâtiment à la place', () => {
    // Arbitrage du 24/11 : aucun bâtiment ne flotte sur l'herbe. BFS sur les cases « allée » (sol = 2, case libre) depuis
    // la case devant la porte dessinée (`entree`), sinon depuis la porte déclarée ; la place est la case de départ (16,12).
    const sol = carte.layers.find(layer => layer.name === 'sol')!.data!;
    const allee = (x: number, y: number) => sol[cle(x, y)] === 2 && collisions[cle(x, y)] === 0;
    const place = cle(16, 12);
    expect(allee(16, 12)).toBe(true);
    const relies = new Set([place]), file = [place];
    while (file.length) {
        const i = file.shift()!, x = i % width, y = Math.floor(i / width);
        for (const [nx, ny] of [[x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1]] as const) {
            if (nx >= 0 && ny >= 0 && nx < width && ny < height && allee(nx, ny) && !relies.has(cle(nx, ny))) {
                relies.add(cle(nx, ny)); file.push(cle(nx, ny));
            }
        }
    }
    const batiments = decorsVillage.filter(d => d.atlas.startsWith('v2-') && (d.porte || d.entree));
    expect(batiments.map(d => d.id).sort()).toEqual(['armurier', 'auberge', 'forgeron', 'herboriste', 'maison-paysan', 'puits', 'temple-soigneur']);
    const flottants = batiments.filter(d => {
        const { x, y } = d.entree ?? d.porte!.at;
        return ![[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => relies.has(cle(x + dx!, y + dy!)));
    }).map(d => d.id);
    expect(flottants, 'bâtiments sans allée jusqu’à la place').toEqual([]);
});

