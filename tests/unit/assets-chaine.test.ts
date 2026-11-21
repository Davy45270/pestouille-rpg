// Chaîne d'assets : contrat des manifestes, export Aseprite, validateur et détourage, mesurés sur les fichiers livrés.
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
import { atlases as registre, texture, usedTextures } from '@pestouille/renderer-phaser/sprites';

interface Rect { x: number; y: number; w: number; h: number }
interface Rgba { width: number; height: number; data: ArrayLike<number> }
interface Sheet { frames: Record<string, { frame: Rect; duration: number }>; meta: { app: string; version: string; format: string; scale: string; size: { w: number; h: number } } }
interface Element { id: string; ancre: string; detoure?: boolean; modele?: string; effacements?: unknown[]; derive?: string }
interface Table { planche: string; detoure?: boolean; modele?: string; elements: Element[]; animations?: Record<string, { frames: string[]; duree?: number }>; directions?: string[] }
interface Manifest {
    schemaVersion: number; id: string; source: string; atlas: string; frames: string; pixelScale: number; license: string;
    directions: string[]; animations: string[]; tags: Record<string, { frames: string[]; durations: number[] }>; pivot: { x: number; y: number }; cadres: string[];
}
interface Provenance { id: string; origine: string; atlas: string; planche?: string; planche_sha256?: string; licence: string; transformations?: string[] }

const json = (path: string): unknown => JSON.parse(readFileSync(path, 'utf8'));
const provenance = json('assets/provenance.json') as { outils: Record<string, string>; assets: Provenance[] };
const keys = (json('assets/liste-assets.json') as { assets: { fichier: string }[] }).assets
    .map(a => /^public\/assets\/([^/]+)\.webp$/.exec(a.fichier)?.[1]).filter((k): k is string => Boolean(k)).sort();
const manifest = (key: string): Manifest => json(`assets/manifests/${key}.json`) as Manifest;
const table = (key: string): Table => json(`assets/source/${key}.decoupe.json`) as Table;
const sheet = (key: string): Sheet => json(`public/assets/${key}.json`) as Sheet;
const images = new Map<string, Rgba>();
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
export function contour(image: Rgba, halo = 0.15): string[] {
    const { width: w, height: h } = image, a = (x: number, y: number): number => Number(image.data[(y * w + x) * 4 + 3]);
    let zero = 0, plein = 0, semi = 0, isoles = 0;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
        const v = a(x, y);
        if (v === 0) zero++; else if (v === 255) plein++; else semi++;
        if (v >= 128) {
            let voisin = false;
            for (let dy = -1; dy <= 1 && !voisin; dy++) for (let dx = -1; dx <= 1; dx++) {
                if ((dx || dy) && x + dx >= 0 && x + dx < w && y + dy >= 0 && y + dy < h && a(x + dx, y + dy) >= 128) { voisin = true; break; }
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
    it('[E278][E956] schemaVersion 1, identifiant pestouille.<atlas>, licence et source dans chaque manifeste', () => {
        for (const key of keys) {
            const m = manifest(key);
            expect([m.schemaVersion, m.id], key).toEqual([1, `pestouille.${key}`]);
            expect(m.license.startsWith('CC-BY-4.0'), key).toBe(true);
            expect(m.source, key).toBe(`assets/source/${key}.decoupe.json`);
        }
    });
    it('[E261][E279][E962][E967] source, export PNG RGBA, JSON de cadres et manifeste concordent', () => {
        for (const key of keys) {
            const m = manifest(key), s = sheet(key);
            expect(table(key).elements.length, key).toBeGreaterThan(0);
            const png = pngAlpha(readFileSync(`assets/export/${key}.png`));
            expect(json(`assets/export/${key}.json`), key).toEqual(s);
            expect(json(`assets/export/${key}.manifest.json`), key).toEqual(m);
            expect([png.width, png.height], key).toEqual([s.meta.size.w, s.meta.size.h]);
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
        for (const key of keys) for (const id of manifest(key).cadres) {
            const p = provenance.assets.find(e => e.id === id && e.atlas === `public/assets/${key}.png`);
            expect(p, `${key}/${id}`).toBeDefined();
            expect(['planche', 'dérivé'], `${key}/${id}`).toContain(p!.origine);
            expect(p!.transformations, `${key}/${id}`).toContain('atlas json-hash');
            expect([p!.licence, planches.has(p!.planche_sha256)], `${key}/${id}`).toEqual(['CC-BY-4.0', true]);
        }
        for (const p of provenance.assets.filter(e => e.origine.startsWith('redessiné'))) expect(p.licence).toBe('CC-BY-4.0');
        expect(readFileSync('LICENSES/CC-BY-4.0.txt', 'utf8')).toMatch(/Attribution 4\.0 International/);
        expect(readFileSync('NOTICE.md', 'utf8')).toMatch(/CC BY 4\.0/);
        const documentation = readFileSync('docs/content-provenance/illustrations.md', 'utf8');
        for (const [outil, licence] of [
            ['Aseprite', 'EULA Aseprite'], ['ImageMagick', 'ImageMagick'], ['rembg', 'MIT'], ['oxipng', 'MIT'],
            ['cwebp', 'BSD-3-Clause'], ['SVGO', 'MIT'], ['librsvg', 'LGPL-2.1-or-later']
        ]) {
            expect(documentation).toContain(`| ${outil} | ${licence} |`);
        }
        expect(documentation).toContain('../../LICENSE-ASSETS.md');
    });
    it('[E282] le manifeste de Pestouille déclare idle, walk, attack, hurt et victory, sur des cadres de l’atlas', () => {
        const m = manifest('p02-pestouille'), s = sheet('p02-pestouille');
        for (const anim of ['idle', 'walk', 'attack', 'hurt', 'victory']) {
            expect(m.animations).toContain(`pestouille/${anim}`);
            const tag = m.tags[`pestouille/${anim}`]!;
            expect(tag.frames.length, anim).toBeGreaterThan(0);
            for (const f of tag.frames) expect(Object.hasOwn(s.frames, f), f).toBe(true);
        }
    });
    it('[E283] pivot (0,5 ; 1,0) de Pestouille : les cadres de ses animations reposent sur le bas du cadre', () => {
        const m = manifest('p02-pestouille'), t = table('p02-pestouille');
        expect(m.pivot).toEqual({ x: 0.5, y: 1 });
        for (const anim of ['idle', 'walk', 'attack', 'hurt', 'victory']) for (const id of m.tags[`pestouille/${anim}`]!.frames) {
            expect(t.elements.find(e => `sprite-${e.id}` === id)?.ancre, id).toBe('bas');
            const c = crop('p02-pestouille', id);
            let bas = -1;
            for (let y = c.height - 1; y >= 0 && bas < 0; y--) for (let x = 0; x < c.width; x++) if (Number(c.data[(y * c.width + x) * 4 + 3]) >= 128) { bas = y; break; }
            expect(c.height - 1 - bas, id).toBeLessThanOrEqual(Math.ceil(0.05 * c.height));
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
            const t = table(key), s = sheet(key);
            const tags = Object.fromEntries(Object.entries(t.animations ?? {}).map(([k, v]) => {
                const dur = v.duree ?? durees[k.split('/').at(-1)!.split('-')[0]!] ?? 120;
                return [k, { frames: v.frames.map(f => `sprite-${f}`), durations: v.frames.map(() => dur) }];
            }));
            const bas = t.elements.filter(e => e.ancre === 'bas').length * 2 >= t.elements.length;
            expect(manifest(key), key).toEqual({
                schemaVersion: 1, id: `pestouille.${key}`, source: `assets/source/${key}.decoupe.json`,
                atlas: `public/assets/${key}.png`, frames: `public/assets/${key}.json`, pixelScale: 1,
                directions: t.directions ?? [], animations: Object.keys(tags).sort(), tags,
                pivot: { x: 0.5, y: bas ? 1 : 0.5 }, cadres: Object.keys(s.frames).sort(), license: 'CC-BY-4.0 (dessins de David Sevin)'
            });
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
    it('[E899][E271] dimensions, cadres, durées, noms, alpha, provenance et références de jeu : chaque altération est signalée', () => {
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
            expect(errors.provenance).toEqual(expect.arrayContaining(['e04-boss/sprite-renomme : provenance ou découpe absente', 'p02-objets/sprite-lanterne : provenance ou découpe absente']));
            expect(errors.empreintes.length).toBeGreaterThan(0);
        } finally { rmSync(root, { recursive: true, force: true }); }
    });
});

describe('détourage et segmentation', () => {
    const detoures = (): [string, Element, Table][] => keys.flatMap(key => { const t = table(key); return t.elements.filter(e => detoure(t, e)).map(e => [key, e, t] as [string, Element, Table]); });
    it('[E858] chaque élément détouré déclare sa méthode de segmentation ; une retouche est déclarée comme dérivé', () => {
        expect(detoures().length).toBeGreaterThan(150);
        for (const [key, e, t] of detoures()) expect(modele(t, e), `${key}/${e.id}`).toMatch(/^(u2netp|isnet-anime|fond(:\d+)?(:plein)?|lueur:\d+:\d+)$/);
        for (const key of keys) for (const e of table(key).elements.filter(x => x.effacements?.length)) expect(e.derive, `${key}/${e.id}`).toMatch(/\S/);
    });
    it('[E859][E265][E287] chaque cadre détouré livré : fond à alpha 0, sujet opaque, aucun pixel isolé, halo borné', () => {
        const problems = detoures().flatMap(([key, e, t]) => contour(crop(key, `sprite-${e.id}`), modele(t, e).startsWith('lueur') ? 0.3 : 0.15).map(p => `${key}/${e.id} : ${p}`));
        expect(problems).toEqual([]);
    });
    it('[E266] aucun damier peint dans les cadres livrés', () => {
        const peints = keys.flatMap(key => Object.keys(sheet(key).frames).filter(id => damier(crop(key, id))).map(id => `${key}/${id}`));
        expect(peints).toEqual([]);
    });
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
