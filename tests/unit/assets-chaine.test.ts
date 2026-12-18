// Chaîne d'assets : contrat des manifestes, export Aseprite, validateur et détourage, mesurés sur les fichiers livrés.
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { cpSync, existsSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import decode, { init } from '@jsquash/webp/decode.js';
import { beforeAll, describe, expect, it } from 'vitest';
import { checkAssets } from '../../scripts/assets-check';
import { pngAlpha } from '../../packages/assets-pipeline/src/assets-png';
import { classify } from '../../scripts/ci-suite';
import { atlases as registre, pestouillePose, posesSecondaires, reactionsPestouille, texture, usedTextures } from '@pestouille/renderer-phaser/sprites';

interface Rect { x: number; y: number; w: number; h: number }
interface Rgba { width: number; height: number; data: ArrayLike<number> }
interface Sheet { frames: Record<string, { frame: Rect; duration: number }>; meta: { app: string; version: string; format: string; scale: string; size: { w: number; h: number } } }
interface Element { id: string; boite: [number, number, number, number]; ancre: string; detoure?: boolean; livre?: false; modele?: string; effacements?: unknown[]; derive?: string }
interface Table { planche: string; quadrillage?: Record<'x' | 'y', [number, number][]>; status: string; detoure?: boolean; modele?: string; alpha_plein?: number; elements: Element[]; animations?: Record<string, { frames: string[]; duree?: number; fps?: number }>; directions?: string[]; variantes?: Record<string, unknown> }
interface Manifest {
    schemaVersion: number; id: string; source: string; atlas: string; frames: string; pixelScale: number; license: string;
    directions: string[]; animations: string[]; tags: Record<string, { frames: string[]; durations: number[] }>; pivot: { x: number; y: number }; cadres: string[];
    variantes?: Record<string, unknown>;
}
interface Provenance { id: string; origine: string; atlas: string; planche?: string; planche_sha256?: string; licence: string; transformations?: string[] }

const json = (path: string): unknown => JSON.parse(readFileSync(path, 'utf8'));
const provenance = json('assets/provenance.json') as { outils: Record<string, string>; assets: Provenance[] };
const keys = (json('assets/liste-assets.json') as { assets: { fichier: string }[] }).assets
    .map(a => /^public\/assets\/([^/]+)\.webp$/.exec(a.fichier)?.[1]).filter((k): k is string => Boolean(k)).sort();
const manifest = (key: string): Manifest => json(`assets/manifests/${key}.json`) as Manifest;
const table = (key: string): Table => json(`assets/source/${key}.decoupe.json`) as Table;
const sheet = (key: string): Sheet => json(`public/assets/${key}.json`) as Sheet;
const reference = (key: string): Sheet => json(`assets/export/${key}.json`) as Sheet;
const referenceManifest = (key: string): Manifest => json(`assets/export/${key}.manifest.json`) as Manifest;
const images = new Map<string, Rgba>();
const vuesPng = ['pestouille-south', 'pestouille-north', 'pestouille-east'];
// Aires mesurées à alpha ≥ 128 dans les WebP issus des JPEG, par nom de cadre trié.
const airesJpeg: Readonly<Record<string, readonly number[]>> = {
    'pestouille-south': [1299, 1284, 1312, 1372, 1255, 1258, 1386, 1406, 1474, 1309, 1322, 1303, 1299, 1216, 1144, 1176, 1149, 1220, 1120],
    'pestouille-north': [1144, 1127, 1160, 1426, 1272, 1173, 1122, 1141, 1394, 1150, 1010, 1145, 1161, 1128, 1124, 1145, 1100, 1102, 1043],
    'pestouille-east': [1286, 1408, 1380, 1519, 1346, 1339, 1367, 1420, 1370, 1360, 1338, 1367, 1342, 1227, 1250, 1238, 1211, 1207, 1196],
};
const directions = ['south', 'north', 'east', 'west'] as const;
const crop = (key: string, id: string): Rgba => {
    const image = images.get(key)!, { x, y, w, h } = sheet(key).frames[id]!.frame, data = new Uint8Array(w * h * 4);
    for (let row = 0; row < h; row++) for (let col = 0; col < w * 4; col++) data[row * w * 4 + col] = Number(image.data[((y + row) * image.width + x) * 4 + col]);
    return { width: w, height: h, data };
};
const detoure = (t: Table, e: Element): boolean => e.detoure ?? t.detoure ?? false;
const modele = (t: Table, e: Element): string => e.modele ?? t.modele ?? 'u2netp';

beforeAll(async () => {
    const wasm = createRequire(import.meta.url).resolve('@jsquash/webp/codec/dec/webp_dec.wasm');
    await init(await WebAssembly.compile(readFileSync(wasm)));
    for (const key of keys) {
        const file = readFileSync(`public/assets/${key}.webp`);
        images.set(key, await decode(file.buffer.slice(file.byteOffset, file.byteOffset + file.byteLength)));
    }
});

/** Damier peint : au moins une fenêtre de 3×3 cases unies et grises qui alternent deux valeurs nettement différentes. */
export function damier(image: Rgba): boolean {
    const px = (x: number, y: number, k: number): number => Number(image.data[(y * image.width + x) * 4 + k]);
    for (const s of [2, 3, 4, 6, 8, 12, 16]) {
        for (let oy = 0; oy < s; oy++) for (let ox = 0; ox < s; ox++) {
            const cols = Math.floor((image.width - ox) / s), rows = Math.floor((image.height - oy) / s);
            if (cols < 3 || rows < 3) continue;
            const cell: (number | undefined)[] = [];
            for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) {
                let lo = 255, hi = 0, sum = 0, ok = true;
                for (let y = oy + j * s; y < oy + (j + 1) * s && ok; y++) for (let x = ox + i * s; x < ox + (i + 1) * s; x++) {
                    const [r, g, b, a] = [0, 1, 2, 3].map(k => px(x, y, k)) as [number, number, number, number];
                    if (a < 255 || Math.max(r, g, b) - Math.min(r, g, b) > 12) { ok = false; break; }
                    const l = (r + g + b) / 3; lo = Math.min(lo, l); hi = Math.max(hi, l); sum += l;
                }
                cell.push(ok && hi - lo <= 10 ? sum / (s * s) : undefined);
            }
            for (let j = 0; j + 2 < rows; j++) for (let i = 0; i + 2 < cols; i++) {
                const at = (di: number, dj: number): number | undefined => cell[(j + dj) * cols + i + di];
                const a = at(0, 0), b = at(1, 0);
                if (a === undefined || b === undefined || Math.abs(a - b) < 16) continue;
                let alterne = true;
                for (let dj = 0; dj < 3 && alterne; dj++) for (let di = 0; di < 3; di++) {
                    const v = at(di, dj), ref = (di + dj) % 2 ? b : a;
                    if (v === undefined || Math.abs(v - ref) > 4) { alterne = false; break; }
                }
                if (alterne) return true;
            }
        }
    }
    return false;
}

/** Contrôle d'un cadre détouré : alpha 0 et 255 présents, aucun pixel opaque isolé, halo semi-transparent borné. */
export function contour(image: Rgba, halo = 0.15, opacite = 255): string[] {
    const { width: w, height: h } = image, a = (x: number, y: number): number => Number(image.data[(y * w + x) * 4 + 3]);
    let zero = 0, plein = 0, semi = 0, isoles = 0;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
        const v = a(x, y);
        if (v === 0) zero++; else if (v >= opacite) plein++; else semi++;
        if (v >= 128) {
            let voisin = false;
            for (let dy = -1; dy <= 1 && !voisin; dy++) for (let dx = -1; dx <= 1; dx++) {
                if ((dx || dy) && x + dx >= 0 && x + dx < w && y + dy >= 0 && y + dy < h && a(x + dx, y + dy) >= (opacite < 255 ? 1 : 128)) { voisin = true; break; }
            }
            if (!voisin) isoles++;
        }
    }
    const problems: string[] = [];
    if (!zero) problems.push('aucun pixel transparent');
    if (!plein) problems.push('aucun pixel opaque');
    if (isoles) problems.push(`${isoles} pixel(s) opaque(s) isolé(s)`);
    if (semi / Math.max(1, semi + plein) > halo) problems.push(`halo semi-transparent ${(100 * semi / (semi + plein)).toFixed(1)} %`);
    return problems;
}

describe('contrat minimal des manifestes', () => {
    it('chaque atlas livré a son manifeste, sa table et son JSON', () => {
        expect(keys.length).toBeGreaterThanOrEqual(19);
        for (const key of keys) for (const f of [`assets/manifests/${key}.json`, `assets/source/${key}.decoupe.json`, `public/assets/${key}.json`]) expect(existsSync(f), f).toBe(true);
    });
    it('[E279] chaque manifeste résout les cadres et l’image WebP chargée par le jeu', () => {
        const chargeur = readFileSync('packages/renderer-phaser/src/view.ts', 'utf8');
        expect(chargeur).toContain('this.load.atlas(key, assetUrl(`${key}.webp`), assetUrl(`${key}.json`))');
        const fichiers = readdirSync('assets/manifests').filter(f => f.endsWith('.json'));
        expect(fichiers).toHaveLength(registre.length);
        for (const fichier of fichiers) {
            const key = fichier.slice(0, -5);
            const m = manifest(key);
            expect(existsSync(join(process.cwd(), m.atlas)), m.atlas).toBe(true);
            expect(existsSync(join(process.cwd(), m.frames)), m.frames).toBe(true);
            expect(m.atlas).toBe(`public/assets/${key}.webp`);
        }
    });
    it('[E278][E956] schemaVersion 1, identifiant pestouille.<atlas>, licence et source dans chaque manifeste', () => {
        for (const key of keys) {
            const m = manifest(key);
            expect([m.schemaVersion, m.id], key).toEqual([1, `pestouille.${key}`]);
            expect(m.license, key).toBe('CC-BY-SA-4.0');
            expect(m.source, key).toBe(`assets/source/${key}.decoupe.json`);
        }
    });
    it('[E261][E279][E962][E967] source, export PNG RGBA, JSON de cadres et manifeste concordent', () => {
        for (const key of keys) {
            const m = manifest(key), s = sheet(key), ref = reference(key), source = table(key).elements;
            expect(source.length, key).toBeGreaterThan(0);
            const png = pngAlpha(readFileSync(`assets/export/${key}.png`));
            const livre = source.filter(e => e.livre !== false).map(e => `sprite-${e.id}`).sort();
            expect(Object.keys(s.frames).sort(), key).toEqual(livre);
            expect(Object.keys(ref.frames).sort(), key).toEqual(source.map(e => `sprite-${e.id}`).sort());
            expect(referenceManifest(key).cadres, key).toEqual(Object.keys(ref.frames).sort());
            if (livre.length === source.length) {
                expect(ref, key).toEqual(s);
                expect(referenceManifest(key), key).toEqual(m);
            }
            expect([png.width, png.height], key).toEqual([ref.meta.size.w, ref.meta.size.h]);
            expect(m.frames).toBe(`public/assets/${key}.json`);
            expect(Object.keys(s.frames).sort(), key).toEqual([...m.cadres].sort());
        }
    });
    it('[E280] pixelScale positif, égal à l’échelle de l’export', () => {
        for (const key of keys) {
            const m = manifest(key);
            expect(m.pixelScale, key).toBeGreaterThan(0);
            expect(sheet(key).meta.scale, key).toBe(String(m.pixelScale));
        }
    });
    it('[E878][E284][E285][E138] provenance et droits des cadres, des sorties et de leurs outils', () => {
        const planches = new Set(provenance.assets.filter(p => p.origine === 'planche').map(p => p.planche_sha256));
        expect(planches.size).toBeGreaterThanOrEqual(5);
        for (const key of keys) for (const id of referenceManifest(key).cadres) {
            const p = provenance.assets.find(e => e.id === id && e.atlas === `public/assets/${key}.png`);
            expect(p, `${key}/${id}`).toBeDefined();
            expect(p!.transformations, `${key}/${id}`).toContain('atlas json-hash');
            expect(p!.licence).toBe('CC-BY-SA-4.0');
            if (p!.origine === 'dessin original') {
                const source = table(key).planche;
                expect(source).toMatch(/^assets\/redessine\/[a-z-]+\.svg$/);
                expect(p).toMatchObject({ type: 'dessin original', auteur: 'Codex', source, planche: source,
                    planche_sha256: createHash('sha256').update(readFileSync(source)).digest('hex') });
            } else {
                expect(['planche', 'dérivé']).toContain(p!.origine);
                expect(planches.has(p!.planche_sha256)).toBe(true);
            }
        }
        for (const p of provenance.assets.filter(e => e.origine.startsWith('redessiné'))) expect(p.licence).toBe('CC-BY-SA-4.0');
        expect(readFileSync('LICENSES/CC-BY-SA-4.0.txt', 'utf8')).toMatch(/^Attribution-ShareAlike 4\.0 International\n/);
        expect(readFileSync('NOTICE.md', 'utf8')).toMatch(/CC-BY-SA-4.0/);
        const documentation = readFileSync('docs/content-provenance/illustrations.md', 'utf8');
        for (const [outil, licence] of [
            ['Aseprite', 'EULA Aseprite'], ['ImageMagick', 'ImageMagick'], ['rembg', 'MIT'], ['oxipng', 'MIT'],
            ['cwebp', 'BSD-3-Clause'], ['SVGO', 'MIT'], ['librsvg', 'LGPL-2.1-or-later']
        ]) {
            expect(documentation).toContain(`| ${outil} | ${licence} |`);
        }
        expect(documentation).toContain('../../LICENSE-ASSETS.md');
    });
    it('[E269][E282] le manifeste de référence conserve les directions et les tags idle, walk, attack, hurt et victory', () => {
        const m = referenceManifest('p02-pestouille'), s = reference('p02-pestouille');
        expect(m.directions).toEqual(['south', 'north', 'east', 'west']);
        for (const anim of ['idle', 'walk', 'attack', 'hurt', 'victory']) {
            expect(m.animations).toContain(`pestouille/${anim}`);
            const tag = m.tags[`pestouille/${anim}`]!;
            expect(tag.frames.length, anim).toBeGreaterThan(0);
            for (const f of tag.frames) expect(Object.hasOwn(s.frames, f), f).toBe(true);
        }
    });
    it('[E281] le manifeste de Pestouille déclare quatre directions dont west par miroir de east', () => {
        const m = manifest('p02-pestouille');
        expect(new Set(m.directions)).toEqual(new Set(['south', 'north', 'east', 'west']));
        expect(m.variantes).toEqual({
            south: { atlas: 'pestouille-south' }, north: { atlas: 'pestouille-north' },
            east: { atlas: 'pestouille-east', repli: { atlas: 'p02-pestouille', echelle: 0.75 } }, west: { miroir: 'east' }
        });
    });
    it('[E290] Pestouille a quatre directions pour idle, walk, attack et hurt dans les atlas chargés', () => {
        for (const anim of ['idle', 'walk', 'attack', 'hurt'] as const) {
            const east = pestouillePose('east', anim);
            expect(pestouillePose('west', anim)).toEqual({ ...east, flip: true });
            for (const direction of ['south', 'north', 'east'] as const) {
                const { key, animation, frame, flip } = pestouillePose(direction, anim);
                expect(flip).toBe(false);
                const m = manifest(key);
                expect(m.directions).toContain(direction);
                expect(animation).toBe(`${key}/pestouille/${anim}`);
                expect(frame).toBe(m.tags[`pestouille/${anim}`]?.frames[0]);
                for (const id of m.tags[`pestouille/${anim}`]!.frames) expect(Object.hasOwn(sheet(key).frames, id), id).toBe(true);
            }
        }
    });
    const animationAttendue = (animation: 'idle' | 'walk' | 'attack' | 'hurt', images: number, fps: number): void => {
        for (const direction of directions) {
            const pose = pestouillePose(direction, animation);
            const key = `pestouille-${direction === 'west' ? 'east' : direction}`;
            expect(pose).toMatchObject({ key, animation: `${key}/pestouille/${animation}`, flip: direction === 'west', scale: 1 });
            const tag = manifest(pose.key).tags[`pestouille/${animation}`]!;
            expect(pose.frame, direction).toBe(tag.frames[0]);
            expect(new Set(tag.frames).size, direction).toBe(images);
            expect(tag.frames, direction).toHaveLength(images);
            expect(tag.durations, direction).toEqual(Array<number>(images).fill(1000 / fps));
        }
    };
    it('[E958] repos dans les quatre directions : 4 images à 6 fps', () => { animationAttendue('idle', 4, 6); });
    it('[E959] marche dans les quatre directions : 6 images à 8 fps', () => { animationAttendue('walk', 6, 8); });
    it('[E960] attaque dans les quatre directions : 6 images à 10 fps', () => { animationAttendue('attack', 6, 10); });
    it('[E961] blessé dans les quatre directions : 3 images à 8 fps', () => { animationAttendue('hurt', 3, 8); });
    it('le profil conserve les cinq animations de la planche 02 à leur échelle de rendu', () => {
        for (const tag of ['run', 'fly', 'breath', 'sleep', 'victory'] as const) {
            const east = pestouillePose('east', tag);
            expect(east).toEqual({
                key: 'p02-pestouille', frame: manifest('p02-pestouille').tags[`pestouille/${tag}`]?.frames[0],
                animation: `p02-pestouille/pestouille/${tag}`, flip: false, scale: 0.75
            });
            expect(pestouillePose('west', tag)).toEqual({ ...east, flip: true });
        }
    });
    it('[E957] sprite de 64×64, pivot bas et hauteur de corps commune', () => {
        for (const direction of directions) {
            const { key, scale } = pestouillePose(direction, 'idle');
            const m = manifest(key);
            expect(m.pivot, direction).toEqual({ x: 0.5, y: 1 });
            for (const animation of ['idle', 'walk', 'attack', 'hurt'] as const) {
                for (const id of m.tags[`pestouille/${animation}`]!.frames) {
                    const c = crop(key, id);
                    expect([c.width, c.height], id).toEqual([64, 64]);
                    expect(table(key).elements.find(e => `sprite-${e.id}` === id)?.ancre, id).toBe('bas');
                    const ink = Array.from({ length: c.height }, (_, y) => y).filter(y =>
                        Array.from({ length: c.width }, (_, x) => x).some(x => Number(c.data[(y * c.width + x) * 4 + 3]) >= 128));
                    const bas = ink.at(-1) ?? 0;
                    expect(bas, id).toBe(63);
                    if (key === 'pestouille-east' || animation === 'idle' || animation === 'walk') {
                        // Au profil, la bande centrale contient les cornes et les pattes, hors effets latéraux.
                        const sommet = key === 'pestouille-east' ? ink.find(y =>
                            Array.from({ length: 24 }, (_, x) => c.data[(y * c.width + x + 15) * 4 + 3]).includes(255)) : ink[0];
                        expect(Math.abs((bas + 1 - (sommet ?? 64)) * scale - 45), id).toBeLessThanOrEqual(2);
                    }
                }
            }
        }
    });
    it('[E283] pivot (0,5 ; 1,0) de Pestouille : les cadres de ses animations reposent sur le bas du cadre', () => {
        const key = 'p02-pestouille', m = referenceManifest(key), t = table(key), ref = reference(key);
        const png = pngAlpha(readFileSync(`assets/export/${key}.png`));
        expect(m.pivot).toEqual({ x: 0.5, y: 1 });
        for (const anim of ['idle', 'walk', 'attack', 'hurt', 'victory']) for (const id of m.tags[`pestouille/${anim}`]!.frames) {
            expect(t.elements.find(e => `sprite-${e.id}` === id)?.ancre, id).toBe('bas');
            const { x, y, w, h } = ref.frames[id]!.frame;
            let bas = -1;
            for (let row = h - 1; row >= 0 && bas < 0; row--) for (let col = 0; col < w; col++) {
                if (png.alpha[(y + row) * png.width + x + col]! >= 128) { bas = row; break; }
            }
            expect(h - 1 - bas, id).toBeLessThanOrEqual(Math.ceil(0.05 * h));
        }
    });
});

describe('export Aseprite et intégration Phaser', () => {
    it('[E255][E256][E288][E897] chaque atlas sort d’Aseprite en mode batch (build des sources, version enregistrée), JSON hash pour Phaser', () => {
        const version = provenance.outils.aseprite ?? '';
        expect(version).toMatch(/^Aseprite \d+\.\d+\.\d+.*-dev$/);
        for (const key of keys) {
            const { meta, frames } = sheet(key);
            expect([meta.app, `Aseprite ${meta.version}`, meta.format], key).toEqual(['http://www.aseprite.org/', version, 'RGBA8888']);
            expect(Array.isArray(frames), key).toBe(false);
        }
        const chaine = readFileSync('tools/assets/decouper.py', 'utf8');
        expect(chaine).toMatch(/\[ASEPRITE, "-b", \*sprites, "--sheet-pack"/);
        expect(chaine).toMatch(/"--format", "json-hash"/);
    });
    it('[E863] chaque atlas exporté est chargé par le registre Phaser, rendu sans lissage', () => {
        expect(registre.map(a => a.key).sort()).toEqual(keys);
        for (const key of keys) for (const id of Object.keys(sheet(key).frames)) expect(texture(id.slice('sprite-'.length), key).frame).toBe(id);
        expect(readFileSync('packages/renderer-phaser/src/view.ts', 'utf8')).toMatch(/pixelArt: true/);
        expect(Object.values(checkAssets(process.cwd())).flat()).toEqual([]);
    });
    it('[E866] PixelOver, Spine, Rive et TexturePacker absents des dépendances', () => {
        const lock = json('package-lock.json') as { packages: Record<string, unknown> };
        const interdits = Object.keys(lock.packages).filter(p => /(?:^|\/)(?:@esotericsoftware|spine-|@rive-app|rive-|pixelover|texturepacker)/i.test(p));
        expect(interdits).toEqual([]);
        expect(Object.keys(lock.packages).length).toBeGreaterThan(100);
    });
    it('[E879] aucun exécutable (Aseprite compris) n’est suivi dans le dépôt', () => {
        // Dans un clone, les fichiers suivis ; dans une archive du commit (créneau E2E, sans .git), l'arbre lui-même,
        // hors dépendances et sorties installées ou produites par la CI : une archive ne contient que des fichiers suivis.
        const horsDepot = /^(node_modules|dist|\.npm-cache|\.pw-browsers|test-results|playwright-report|coverage)(\/|$)|\/node_modules\//;
        const arbre = (d: string): string[] => readdirSync(d, { withFileTypes: true }).flatMap(e => {
            const f = d === '.' ? e.name : `${d}/${e.name}`;
            if (horsDepot.test(f) || e.name === '.git') return [];
            return e.isDirectory() ? arbre(f) : [f];
        });
        const suivis = existsSync('.git')
            ? execFileSync('git', ['ls-files', '-z'], { encoding: 'utf8' }).split('\0').filter(Boolean)
            : arbre('.');
        expect(suivis.length).toBeGreaterThan(100);
        const binaires = suivis.filter(f => {
            if (/(?:^|\/)aseprite(?:\.exe)?$/i.test(f)) return true;
            if (!existsSync(f)) return false;
            const head = readFileSync(f).subarray(0, 4);
            return head.equals(Buffer.from([0x7f, 0x45, 0x4c, 0x46])) || head.subarray(0, 2).toString('latin1') === 'MZ'
                || [0xfeedface, 0xfeedfacf, 0xcefaedfe, 0xcffaedfe].includes(head.length === 4 ? head.readUInt32BE(0) : 0);
        });
        expect(binaires).toEqual([]);
    });
    it('[E302] chaque manifeste est celui que la chaîne produit depuis sa table, sans retouche manuelle', () => {
        const durees: Record<string, number> = { idle: 400, walk: 120, run: 90, fly: 120, attack: 100, breath: 120, hurt: 150, victory: 200, sleep: 600 };
        for (const key of keys) {
            const t = table(key);
            const transformations = t.alpha_plein === undefined ? undefined : [
                'crop', 'alpha doux, support à 2 px', 'resize BOX avec alpha', 'extent+ancre',
                `alpha_plein : alpha ≥ ${t.alpha_plein} → 255`, 'atlas json-hash'
            ];
            if (transformations) {
                for (const e of t.elements) {
                    const origine = provenance.assets.find(p => p.atlas === `public/assets/${key}.png` && p.id === `sprite-${e.id}`);
                    expect(origine?.transformations, e.id).toEqual(transformations);
                }
            }
            for (const livre of [false, true]) {
                const s = livre ? sheet(key) : reference(key);
                const repertoire = Object.entries(t.animations ?? {}).filter(([, tag]) =>
                    !livre || tag.frames.some(id => t.elements.find(e => e.id === id)?.livre !== false));
                const tags = Object.fromEntries(repertoire.map(([k, v]) => {
                    const dur = v.fps === undefined ? v.duree ?? durees[k.split('/').at(-1)!.split('-')[0]!] ?? 120 : 1000 / v.fps;
                    return [k, { frames: v.frames.map(f => `sprite-${f}`), durations: v.frames.map(() => dur) }];
                }));
                const bas = t.elements.filter(e => e.ancre === 'bas').length * 2 >= t.elements.length;
                expect(livre ? manifest(key) : referenceManifest(key), key).toEqual({
                    schemaVersion: 1, id: `pestouille.${key}`, source: `assets/source/${key}.decoupe.json`,
                    atlas: `public/assets/${key}.webp`, frames: `public/assets/${key}.json`, pixelScale: 1,
                    palette: t.planche, status: t.status,
                    directions: t.directions ?? [], animations: Object.keys(tags).sort(), tags,
                    pivot: { x: 0.5, y: bas ? 1 : 0.5 }, cadres: Object.keys(s.frames).sort(), license: 'CC-BY-SA-4.0',
                    ...(t.variantes && { variantes: t.variantes }),
                    ...(transformations && { transformations })
                });
            }
        }
    });
    it('[E253] la CI bloque sur les atlas : étape G3 et validateur des ressources', () => {
        const ci = readFileSync('.woodpecker/checks.yml', 'utf8');
        expect(ci).toMatch(/npm run test:suite -- atlas/);
        expect(ci).toMatch(/npm run assets:check/);
        expect(classify('tests/unit/atlas-generation.test.ts', '')).toBe('atlas');
        expect(classify('tests/unit/web-assets.test.ts', '')).toBe('atlas');
        expect((json('package.json') as { scripts: Record<string, string> }).scripts['assets:check']).toBe('node scripts/assets-check.ts');
    });
});

describe('validateur des assets', () => {
    it('[E899][E271][E963] le validateur détecte le cadre hors atlas, l’alpha manquant et le pivot non constant', () => {
        for (const key of keys) for (const [id, { frame }] of Object.entries(sheet(key).frames)) {
            expect(table(key).elements.some(e => `sprite-${e.id}` === id), `${key}/${id}`).toBe(true);
            expect(frame.w * frame.h).toBeGreaterThan(0);
        }
        for (const name of usedTextures) expect(texture(name).key, name).toBeTruthy();
        expect(() => texture('absent-du-jeu')).toThrow(/Cadre absent/);
        const root = mkdtempSync(join(tmpdir(), 'pestouille-chaine-'));
        try {
            for (const p of ['assets', 'public', 'assets-budget.json']) cpSync(p, join(root, p), { recursive: true });
            const edit = (path: string, change: (v: Record<string, unknown>) => void): void => {
                const v = JSON.parse(readFileSync(join(root, path), 'utf8')) as Record<string, unknown>;
                change(v); writeFileSync(join(root, path), JSON.stringify(v));
            };
            edit('assets/manifests/e03-menu.json', m => { m.id = 'pestouille.autre'; });
            edit('assets/manifests/pestouille-north.json', m => { m.pivot = { x: 0.5, y: 0.5 }; });
            const png = readFileSync(join(root, 'assets/export/pestouille-south.png'));
            png[25] = 2;
            writeFileSync(join(root, 'assets/export/pestouille-south.png'), png);
            edit('public/assets/e03-objets.json', s => {
                const f = (s.frames as Record<string, { frame: Rect; duration: number }>)['sprite-coffre']!;
                f.duration = 0; f.frame.x = 100_000;
            });
            edit('public/assets/e04-boss.json', s => {
                const frames = s.frames as Record<string, unknown>;
                frames['sprite-renomme'] = frames['sprite-roncier']; delete frames['sprite-roncier'];
            });
            edit('assets/provenance.json', p => { p.assets = (p.assets as Provenance[]).filter(e => e.id !== 'sprite-lanterne'); });
            const errors = checkAssets(root);
            expect(errors.manifestes).toEqual(expect.arrayContaining(['assets/manifests/e03-menu.json : contrat du manifeste incomplet', 'e04-boss : liste des cadres incohérente']));
            expect(errors.tags).toContain('e03-objets/sprite-coffre : durée de cadre invalide');
            expect(errors.cadres).toContain('e03-objets/sprite-coffre : cadre hors atlas');
            expect(errors.alpha).toContainEqual(expect.stringMatching(/^pestouille-south\.png : .*canal alpha/));
            expect(errors.manifestes).toContain('pestouille-north : pivot bas constant requis pour les cadres animés');
            expect(errors.provenance).toEqual(expect.arrayContaining(['e04-boss/sprite-renomme : provenance ou découpe absente', 'p02-objets/sprite-lanterne : provenance ou découpe absente']));
            expect(errors.empreintes.length).toBeGreaterThan(0);
        } finally { rmSync(root, { recursive: true, force: true }); }
    });
});

describe('détourage et segmentation', () => {
    const detoures = (): [string, Element, Table][] => keys.flatMap(key => { const t = table(key); return t.elements.filter(e => detoure(t, e)).map(e => [key, e, t] as [string, Element, Table]); });
    it('[E858] chaque élément détouré déclare sa méthode de segmentation ; une retouche est déclarée comme dérivé', () => {
        expect(detoures().length).toBeGreaterThan(150);
        for (const [key, e, t] of detoures()) expect(modele(t, e), `${key}/${e.id}`).toMatch(/^(u2netp|isnet-anime|fond(:\d+)?(:plein)?|lueur:\d+:\d+|noir-jpeg|alpha)$/);
        for (const key of keys) for (const e of table(key).elements.filter(x => x.effacements?.length)) expect(e.derive, `${key}/${e.id}`).toMatch(/\S/);
    });
    it('[E859][E265][E287] chaque cadre détouré livré : fond à alpha 0, sujet opaque, aucun pixel isolé, halo borné', () => {
        const problems = detoures().filter(([, e]) => e.livre !== false).flatMap(([key, e, t]) => {
            const doux = key === 'pestouille-south';
            return contour(crop(key, `sprite-${e.id}`), doux || modele(t, e).startsWith('lueur') ? 0.3 : 0.15,
                doux ? 242 : 255).map(p => `${key}/${e.id} : ${p}`);
        });
        expect(problems).toEqual([]);
    });
    it('les 57 cadres PNG gardent leur silhouette à 5 % près, avec bord quasi noir borné et sans quadrillage', () => {
        const { cadres } = json('tests/assets/empreintes-planches.json') as {
            cadres: { atlas: string; id: string; aire_reference?: number }[];
        };
        for (const key of vuesPng) {
            const source = table(key);
            const grille = source.quadrillage;
            if (key !== 'pestouille-north') expect(grille).toBeDefined();
            const frames = Object.keys(sheet(key).frames).sort();
            expect(frames).toHaveLength(19);
            for (const [index, frame] of frames.entries()) {
                if (grille) {
                    const [w, h, x, y] = source.elements.find(e => `sprite-${e.id}` === frame)!.boite;
                    expect(grille.x.some(([a, b]) => x < b && a < x + w), frame).toBe(false);
                    expect(grille.y.some(([a, b]) => y < b && a < y + h), frame).toBe(false);
                }
                const ref = cadres.find(c => c.atlas === key && `sprite-${c.id}` === frame)?.aire_reference;
                expect(ref, frame).toBeGreaterThan(0);
                const { width, height, data } = crop(key, frame);
                const opaque = (x: number, y: number): boolean =>
                    x >= 0 && x < width && y >= 0 && y < height && data[(y * width + x) * 4 + 3]! >= 128;
                let area = 0, edge = 0, dark = 0, voile = 0, semi = 0;
                for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
                    const i = (y * width + x) * 4;
                    const alpha = data[i + 3]!;
                    if (!alpha) continue;
                    if (alpha < 255) voile++;
                    if (alpha < 242) semi++;
                    const onEdge = [-1, 0, 1].some(dy => [-1, 0, 1].some(dx => !opaque(x + dx, y + dy)));
                    if (!opaque(x, y)) continue;
                    area++;
                    if (!onEdge) continue;
                    edge++;
                    if (Math.max(data[i]!, data[i + 1]!, data[i + 2]!) < 40) dark++;
                }
                if (key === 'pestouille-north') expect(voile, frame).toBe(0);
                if (key === 'pestouille-south') expect(semi, frame).toBeGreaterThan(0);
                expect(edge, frame).toBeGreaterThan(0);
                expect(dark / edge, frame).toBeLessThanOrEqual(0.02);
                expect(Math.abs(area - ref!) / ref!, frame).toBeLessThanOrEqual(0.05);
                const ancienneAire = airesJpeg[key]![index]!;
                expect(Math.abs(area - ancienneAire) / ancienneAire, frame).toBeLessThanOrEqual(0.05);
            }
        }
    });
    it('les pupilles sont opaques et le souffle, la spirale, l’étoile et les traits survivent', () => {
        const face = crop('pestouille-south', 'sprite-pestouille-south-idle-a');
        for (const x of [30, 39]) {
            const i = (37 * face.width + x) * 4;
            expect(face.data[i + 3]).toBeGreaterThanOrEqual(242);
            expect(Math.max(face.data[i]!, face.data[i + 1]!, face.data[i + 2]!)).toBeLessThan(40);
        }
        const effets = [
            { direction: 'south', pose: 'attack-d', zone: [49, 40, 58, 51], minimum: 15 }, // boule de feu
            { direction: 'south', pose: 'hurt-a', zone: [49, 17, 56, 26], minimum: 20 }, // traits
            { direction: 'south', pose: 'hurt-c', zone: [42, 11, 55, 21], minimum: 12 }, // spirale
            { direction: 'north', pose: 'attack-d', zone: [30, 8, 49, 17], minimum: 35 }, // flamme
            { direction: 'north', pose: 'hurt-b', zone: [45, 15, 53, 23], minimum: 35 }, // étoile
            { direction: 'north', pose: 'hurt-b', zone: [9, 31, 16, 39], minimum: 8 }, // traits
            { direction: 'north', pose: 'hurt-c', zone: [39, 11, 46, 15], minimum: 12 }, // volute
            { direction: 'east', pose: 'attack-d', zone: [52, 41, 61, 54], minimum: 20 } // boule de feu du profil
        ] as const;
        for (const { direction, pose, zone: [left, top, right, bottom], minimum } of effets) {
            const key = `pestouille-${direction}`;
            const c = crop(key, `sprite-${key}-${pose}`);
            let opaque = 0;
            for (let y = top; y < bottom; y++) for (let x = left; x < right; x++) {
                if (c.data[(y * c.width + x) * 4 + 3]! >= (direction === 'south' ? 64 : 128)) opaque++;
            }
            expect(opaque, `${direction} ${pose} (${left},${top})`).toBeGreaterThanOrEqual(minimum);
        }
    });
    it('[E266] aucun damier peint dans les cadres livrés', () => {
        const peints = keys.flatMap(key => Object.keys(sheet(key).frames).filter(id => damier(crop(key, id))).map(id => `${key}/${id}`));
        expect(peints).toEqual([]);
    }, 30_000);
    it('contre-épreuves : un damier peint, un fond resté opaque et un pixel isolé sont détectés', () => {
        const fake = (fill: (x: number, y: number) => number[]): Rgba => {
            const data = new Uint8Array(32 * 32 * 4);
            for (let y = 0; y < 32; y++) for (let x = 0; x < 32; x++) data.set(fill(x, y), (y * 32 + x) * 4);
            return { width: 32, height: 32, data };
        };
        expect(damier(fake((x, y) => (Math.floor(x / 8) + Math.floor(y / 8)) % 2 ? [204, 204, 204, 255] : [255, 255, 255, 255]))).toBe(true);
        expect(damier(fake((x, y) => (Math.floor(x / 4) + Math.floor(y / 4)) % 2 ? [102, 102, 102, 255] : [153, 153, 153, 255]))).toBe(true);
        expect(damier(fake(() => [200, 200, 200, 255]))).toBe(false);
        expect(contour(fake(() => [10, 20, 30, 255]))).toContain('aucun pixel transparent');
        expect(contour(fake((x, y) => x === 3 && y === 3 || x > 16 ? [1, 2, 3, 255] : [0, 0, 0, 0]))).toContain('1 pixel(s) opaque(s) isolé(s)');
        expect(contour(fake((x) => x > 16 ? [1, 2, 3, 255] : x > 8 ? [1, 2, 3, 100] : [0, 0, 0, 0]))[0]).toMatch(/^halo/);
    });
});

it('les neuf poses remplacées restent dans la référence, le profil dédié les joue en forêt', () => {
    const key = 'p02-pestouille';
    const ref = referenceManifest(key);
    const atlasCharge = registre.find(a => a.key === key)!;
    const reserves = table(key).elements.filter(e => e.livre === false).map(e => `sprite-${e.id}`).sort();
    expect(reserves).toEqual(['walk', 'attack', 'hurt'].flatMap(anim => ref.tags[`pestouille/${anim}`]!.frames).sort());
    expect(ref.cadres).toHaveLength(29);
    expect(Object.keys(sheet(key).frames)).toHaveLength(20);
    expect(sheet(key).frames['sprite-trainee-souffle']).toBeDefined();
    for (const id of reserves) {
        expect(reference(key).frames[id]).toBeDefined();
        expect(sheet(key).frames[id]).toBeUndefined();
    }
    expect(posesSecondaires.forest.trajet).toBe(pestouillePose('east', 'walk').animation);
    for (const anim of ['attack', 'hurt'] as const) {
        expect(reactionsPestouille.forest[anim]).toBe(pestouillePose('east', anim).animation);
    }
    for (const id of manifest(key).cadres) expect(texture(id.slice(7), key)).toMatchObject({ key, frame: id });
    for (const anim of ['idle', 'walk', 'attack', 'hurt'] as const) {
        expect(pestouillePose('east', anim).key).toBe('pestouille-east');
        expect(pestouillePose('west', anim).key).toBe('pestouille-east');
        expect(atlasCharge.tags[`pestouille/${anim}`]).toBeUndefined();
    }
});
