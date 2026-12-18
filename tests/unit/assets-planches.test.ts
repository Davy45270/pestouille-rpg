import { createHash } from 'node:crypto';
// Les cadres livrés viennent-ils de la zone de planche que nomme chaque exigence, avec les éventuelles retouches déclarées ? Les éléments de marque
// sont-ils redessinés dans la palette de la planche, et non recopiés ?
// Les planches restent hors du dépôt : tests/assets/generer-empreintes.py les a relues une fois et a relevé, pour chaque
// cadre, la couleur de la PLANCHE (recadrage et mise à l'échelle de la chaîne, sans détourage) en 24 points où le cadre
// livré est opaque, et la palette de chaque zone de marque. Ce test compare le WebP livré ou le PNG de référence selon le statut de la découpe.
// Le seuil 0,02 est celui de verifier-decoupe.py ; le détourage ne change que l'alpha, donc ces points gardent leur couleur.
import { readdirSync, readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { decodePng, type Rgba } from './png';
import decode, { init } from '@jsquash/webp/decode.js';
import { beforeAll, describe, expect, it } from 'vitest';
import { foeArt, heroes, texture, usedTextures } from '@pestouille/renderer-phaser/sprites';

interface Rect { x: number; y: number; w: number; h: number }
interface Cadre { atlas: string; id: string; planche: string; boite: number[]; alpha_min: number; points: number[][] }
interface Marque { id: string; planche: string; boite: string; element: string; palette: number[][]; luminance: number[] }
interface Empreintes { personnages: string; points: number; planches: Record<string, string>; cadres: Cadre[]; marques: Marque[] }
interface Exigence { exigence: string; id: string; atlas?: string; planche: string; zone: string; motif?: string }
type Taille = number | string | [number, number];
interface Element { id: string; boite: number[]; effacements?: unknown[]; derive?: string; taille?: Taille; livre?: false }
interface Table { planche: string; taille: Taille; elements: Element[] }
interface Provenance { id: string; origine: string; planche?: string; planche_sha256?: string; boite?: unknown; licence: string }

const json = (path: string): unknown => JSON.parse(readFileSync(path, 'utf8'));
const empreintes = json('tests/assets/empreintes-planches.json') as Empreintes;
const exigences = json('tests/assets/exigences-planches.json') as { decoupes: Exigence[]; marques: Exigence[]; ecarts: (Exigence & { motif: string })[] };
const provenance = (json('assets/provenance.json') as { assets: Provenance[] }).assets;
const SEUIL = 0.02;
const zone = (b: number[]): string => `${b[0]}x${b[1]}+${b[2]}+${b[3]}`;
const parseZone = (z: string): number[] => z.split(/[x+]/).map(Number);

/** Écart quadratique moyen (0 à 1) entre les couleurs relevées sur la planche et le cadre livré, aux mêmes points. */
export function rmsePoints(image: Rgba, frame: Rect, points: readonly number[][]): number {
    if (points.length === 0) return Number.POSITIVE_INFINITY;
    let sum = 0;
    for (const [x = 0, y = 0, r = 0, g = 0, b = 0] of points) {
        if (x >= frame.w || y >= frame.h) return Number.POSITIVE_INFINITY;
        const i = ((frame.y + y) * image.width + frame.x + x) * 4;
        sum += ((Number(image.data[i]) - r) ** 2 + (Number(image.data[i + 1]) - g) ** 2 + (Number(image.data[i + 2]) - b) ** 2) / 3;
    }
    return Math.sqrt(sum / points.length) / 255;
}

/** Part des pixels opaques (alpha ≥ 242) à moins de `seuil` (distance RGB) d'une couleur de la palette (style-palette.py). */
export function partPalette(image: Rgba, palette: readonly number[][], seuil = 48): number {
    let opaques = 0, dedans = 0;
    for (let i = 0; i < image.data.length; i += 4) {
        if (Number(image.data[i + 3]) < 242) continue;
        opaques++;
        const c = [0, 1, 2].map(k => Number(image.data[i + k]));
        if (palette.some(p => Math.hypot(c[0]! - p[0]!, c[1]! - p[1]!, c[2]! - p[2]!) <= seuil)) dedans++;
    }
    return opaques ? dedans / opaques : 0;
}

/** Grille 8×8 de luminance sur fond gris moyen (moyenne de boîte), comme le générateur. */
export function luminance(image: Rgba, n = 8): number[] {
    const out: number[] = [];
    for (let gy = 0; gy < n; gy++) for (let gx = 0; gx < n; gx++) {
        let s = 0, c = 0;
        for (let y = Math.floor(gy * image.height / n); y < Math.floor((gy + 1) * image.height / n); y++) {
            for (let x = Math.floor(gx * image.width / n); x < Math.floor((gx + 1) * image.width / n); x++) {
                const i = (y * image.width + x) * 4, a = Number(image.data[i + 3]) / 255;
                const [r, g, b] = [0, 1, 2].map(k => Number(image.data[i + k]) * a + 128 * (1 - a));
                s += (0.299 * r! + 0.587 * g! + 0.114 * b!) / 255; c++;
            }
        }
        out.push(c ? s / c : 0);
    }
    return out;
}

const atlases = new Map<string, { image: Rgba; frames: Record<string, { frame: Rect }> }>();
const references = new Map<string, { image: Rgba; frames: Record<string, { frame: Rect }> }>();
const tables = new Map<string, Table>();
const atlasCadre = (c: Cadre, frameId = `sprite-${c.id}`) => {
    const e = tables.get(c.atlas)?.elements.find(e => `sprite-${e.id}` === frameId);
    return (e?.livre === false ? references : atlases).get(c.atlas);
};
const cadre = (atlas: string, id: string): Cadre | undefined => empreintes.cadres.find(c => c.atlas === atlas && c.id === id);
const rmse = (c: Cadre, frameId = `sprite-${c.id}`): number => {
    const a = atlasCadre(c, frameId), f = a?.frames[frameId]?.frame;
    return a && f ? rmsePoints(a.image, f, c.points) : Number.POSITIVE_INFINITY;
};

beforeAll(async () => {
    const wasm = createRequire(import.meta.url).resolve('@jsquash/webp/codec/dec/webp_dec.wasm');
    await init(await WebAssembly.compile(readFileSync(wasm)));
    for (const file of readdirSync('assets/source').filter(file => file.endsWith('.decoupe.json'))) {
        const key = file.replace('.decoupe.json', '');
        const webp = readFileSync(`public/assets/${key}.webp`);
        const image = await decode(webp.buffer.slice(webp.byteOffset, webp.byteOffset + webp.byteLength));
        atlases.set(key, { image, frames: (json(`public/assets/${key}.json`) as { frames: Record<string, { frame: Rect }> }).frames });
        const table = json(`assets/source/${file}`) as Table;
        tables.set(key, table);
        if (table.elements.some(e => e.livre === false)) {
            const { frames } = json(`assets/export/${key}.json`) as { frames: Record<string, { frame: Rect }> };
            references.set(key, { frames, image: decodePng(readFileSync(`assets/export/${key}.png`)) });
        }
    }
});

it('les pixels RGBA de chaque personnage restent identiques après réorganisation de l’atlas', () => {
    const base = 'public/assets/cartes/personnages-village';
    const { frames } = json(base + '.json') as { frames: Record<string, { frame: Rect }> };
    const { width, data } = decodePng(readFileSync(base + '.png'));
    const pixels = Buffer.from(data);
    const hash = createHash('sha256');
    for (const nom of Object.keys(frames).sort()) {
        const { x, y, w, h } = frames[nom]!.frame;
        hash.update(`${nom}:${w}x${h}\n`);
        for (let ligne = y; ligne < y + h; ligne++) {
            const debut = 4 * (ligne * width + x);
            hash.update(pixels.subarray(debut, debut + 4 * w));
        }
    }
    expect(hash.digest('hex')).toBe(empreintes.personnages);
});

describe('éléments de planche découpés et employés tels quels', () => {
    it('les empreintes couvrent chaque cadre des tables, relevées sur les planches de la provenance', () => {
        for (const [key, table] of tables) for (const e of table.elements) expect(cadre(key, e.id), `${key}/${e.id}`).toBeDefined();
        for (const c of empreintes.cadres) {
            expect(c.points.length, `${c.atlas}/${c.id}`).toBe(empreintes.points);
            const p = provenance.find(e => e.id === `sprite-${c.id}` && e.planche === c.planche);
            expect(p?.planche_sha256, `${c.atlas}/${c.id}`).toBe(empreintes.planches[c.planche]);
        }
    });
    it('contre-épreuve intégrée : les points d’un cadre ne collent à aucun autre cadre de même taille', () => {
        const confondus: string[] = [];
        for (const c of empreintes.cadres) {
            const own = atlasCadre(c)!.frames[`sprite-${c.id}`]!.frame;
            for (const [id, { frame }] of Object.entries((references.get(c.atlas) ?? atlases.get(c.atlas)!).frames)) {
                if (id === `sprite-${c.id}` || frame.w !== own.w || frame.h !== own.h) continue;
                const other = tables.get(c.atlas)!.elements.find(e => `sprite-${e.id}` === id);
                const memeZone = other && zone(other.boite) === zone(c.boite);
                if (!memeZone && rmse(c, id) <= SEUIL) confondus.push(`${c.atlas}/${c.id} ~ ${id}`);
            }
        }
        expect(confondus).toEqual([]);
    });
    it('contre-épreuve intégrée : des points décalés d’un pixel ou un cadre retouché ne passent plus', () => {
        const c = cadre('p02-pestouille', 'pestouille-marche-a')!;
        const a = atlasCadre(c)!, f = a.frames['sprite-pestouille-marche-a']!.frame;
        const retouche = { ...a.image, data: Uint8Array.from(a.image.data) };
        for (const [x = 0, y = 0] of c.points) {
            const i = ((f.y + y) * a.image.width + f.x + x) * 4;
            retouche.data[i] = (retouche.data[i] ?? 0) ^ 0x80;
        }
        expect(rmsePoints(retouche, f, c.points)).toBeGreaterThan(SEUIL);
        expect(rmsePoints(a.image, { ...f, x: f.x + 7 }, c.points)).toBeGreaterThan(SEUIL);
    });

    for (const ex of exigences.decoupes) {
        it(`[${ex.exigence}] « ${ex.id} » (${ex.atlas}) : zone ${ex.zone} de la planche, ${ex.motif ?? 'sans retouche'}`, () => {
            const table = tables.get(ex.atlas!);
            const element = table?.elements.find(e => e.id === ex.id);
            expect(table?.planche).toBe(ex.planche);
            expect(element && zone(element.boite)).toBe(ex.zone);
            if (ex.motif?.startsWith('fond retouché :')) {
                expect(element?.derive).toBeTruthy();
                expect(element?.effacements?.length).toBeGreaterThan(0);
            } else {
                expect(element?.effacements ?? []).toEqual([]);
            }
            const c = cadre(ex.atlas!, ex.id)!;
            expect(c.planche).toBe(ex.planche);
            expect(zone(c.boite)).toBe(ex.zone);
            expect(rmse(c)).toBeLessThanOrEqual(SEUIL);
        });
    }
    it('les écarts listés restent hors de la preuve : retouche ou zone différente déclarée dans la table', () => {
        for (const ex of exigences.ecarts.filter(e => e.atlas)) {
            const element = tables.get(ex.atlas!)?.elements.find(e => e.id === ex.id);
            expect(Boolean(element?.effacements?.length) || zone(element!.boite) !== ex.zone, ex.exigence).toBe(true);
        }
    });

    it('[E303] les poses des héros viennent des illustrations de la planche, cadre par cadre', () => {
        const poses = empreintes.cadres.filter(c => ['e04-heros', 'm01-heros', 'p02-pestouille'].includes(c.atlas));
        expect(poses.length).toBeGreaterThanOrEqual(70);
        for (const c of poses) expect(rmse(c), `${c.atlas}/${c.id}`).toBeLessThanOrEqual(SEUIL);
        for (const id of Object.keys(heroes)) expect(texture(`${id}-face`).key).toBe('e04-heros');
    });
    it('[E267] tailles normalisées par table et silhouettes non déformées (points de la planche mise à l’échelle proportionnelle)', () => {
        for (const [key, table] of tables) for (const e of table.elements) {
            const t = e.taille ?? table.taille;
            const [w, h] = Array.isArray(t) ? t : typeof t === 'string' && t.includes('x') ? t.split('x').map(Number) : [Number(t), Number(t)];
            expect(atlasCadre(cadre(key, e.id)!)!.frames[`sprite-${e.id}`]!.frame, `${key}/${e.id}`).toMatchObject({ w, h });
            expect(rmse(cadre(key, e.id)!), `${key}/${e.id}`).toBeLessThanOrEqual(SEUIL);
        }
    });
});

describe('éléments de marque redessinés dans la palette de la planche', () => {
    const images = new Map<string, Rgba>(empreintes.marques.map(m => [m.id, decodePng(readFileSync(m.element))]));
    it('[E003][E022][E219][E982] aucun cadre d’atlas ne reprend une zone de marque ; chaque marque est remplacée par un redessin employé par le jeu', () => {
        for (const m of empreintes.marques) {
            const [w = 0, h = 0, x = 0, y = 0] = parseZone(m.boite);
            for (const table of tables.values()) {
                if (table.planche !== m.planche) continue;
                for (const e of table.elements) {
                    const [ew = 0, eh = 0, ex = 0, ey = 0] = e.boite;
                    const recouvre = Math.max(0, Math.min(x + w, ex + ew) - Math.max(x, ex)) * Math.max(0, Math.min(y + h, ey + eh) - Math.max(y, ey));
                    expect(recouvre, `${e.id} recouvre la marque ${m.id}`).toBe(0);
                }
            }
            expect(texture(m.id)).toMatchObject({ key: m.id, frame: undefined });
            expect(usedTextures).toContain(m.id);
            // Un redessin n'est pas une copie : sa luminance s'écarte nettement de celle de la zone remplacée.
            const l = luminance(images.get(m.id)!);
            expect(l.reduce((s, v, i) => s + Math.abs(v - m.luminance[i]!), 0) / l.length, m.id).toBeGreaterThan(0.05);
        }
    });
    for (const ex of exigences.marques) {
        it(`[${ex.exigence}] « ${ex.id} » redessiné dans la palette de la zone ${ex.zone} : au moins 90 % des pixels opaques`, () => {
            const m = empreintes.marques.find(e => e.id === ex.id)!;
            expect([m.planche, m.boite]).toEqual([ex.planche, ex.zone]);
            expect(m.palette.length).toBe(16);
            expect(partPalette(images.get(ex.id)!, m.palette)).toBeGreaterThanOrEqual(0.9);
        });
    }
    it('contre-épreuve intégrée : une marque mesurée contre une palette d’une autre zone, ou repeinte, tombe sous 90 %', () => {
        const portrait = images.get('eglantine-portrait')!;
        expect(partPalette(portrait, empreintes.marques.find(m => m.id === 'flammeche-pleine')!.palette)).toBeLessThan(0.9);
        const repeint = { ...portrait, data: Uint8Array.from(portrait.data).map((v, i) => i % 4 === 1 ? 255 - v : v) };
        expect(partPalette(repeint, empreintes.marques.find(m => m.id === 'eglantine-portrait')!.palette)).toBeLessThan(0.9);
    });
});

it('[E259] les PNG individuels de Pestouille retrouvent leurs cadres dans l’atlas de référence', () => {
    const key = 'p02-pestouille';
    const dossier = `assets/cutouts/${key}`;
    const atlas = decodePng(readFileSync(`assets/export/${key}.png`));
    const atlasPixels = Uint8Array.from(atlas.data);
    const { frames } = json(`assets/export/${key}.json`) as { frames: Record<string, { frame: Rect }> };
    expect(Object.keys(frames).length).toBeGreaterThan(0);
    expect(readdirSync(dossier).sort()).toEqual(Object.keys(frames).sort().map(id => id + '.png'));
    for (const [id, { frame }] of Object.entries(frames)) {
        const cadre = decodePng(readFileSync(`${dossier}/${id}.png`));
        expect([cadre.width, cadre.height], id).toEqual([frame.w, frame.h]);
        const pixels = Uint8Array.from(cadre.data);
        const alpha = pixels.filter((_, i) => i % 4 === 3);
        expect(alpha.includes(0) && alpha.some(a => a > 0), id).toBe(true);
        for (let y = 0; y < frame.h; y++) {
            const debut = ((frame.y + y) * atlas.width + frame.x) * 4;
            const ligne = atlasPixels.subarray(debut, debut + frame.w * 4);
            const sujet = pixels.subarray(y * frame.w * 4, (y + 1) * frame.w * 4);
            // L’atlas peut effacer la couleur des pixels invisibles à l’export.
            expect(ligne.every((v, i) => (i % 4 !== 3 && sujet[i - (i % 4) + 3] === 0) || v === sujet[i]), `${id}, ligne ${y}`).toBe(true);
        }
    }
});

function pixelsOpaques(image: Rgba, { x, y, w, h }: Rect): number[] {
    const pixels: number[] = [];
    for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) {
        const p = 4 * (j * image.width + i);
        if (image.data[p + 3]! >= 242) pixels.push(image.data[p]! * 65536 + image.data[p + 1]! * 256 + image.data[p + 2]!);
    }
    return pixels;
}

describe('Phalène lunaire', () => {
    const voisins = ['lapin-aile', 'chauve-souris', 'oiseau-dore', 'dragon-violet'];
    function reference(nom: string) {
        const { key, frame, atlas } = texture(nom);
        return pixelsOpaques(decodePng(readFileSync(`assets/export/${key}.png`)), atlas!.frames[frame!]!.frame);
    }
    it('a son propre dessin au même format et au même pivot que le lapin ailé', () => {
        const lapin = texture('lapin-aile'), phalene = texture(foeArt('moonmoth'));
        expect(phalene.frame).toBe('sprite-phalene-lunaire');
        const rect = phalene.atlas!.frames[phalene.frame!]!.frame;
        const { w, h } = lapin.atlas!.frames[lapin.frame!]!.frame;
        expect(rect).toMatchObject({ w, h });
        expect(phalene.atlas!.pivot).toEqual(lapin.atlas!.pivot);
        expect(reference('phalene-lunaire')).not.toEqual(reference('lapin-aile'));
        expect(pixelsOpaques(atlases.get(phalene.key)!.image, rect)).toEqual(reference('phalene-lunaire'));
    });
    it('conserve les couleurs exactes des voisins sur le WebP et la miniature de carte', () => {
        const releve = new Set(voisins.flatMap(reference));
        const source = json('assets/source/phalene.decoupe.json') as { couleurs: string[] };
        const palette = new Set(source.couleurs.map(c => Number.parseInt(c.slice(1), 16)));
        expect([...palette].filter(c => !releve.has(c))).toEqual([]);
        const { key, frame, atlas } = texture(foeArt('moonmoth'));
        const village = 'public/assets/cartes/personnages-village';
        const carte = json(village + '.json') as { frames: Record<string, { frame: Rect }> };
        const rect = carte.frames['sprite-moonmoth']!.frame;
        expect(rect).toMatchObject({ w: 20, h: 20 });
        for (const couleurs of [
            pixelsOpaques(atlases.get(key)!.image, atlas!.frames[frame!]!.frame),
            pixelsOpaques(decodePng(readFileSync(village + '.png')), rect)
        ]) {
            expect(couleurs.filter(c => palette.has(c)).length / couleurs.length).toBeGreaterThanOrEqual(0.9);
        }
    });
});

it('la chaîne de la Phalène relie le générateur original, le manifeste et les deux images contrôlées', () => {
    const { chaine } = json('tools/assets/chaine.json') as { chaine: Record<string, string>[] };
    const entree = chaine.find(c => c.atlas === 'assets/export/phalene.png')!;
    expect(entree).toMatchObject({
        dessin: 'assets/redessine/phalene-lunaire.svg',
        source: 'tools/assets/phalene.py', origine: 'dessin original', decoupe: 'assets/source/phalene.decoupe.json',
        manifeste: 'assets/manifests/phalene.json', atlas_json: 'assets/export/phalene.json',
        livre: 'public/assets/phalene.webp', livre_json: 'public/assets/phalene.json'
    });
    expect(entree).not.toHaveProperty('planche');
    expect(readFileSync(entree.dessin!, 'utf8')).toContain('<svg');
    const digest = (path: string) => createHash('sha256').update(readFileSync(path)).digest('hex');
    expect(entree.source_sha256).toBe(digest(entree.source!));
    expect(json(entree.manifeste!)).toMatchObject({ source: entree.decoupe, atlas: entree.livre, frames: entree.livre_json,
        cadres: ['sprite-phalene-lunaire'] });
    const provenance = json('assets/provenance.json') as { assets: Provenance[] };
    expect(provenance.assets.find(a => a.id === 'sprite-phalene-lunaire')).toMatchObject({
        origine: entree.origine, generateur: entree.source, generateur_sha256: entree.source_sha256
    });
    const lock = json('assets.lock.json') as { assets: { path: string; sha256: string }[] };
    for (const path of [entree.atlas!, entree.livre!]) {
        expect(lock.assets.find(a => a.path === path)?.sha256).toBe(digest(path));
    }
});
