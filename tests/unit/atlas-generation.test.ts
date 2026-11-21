// Porte G3 « génération atlas » : la preuve porte sur les PIXELS des atlas livrés (public/assets/*.webp, décodés),
// pas sur les noms des cadres. Pour chaque atlas : cadres dans l'image, transparence réelle des cadres détourés,
// durées positives des cadres et des tags d'animation, une entrée de provenance par cadre.
import { readdirSync, readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import decode, { init } from '@jsquash/webp/decode.js';
import { beforeAll, describe, expect, it } from 'vitest';
import { classify } from '../../scripts/ci-suite';

interface Rect { x: number; y: number; w: number; h: number }
interface Sheet { frames: Record<string, { frame: Rect; duration: number }>; meta: { size: { w: number; h: number } } }
interface Manifest { source: string; atlas: string; frames: string; tags?: Record<string, { frames: string[]; durations: number[] }> }
interface Table { detoure: boolean; elements: { id: string; detoure?: boolean }[] }
export interface Rgba { width: number; height: number; data: ArrayLike<number> }
export interface Atlas {
    key: string; sheet: Sheet; image: Rgba; tags: Manifest['tags'];
    detoured: (frameId: string) => boolean | undefined; provenance: ReadonlySet<string>;
}

const inside = ({ x, y, w, h }: Rect, width: number, height: number): boolean =>
    [x, y, w, h].every(Number.isInteger) && x >= 0 && y >= 0 && w > 0 && h > 0 && x + w <= width && y + h <= height;

function alphaRange(image: Rgba, { x, y, w, h }: Rect): { transparent: boolean; opaque: boolean } {
    let transparent = false, opaque = false;
    for (let row = y; row < y + h && !(transparent && opaque); row++) {
        for (let col = x; col < x + w; col++) {
            const alpha = image.data[(row * image.width + col) * 4 + 3];
            if (alpha === 0) transparent = true;
            else if (alpha === 255) opaque = true;
        }
    }
    return { transparent, opaque };
}

/** Problèmes d'un atlas décodé ; tableau vide si l'atlas tient la porte G3. */
export function atlasProblems({ key, sheet, image, tags, detoured, provenance }: Atlas): string[] {
    const problems: string[] = [];
    const { w, h } = sheet.meta.size;
    if (image.width !== w || image.height !== h) problems.push(`${key} : image ${image.width}×${image.height}, JSON ${w}×${h}`);
    if (image.data.length !== image.width * image.height * 4) problems.push(`${key} : pixels RGBA incomplets`);
    const frames = Object.entries(sheet.frames);
    if (frames.length === 0) problems.push(`${key} : aucun cadre`);
    for (const [id, { frame, duration }] of frames) {
        if (!provenance.has(id)) problems.push(`${key}/${id} : provenance absente`);
        if (!(Number.isFinite(duration) && duration > 0)) problems.push(`${key}/${id} : durée ${duration}`);
        if (!inside(frame, image.width, image.height)) { problems.push(`${key}/${id} : cadre hors de l’image`); continue; }
        const cut = detoured(id);
        if (cut === undefined) { problems.push(`${key}/${id} : absent de la table de découpe`); continue; }
        if (!cut) continue;
        const { transparent, opaque } = alphaRange(image, frame);
        if (!transparent) problems.push(`${key}/${id} : détouré sans pixel à alpha 0`);
        if (!opaque) problems.push(`${key}/${id} : détouré sans pixel opaque`);
    }
    for (const [name, tag] of Object.entries(tags ?? {})) {
        if (tag.frames.length === 0 || tag.frames.length !== tag.durations.length) problems.push(`${key}/${name} : cadres et durées dépareillés`);
        if (tag.durations.some(d => !(Number.isFinite(d) && d > 0))) problems.push(`${key}/${name} : durée de tag nulle ou invalide`);
        for (const id of tag.frames) if (!Object.hasOwn(sheet.frames, id)) problems.push(`${key}/${name} : cadre ${id} absent de l’atlas`);
    }
    return problems;
}

const json = (path: string): unknown => JSON.parse(readFileSync(path, 'utf8'));
const keys = readdirSync('public/assets').filter(f => f.endsWith('.webp')).map(f => f.slice(0, -5)).sort();
const provenance = (json('assets/provenance.json') as { assets: { id: string; atlas: string }[] }).assets;
const atlases = new Map<string, Atlas>();

beforeAll(async () => {
    const wasm = createRequire(import.meta.url).resolve('@jsquash/webp/codec/dec/webp_dec.wasm');
    await init(await WebAssembly.compile(readFileSync(wasm)));
    for (const key of keys) {
        const manifest = json(`assets/manifests/${key}.json`) as Manifest;
        const table = json(manifest.source) as Table;
        const file = readFileSync(`public/assets/${key}.webp`);
        const image = await decode(file.buffer.slice(file.byteOffset, file.byteOffset + file.byteLength));
        const cut = new Map(table.elements.map(e => [`sprite-${e.id}`, e.detoure ?? table.detoure]));
        atlases.set(key, {
            key, image, sheet: json(`public/assets/${key}.json`) as Sheet, tags: manifest.tags,
            detoured: id => cut.get(id),
            provenance: new Set(provenance.filter(p => p.atlas.replace(/\.[a-z]+$/, '') === `public/assets/${key}`).map(p => p.id))
        });
    }
});

describe('[E904] porte G3 : génération des atlas vérifiée sur les pixels livrés', () => {
    it('[E904] la porte G3 de la CI exécute cette vérification', () => {
        expect(classify('tests/unit/atlas-generation.test.ts', readFileSync('tests/unit/atlas-generation.test.ts', 'utf8'))).toBe('atlas');
    });
    it('[E904] chaque atlas livré a un JSON, un manifeste et au moins un cadre détouré vérifiable', () => {
        expect(keys.length).toBeGreaterThanOrEqual(19);
        const cutFrames = [...atlases.values()].flatMap(a => Object.keys(a.sheet.frames).filter(id => a.detoured(id)));
        expect(cutFrames.length).toBeGreaterThan(100);
    });
    for (const key of keys) {
        it(`[E876][E918][E904][E295][E297] atlas ${key} : cadres dans l’image, alpha réel, durées positives, provenance`, () => {
            const atlas = atlases.get(key);
            if (!atlas) throw new Error(`atlas non décodé : ${key}`);
            expect(atlasProblems(atlas)).toEqual([]);
        });
    }

    describe('contre-épreuves sur un atlas factice', () => {
        const fake = (patch: Partial<Atlas> = {}): Atlas => {
            const sheet: Sheet = { meta: { size: { w: 4, h: 2 } }, frames: {
                'sprite-a': { frame: { x: 0, y: 0, w: 2, h: 2 }, duration: 100 },
                'sprite-b': { frame: { x: 2, y: 0, w: 2, h: 2 }, duration: 100 }
            } };
            // Cadre a : un pixel transparent, trois opaques ; cadre b : de même.
            const data = new Uint8Array(4 * 2 * 4).fill(255);
            data[3] = 0; data[2 * 4 + 3] = 0;
            return { key: 'factice', sheet, image: { width: 4, height: 2, data }, detoured: () => true,
                provenance: new Set(['sprite-a', 'sprite-b']), tags: { 'a/idle': { frames: ['sprite-a', 'sprite-b'], durations: [100, 120] } }, ...patch };
        };
        it('[E904] l’atlas factice bien formé passe', () => { expect(atlasProblems(fake())).toEqual([]); });
        it('[E904][E295] un atlas sans alpha échoue sur chaque cadre détouré', () => {
            const opaque = { width: 4, height: 2, data: new Uint8Array(4 * 2 * 4).fill(255) };
            expect(atlasProblems(fake({ image: opaque }))).toEqual([
                'factice/sprite-a : détouré sans pixel à alpha 0', 'factice/sprite-b : détouré sans pixel à alpha 0'
            ]);
            const empty = { width: 4, height: 2, data: new Uint8Array(4 * 2 * 4) };
            expect(atlasProblems(fake({ image: empty }))).toEqual([
                'factice/sprite-a : détouré sans pixel opaque', 'factice/sprite-b : détouré sans pixel opaque'
            ]);
        });
        it('[E904][E297] un cadre qui sort de l’image échoue', () => {
            const atlas = fake();
            atlas.sheet.frames['sprite-b']!.frame.x = 3;
            expect(atlasProblems(atlas)).toEqual(['factice/sprite-b : cadre hors de l’image']);
        });
        it('[E904] une durée nulle, un tag sans durée ou un cadre sans provenance échouent', () => {
            const atlas = fake({ provenance: new Set(['sprite-a']), tags: { 'a/walk': { frames: ['sprite-a', 'sprite-c'], durations: [0, 100] } } });
            atlas.sheet.frames['sprite-a']!.duration = 0;
            expect(atlasProblems(atlas)).toEqual([
                'factice/sprite-a : durée 0', 'factice/sprite-b : provenance absente',
                'factice/a/walk : durée de tag nulle ou invalide', 'factice/a/walk : cadre sprite-c absent de l’atlas'
            ]);
        });
    });
});
