// SBOM CycloneDX 1.5 (JSON) des dépendances d'exécution, directes et transitives, tiré de package-lock.json.
// `npm sbom` oublie les dépendances des workspaces (ajv et son arbre) : le SBOM est donc construit ici, de façon
// déterministe (ni horodatage ni numéro de série aléatoire), pour que la CI compare le fichier versionné
// dans sbom/ à celui qu'elle régénère.
//   node scripts/sbom.ts           écrit sbom/pestouille-rpg.cdx.json
//   node scripts/sbom.ts --check   échoue si le fichier versionné n'est plus à jour ou n'est pas valide
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { dirname } from 'node:path';

export const SBOM_PATH = 'sbom/pestouille-rpg.cdx.json';

interface LockEntry {
    name?: string; version?: string; license?: string; dev?: boolean; devOptional?: boolean; link?: boolean;
    resolved?: string; integrity?: string; dependencies?: Record<string, string>; optionalDependencies?: Record<string, string>;
}
export interface Lock { name: string; version: string; packages: Record<string, LockEntry> }
interface Component {
    type: 'library'; 'bom-ref': string; name: string; version: string; scope: 'required'; purl: string;
    licenses: { license: { id: string } }[] | { expression: string }[]; hashes?: { alg: 'SHA-512'; content: string }[];
}
export interface Bom {
    bomFormat: 'CycloneDX'; specVersion: string; version: number;
    metadata: { component: { type: string; 'bom-ref': string; name: string; version: string } };
    components: Component[]; dependencies: { ref: string; dependsOn: string[] }[];
}

const nameOf = (path: string, entry: LockEntry): string => entry.name ?? path.slice(path.lastIndexOf('node_modules/') + 13);
const purl = (name: string, version: string): string => `pkg:npm/${name.replace(/^@/, '%40')}@${version}`;
const licenses = (license: string): Component['licenses'] =>
    /\s(?:OR|AND)\s|[()]/.test(license) ? [{ expression: license }] : [{ license: { id: license } }];

// Résout un nom de dépendance comme Node : node_modules le plus proche en remontant depuis le paquet.
function resolve(lock: Lock, from: string, dep: string): string | undefined {
    let base = from;
    for (;;) {
        const candidate = `${base ? `${base}/` : ''}node_modules/${dep}`;
        if (lock.packages[candidate]) return candidate;
        if (!base) return undefined;
        const cut = base.lastIndexOf('/node_modules/');
        base = cut < 0 ? '' : base.slice(0, cut);
    }
}

export function buildSbom(lock: Lock): Bom {
    const target = (path: string): string => {
        const entry = lock.packages[path];
        return entry?.link === true ? (entry.resolved ?? path) : path;
    };
    const ref = (path: string): string => {
        const entry = lock.packages[path] ?? {};
        return path === '' ? `${lock.name}@${lock.version}` : `${nameOf(path, entry)}@${entry.version ?? '0.0.0'}`;
    };
    // Parcours depuis la racine : seulement les dépendances d'exécution (jamais devDependencies).
    const seen = new Map<string, string[]>();
    const queue = [''];
    while (queue.length > 0) {
        const path = queue.shift()!;
        if (seen.has(path)) continue;
        const entry = lock.packages[path];
        if (!entry) throw new Error(`package-lock : entrée absente pour « ${path} »`);
        const deps = Object.keys({ ...entry.dependencies, ...entry.optionalDependencies }).flatMap(dep => {
            const found = resolve(lock, path, dep);
            if (!found) {
                if (entry.optionalDependencies?.[dep] !== undefined) return [];
                throw new Error(`package-lock : ${dep} introuvable depuis « ${path || 'racine'} »`);
            }
            return [target(found)];
        });
        seen.set(path, deps);
        queue.push(...deps);
    }
    const linkedName = (path: string): string => {
        const link = Object.entries(lock.packages).find(([, e]) => e.link && e.resolved === path);
        return link ? nameOf(link[0], {}) : nameOf(path, lock.packages[path] ?? {});
    };
    const refOf = (path: string): string => path === '' ? ref('') : `${linkedName(path)}@${lock.packages[path]?.version ?? '0.0.0'}`;
    const components = [...seen.keys()].filter(path => path !== '').map((path): Component => {
        const entry = lock.packages[path]!;
        const name = linkedName(path);
        const version = entry.version ?? '0.0.0';
        if (!entry.license) throw new Error(`licence non identifiée : ${name}@${version}`);
        const sha512 = entry.integrity?.startsWith('sha512-') ? Buffer.from(entry.integrity.slice(7), 'base64').toString('hex') : undefined;
        return { type: 'library', 'bom-ref': refOf(path), name, version, scope: 'required', purl: purl(name, version),
            licenses: licenses(entry.license), ...sha512 ? { hashes: [{ alg: 'SHA-512' as const, content: sha512 }] } : {} };
    }).sort((a, b) => a['bom-ref'].localeCompare(b['bom-ref']));
    const dependencies = [...seen.entries()].map(([path, deps]) => ({ ref: refOf(path), dependsOn: [...new Set(deps.map(refOf))].sort() }))
        .sort((a, b) => a.ref.localeCompare(b.ref));
    return {
        bomFormat: 'CycloneDX', specVersion: '1.5', version: 1,
        metadata: { component: { type: 'application', 'bom-ref': ref(''), name: lock.name, version: lock.version } },
        components, dependencies
    };
}

// Contrôle de forme : ce que la CI exige d'un SBOM avant de l'accepter.
export function sbomErrors(bom: unknown): string[] {
    const errors: string[] = [];
    type Loose = Omit<Partial<Bom>, 'components' | 'metadata'> & {
        metadata?: { component?: { name?: string } }; components?: (Partial<Component> | null)[];
    };
    const b = bom as Loose | null;
    if (!b || typeof b !== 'object') return ['le SBOM n’est pas un objet JSON'];
    if (b.bomFormat !== 'CycloneDX') errors.push('bomFormat doit valoir CycloneDX');
    if (!/^1\.[4-6]$/.test(String(b.specVersion))) errors.push('specVersion CycloneDX 1.4 à 1.6 attendue');
    if (!b.metadata?.component?.name) errors.push('metadata.component.name manquant');
    if (!Array.isArray(b.components) || b.components.length === 0) return [...errors, 'aucun composant'];
    const refs = new Set<string>();
    for (const c of b.components) {
        const label = `${c?.name ?? '?'}@${c?.version ?? '?'}`;
        if (!c?.name || !c.version) errors.push(`composant sans nom ou version : ${label}`);
        if (!c?.purl?.startsWith('pkg:npm/') || !c.purl.endsWith(`@${c.version ?? ''}`)) errors.push(`purl invalide : ${label}`);
        if (!Array.isArray(c?.licenses) || c.licenses.length === 0) errors.push(`licence absente : ${label}`);
        const ref = c?.['bom-ref'] ?? label;
        if (refs.has(ref)) errors.push(`bom-ref en double : ${ref}`);
        refs.add(ref);
    }
    for (const d of b.dependencies ?? []) {
        for (const r of d.dependsOn) if (!refs.has(r)) errors.push(`dépendance vers un composant absent : ${d.ref} → ${r}`);
    }
    return errors;
}

export const serialize = (bom: Bom): string => `${JSON.stringify(bom, null, 2)}\n`;

if (import.meta.main) {
    const lock = JSON.parse(readFileSync('package-lock.json', 'utf8')) as Lock;
    const bom = buildSbom(lock);
    const fresh = serialize(bom);
    const errors = sbomErrors(JSON.parse(fresh) as unknown);
    if (errors.length > 0) { console.error(errors.join('\n')); process.exit(1); }
    if (process.argv.includes('--check')) {
        let current = '';
        try { current = readFileSync(SBOM_PATH, 'utf8'); } catch { /* absent : signalé ci-dessous */ }
        if (current !== fresh) {
            console.error(`${SBOM_PATH} n'est plus à jour avec package-lock.json : lancer « npm run sbom » et versionner le résultat.`);
            process.exit(1);
        }
        console.log(`SBOM à jour : ${bom.components.length} composants d'exécution.`);
    } else {
        mkdirSync(dirname(SBOM_PATH), { recursive: true });
        writeFileSync(SBOM_PATH, fresh);
        console.log(`${SBOM_PATH} : ${bom.components.length} composants d'exécution.`);
    }
}
