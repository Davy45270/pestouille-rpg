import { createHash } from 'node:crypto';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { pngAlpha } from './assets-png.ts';

interface Listed { fichier: string; sha256: string; octets: number; licence: string[]; status?: string }
interface Provenance { id: string; atlas: string; origine: string; licence: string; element?: string; status?: string }
interface Rect { x: number; y: number; w: number; h: number }
interface Sheet { frames: Record<string, { frame: Rect; duration: number }>; meta: { size: { w: number; h: number } } }
interface Variant { atlas?: string; echelle?: number; miroir?: string }
interface Table {
    planche: string; status?: string;
    detoure: boolean; modele?: string; seuil_alpha?: number; variantes?: Record<string, Variant>;
    animations?: Record<string, { frames: string[] }>; elements: { id: string; ancre?: string; detoure?: boolean; livre?: false }[];
}
interface Manifest {
    palette?: string; status?: string;
    schemaVersion: number; id: string; source: string; atlas: string; frames: string; license?: string;
    pixelScale: number; pivot?: { x: number; y: number }; directions: string[]; animations: string[];
    cadres: string[]; tags?: Record<string, { frames: string[]; durations: number[] }>;
    variantes?: Record<string, Variant>;
}
export interface Budget { totalWebpOctets: number; maxWebpOctets: Record<string, number> }
type Checks = Record<'empreintes' | 'licences' | 'manifestes' | 'tags' | 'cadres' | 'alpha' | 'provenance' | 'budget', string[]>;

const publicPath = 'public/assets';
const exportPath = 'assets/export';
const drawingLicense = 'CC-BY-SA-4.0';
const stableName = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const villagePng = (key: string): boolean => /^cartes\/(?:tuiles-village|personnages-village|village\/[a-z0-9]+(?:-[a-z0-9]+)*)$/.test(key);
const validStatus = (status: string | undefined): boolean => status === 'provisoire' || status === 'final';
// Les PNG natifs du village et leurs références ont chacun leur empreinte.
const remap = (path: string): string => path.startsWith(publicPath + '/') && path !== `${publicPath}/cartes/tuiles.png`
    && !path.includes('/redessine/') && path.endsWith('.png') && !villagePng(path.slice(publicPath.length + 1, -4))
    ? path.replace(publicPath, exportPath) : path;

const files = (root: string, dir: string): string[] => readdirSync(join(root, dir), { withFileTypes: true })
    .flatMap(entry => entry.isDirectory() ? files(root, `${dir}/${entry.name}`) : [`${dir}/${entry.name}`]);

export function budgetProblems(weights: Record<string, number>, budget: Budget): string[] {
    const issues: string[] = [];
    for (const [file, weight] of Object.entries(weights)) {
        const limit = budget.maxWebpOctets[file];
        if (limit === undefined || !Number.isFinite(limit)) issues.push(`${file} : plafond absent du budget WebP`);
        else if (weight > limit) issues.push(`${file} : ${weight} octets, plafond ${limit}`);
    }
    const total = Object.values(weights).reduce((sum, size) => sum + size, 0);
    if (!Number.isFinite(budget.totalWebpOctets) || total > budget.totalWebpOctets) issues.push(`Total WebP : ${total} octets, plafond ${budget.totalWebpOctets}`);
    return issues;
}

function bounds(rect: Rect, w: number, h: number): boolean {
    const { x, y, w: width, h: height } = rect;
    return [x, y, width, height].every(Number.isInteger) && x >= 0 && y >= 0 && width > 0 && height > 0 && x + width <= w && y + height <= h;
}

function alphaIn(rect: Rect, image: ReturnType<typeof pngAlpha>, opaqueMin: number): boolean {
    let transparent = false, opaque = false;
    for (let y = rect.y; y < rect.y + rect.h; y++) {
        const start = y * image.width + rect.x;
        const row = image.alpha.subarray(start, start + rect.w);
        transparent ||= row.includes(0);
        opaque ||= row.some(alpha => alpha >= opaqueMin);
        if (transparent && opaque) return true;
    }
    return false;
}

function webpDimensions(file: Buffer): { w: number; h: number } {
    if (file.length < 25 || file.toString('ascii', 0, 4) !== 'RIFF' || file.toString('ascii', 8, 16) !== 'WEBPVP8L' || file[20] !== 47) {
        throw new Error('WebP VP8L (sans perte ou quasi sans perte) attendu');
    }
    const bits = file.readUInt32LE(21);
    if ((bits & (1 << 28)) === 0) throw new Error('Atlas WebP sans alpha');
    return { w: (bits & 0x3fff) + 1, h: ((bits >> 14) & 0x3fff) + 1 };
}

function manifestProblems(m: Manifest, key: string): boolean {
    const png = villagePng(key);
    return (!png && !stableName.test(key)) || m.schemaVersion !== 1 || m.id !== `pestouille.${key}` || m.source !== `assets/source/${key}.decoupe.json`
        || m.atlas !== `${publicPath}/${key}.${png ? 'png' : 'webp'}` || m.frames !== `${publicPath}/${key}.json`
        || !Number.isFinite(m.pixelScale) || m.pixelScale <= 0 || m.pivot?.x !== 0.5 || ![0.5, 1].includes(m.pivot.y)
        || !Array.isArray(m.directions) || m.directions.some(d => !['north', 'south', 'east', 'west'].includes(d))
        || !Array.isArray(m.animations) || !Array.isArray(m.cadres) || m.license !== drawingLicense;
}

function verifierTags(m: Manifest, sheet: Sheet, animations: NonNullable<Table['animations']>, key: string, errors: Checks): void {
    const tags = Object.keys(m.tags ?? {}).sort();
    if (JSON.stringify(tags) !== JSON.stringify([...m.animations].sort()) ||
        JSON.stringify(tags) !== JSON.stringify(Object.keys(animations).sort()) ||
        (key.endsWith('-heros') || key === 'p02-pestouille') && tags.length === 0) {
        errors.tags.push(`${key} : liste des tags incomplète`);
    }
    for (const [name, tag] of Object.entries(m.tags ?? {})) if (!tag.frames.length || tag.frames.length !== tag.durations.length
        || tag.frames.some(id => !Object.hasOwn(sheet.frames, id)) || tag.durations.some(d => !Number.isFinite(d) || d <= 0) ||
        JSON.stringify(tag.frames) !== JSON.stringify(animations[name]?.frames.map(id => `sprite-${id}`))) {
        errors.tags.push(`${key}/${name} : cadre ou durée invalide`);
    }
}

export function checkDrawingLicenses(root: string): string[] {
    const errors: string[] = [];
    const json = (path: string): unknown => JSON.parse(readFileSync(join(root, path), 'utf8'));
    const requireLicense = (path: string, value: unknown): void => {
        if (value !== drawingLicense) errors.push(`${path} : licence ${drawingLicense} requise`);
    };
    const requireFileLicense = (path: string, field: 'licence' | 'license'): void => {
        try {
            requireLicense(path, (json(path) as Record<string, unknown>)[field]);
        } catch (error) {
            errors.push(`${path} : ${String(error)}`);
        }
    };
    const tables = files(root, 'assets').filter(path => /(?:^|[/.])decoupe\.json$/.test(path));
    for (const path of tables) requireFileLicense(path, 'licence');

    const manifests = [
        ...files(root, 'assets/manifests').filter(path => path.endsWith('.json')),
        ...files(root, exportPath).filter(path => path.endsWith('.manifest.json')),
    ];
    for (const path of manifests) requireFileLicense(path, 'license');

    for (const entry of (json('assets/provenance.json') as { assets: Provenance[] }).assets) {
        requireLicense(`assets/provenance.json (${entry.atlas}/${entry.id})`, entry.licence);
    }
    for (const entry of (json('assets/liste-assets.json') as { assets: Listed[] }).assets) {
        const license = Array.isArray(entry.licence) && entry.licence.length === 1 ? entry.licence[0] : undefined;
        requireLicense(`assets/liste-assets.json (${entry.fichier})`, license);
    }
    return errors;
}

export function checkAssets(root: string): Checks {
    const errors: Checks = { empreintes: [], licences: checkDrawingLicenses(root), manifestes: [], tags: [], cadres: [], alpha: [], provenance: [], budget: [] };
    const json = (path: string): unknown => JSON.parse(readFileSync(join(root, path), 'utf8'));
    const listed = (json('assets/liste-assets.json') as { assets: Listed[] }).assets;
    const provenance = (json('assets/provenance.json') as { assets: Provenance[] }).assets;
    const standalone = new Map(provenance.flatMap(entry => entry.element ? [[entry.element, entry]] as const : []));
    const locked = new Set<string>();
    const weights: Record<string, number> = {};
    for (const entry of listed) {
        const path = remap(entry.fichier);
        if (locked.has(path)) errors.empreintes.push(`${path} : doublon dans la liste livrée`);
        locked.add(path);
        if (path.startsWith(`${publicPath}/redessine/`)) {
            const source = standalone.get(path);
            if (!validStatus(entry.status) || !validStatus(source?.status) || entry.status === 'final' && source?.status !== 'final') {
                errors.manifestes.push(`${path} : statut incompatible avec la source`);
            }
        }
        try {
            const file = readFileSync(join(root, path));
            if (entry.octets !== file.length || entry.sha256 !== createHash('sha256').update(file).digest('hex')) errors.empreintes.push(`${path} : empreinte ou taille modifiée`);
            if (path.endsWith('.webp')) weights[path.slice(publicPath.length + 1)] = file.length;
        } catch { errors.empreintes.push(`${path} : fichier de la liste livré absent`); }
    }
    for (const path of [...files(root, publicPath), ...files(root, exportPath)]) {
        if (!locked.has(path)) errors.empreintes.push(`${path} : fichier absent de la liste livrée`);
    }
    errors.budget = budgetProblems(weights, json('assets-budget.json') as Budget);
    const manifests = files(root, 'assets/manifests').filter(path => path.endsWith('.json'));
    for (const path of locked) if (path.startsWith(exportPath + '/') && path.endsWith('.png') && !manifests.includes(`assets/manifests/${path.slice(exportPath.length + 1, -4)}.json`)) {
        errors.manifestes.push(`${path} : manifeste absent`);
    }

    for (const path of manifests) {
        const key = path.slice('assets/manifests/'.length, -5);
        try {
            const m = json(path) as Manifest;
            if (manifestProblems(m, key)) errors.manifestes.push(`${path} : contrat du manifeste incomplet`);
            const sheet = json(m.frames) as Sheet;
            const table = json(m.source) as Table;
            const reference = json(`${exportPath}/${key}.manifest.json`) as Manifest;
            const refSheet = json(`${exportPath}/${key}.json`) as Sheet;
            const communs = Object.keys(m).filter(cle => !['tags', 'animations', 'cadres'].includes(cle)) as (keyof Manifest)[];
            if (communs.some(cle => JSON.stringify(reference[cle]) !== JSON.stringify(m[cle])) || manifestProblems(reference, key)) {
                errors.manifestes.push(`${key} : attributs communs des manifestes incohérents`);
            }
            const frames = Object.entries(sheet.frames);
            const { w, h } = sheet.meta.size;
            if (!m.palette || m.palette !== table.planche) errors.manifestes.push(`${key} : palette de la planche attendue`);
            if (!validStatus(m.status) || !validStatus(table.status) || m.status === 'final' && table.status !== 'final') {
                errors.manifestes.push(`${key} : statut incompatible avec la source`);
            }
            const pivotY = table.elements.filter(entry => entry.ancre === 'bas').length * 2 >= table.elements.length ? 1 : 0.5;
            if (m.pivot?.y !== pivotY) errors.manifestes.push(`${key} : pivot incohérent avec les ancrages de découpe`);
            if (table.elements.some(entry => !stableName.test(entry.id))
                || new Set(table.elements.map(entry => entry.id)).size !== table.elements.length
                || frames.some(([id]) => !id.startsWith('sprite-') || !stableName.test(id.slice(7)))) {
                errors.manifestes.push(`${key} : noms de cadres instables ou dupliqués`);
            }
            const source = new Map(table.elements.map(entry => [`sprite-${entry.id}`, entry]));
            if (JSON.stringify(m.variantes) !== JSON.stringify(table.variantes)
                || (m.variantes && JSON.stringify(Object.keys(m.variantes).sort()) !== JSON.stringify([...m.directions].sort()))) {
                errors.manifestes.push(`${key} : variantes directionnelles incohérentes`);
            }
            if (table.variantes || table.modele === 'noir-jpeg' || table.modele === 'alpha') {
                const poses = ['idle', 'walk', 'attack', 'hurt', 'breath', 'victory']
                    .flatMap(name => m.tags?.[`pestouille/${name}`]?.frames ?? []);
                if (m.pivot?.x !== 0.5 || m.pivot.y !== 1 ||
                    poses.some(id => source.get(id)?.ancre !== 'bas')) {
                    errors.manifestes.push(`${key} : pivot bas constant requis pour les cadres animés`);
                }
            }
            const livres = [...source].filter(([, e]) => e.livre !== false).map(([id]) => id).sort();
            const refs = [...source.keys()].sort();
            const refIds = Object.keys(refSheet.frames).sort();
            if (JSON.stringify(refIds) !== JSON.stringify(refs) || JSON.stringify(refIds) !== JSON.stringify([...reference.cadres].sort())) {
                errors.provenance.push(`${key} : les cadres de référence doivent couvrir toutes les découpes`);
            }
            const ids = Object.keys(sheet.frames).sort();
            if (JSON.stringify(ids) !== JSON.stringify([...m.cadres].sort())) errors.manifestes.push(`${key} : liste des cadres incohérente`);
            if (JSON.stringify(ids) !== JSON.stringify(livres)) {
                errors.provenance.push(`${key} : les cadres livrés doivent couvrir exactement les découpes livrables`);
            }
            const animationsSource = table.animations ?? {};
            const animationsLivrees = Object.fromEntries(Object.entries(animationsSource).filter(([, tag]) =>
                tag.frames.some(id => source.get(`sprite-${id}`)?.livre !== false)));
            verifierTags(m, sheet, animationsLivrees, key, errors);
            if (livres.length === refs.length) {
                if (JSON.stringify(m) !== JSON.stringify(reference) || JSON.stringify(sheet) !== JSON.stringify(refSheet)) {
                    errors.manifestes.push(`${key} : la référence et la livraison devraient avoir les mêmes métadonnées`);
                }
            } else {
                verifierTags(reference, refSheet, animationsSource, `${key} (référence)`, errors);
            }
            let image: ReturnType<typeof pngAlpha> | undefined;
            try { image = pngAlpha(readFileSync(join(root, exportPath, `${key}.png`)), key === 'cartes/tuiles-village'); }
            catch (error) { errors.alpha.push(`${key}.png : ${String(error)}`); }
            try {
                const delivered = readFileSync(join(root, m.atlas));
                if (villagePng(key)) {
                    if (!delivered.equals(readFileSync(join(root, exportPath, `${key}.png`)))) {
                        errors.empreintes.push(`${m.atlas} : PNG différent de la référence`);
                    }
                } else {
                    const dimensions = webpDimensions(delivered);
                    if (dimensions.w !== w || dimensions.h !== h) errors.cadres.push(`${key}.webp : dimensions différentes du JSON`);
                }
            } catch (error) { errors.alpha.push(`${m.atlas} : ${String(error)}`); }
            const refSize = refSheet.meta.size;
            if (image && (image.width !== refSize.w || image.height !== refSize.h)) errors.cadres.push(`${key}.png : dimensions différentes du JSON de référence`);
            const origins = new Map(provenance.filter(entry => entry.atlas === `${publicPath}/${key}.png`).map(entry => [entry.id, entry]));
            for (const [id, frame] of frames) {
                if (!origins.has(id) || !source.has(id)) errors.provenance.push(`${key}/${id} : provenance ou découpe absente`);
                if (!bounds(frame.frame, w, h)) errors.cadres.push(`${key}/${id} : cadre hors atlas`);
                if (!(frame.duration > 0)) errors.tags.push(`${key}/${id} : durée de cadre invalide`);
            }
            const opaqueMin = table.modele === 'alpha' && table.seuil_alpha === undefined ? 242 : 255;
            for (const [id, frame] of Object.entries(refSheet.frames)) {
                if (!Object.hasOwn(sheet.frames, id) && (!origins.has(id) || !source.has(id))) {
                    errors.provenance.push(`${key}/${id} : provenance ou découpe absente`);
                }
                if (!bounds(frame.frame, refSize.w, refSize.h)) errors.cadres.push(`${key}/${id} : cadre hors atlas de référence`);
                else if (image && (source.get(id)?.detoure ?? table.detoure) && !alphaIn(frame.frame, image, opaqueMin)) {
                    errors.alpha.push(`${key}/${id} : pixels transparents et opaques attendus`);
                }
                if (!(frame.duration > 0)) errors.tags.push(`${key}/${id} : durée de cadre de référence invalide`);
            }
        } catch (error) { errors.manifestes.push(`${path} : ${String(error)}`); }
    }
    return errors;
}
