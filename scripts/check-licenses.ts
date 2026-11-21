// Licences des dépendances, lues dans package-lock.json : chaque paquet doit avoir une licence identifiée et
// compatible avec la redistribution du jeu sous MIT. Les paquets d'exécution (embarqués dans dist/) n'acceptent
// que des licences permissives ; les outils de développement acceptent en plus MPL-2.0 (réciprocité par fichier,
// jamais embarqués). Toute licence absente, inconnue ou à réciprocité forte (GPL, AGPL, LGPL, SSPL, CC BY-SA) échoue.
import { readFileSync } from 'node:fs';
import { checkDrawingLicenses } from '../packages/assets-pipeline/src/index.ts';

export const PERMISSIVE = ['MIT', 'ISC', 'Apache-2.0', 'BSD-2-Clause', 'BSD-3-Clause', '0BSD', 'BlueOak-1.0.0', 'CC0-1.0', 'Unlicense', 'Python-2.0', 'CC-BY-4.0'];
export const DEV_ONLY = ['MPL-2.0'];

interface Entry { name?: string; version?: string; license?: string; dev?: boolean; devOptional?: boolean; link?: boolean }

// Évalue une expression SPDX simple : « A OR B » accepte l'une, « A AND B » exige les deux.
export function accepted(expression: string, allowed: readonly string[]): boolean {
    const bare = expression.trim().replace(/^\((.*)\)$/, '$1').trim();
    if (/\sOR\s/.test(bare)) return bare.split(/\s+OR\s+/).some(part => accepted(part, allowed));
    if (/\sAND\s/.test(bare)) return bare.split(/\s+AND\s+/).every(part => accepted(part, allowed));
    return allowed.includes(bare);
}

export function licenseReport(packages: Record<string, Entry>): { errors: string[]; counts: Record<string, number> } {
    const errors: string[] = [];
    const counts: Record<string, number> = {};
    for (const [path, entry] of Object.entries(packages)) {
        if (!path.includes('node_modules/') || entry.link) continue;
        const label = `${path.slice(path.lastIndexOf('node_modules/') + 13)}@${entry.version ?? '?'}`;
        const runtime = !entry.dev && !entry.devOptional;
        if (!entry.license) { errors.push(`licence non identifiée : ${label}`); continue; }
        counts[entry.license] = (counts[entry.license] ?? 0) + 1;
        if (!accepted(entry.license, runtime ? PERMISSIVE : [...PERMISSIVE, ...DEV_ONLY])) {
            errors.push(`licence refusée pour un paquet ${runtime ? 'd’exécution' : 'de développement'} : ${label} (${entry.license})`);
        }
    }
    // Les workspaces sont nos propres paquets : leur licence est celle du dépôt.
    for (const [path, entry] of Object.entries(packages)) {
        if (path.startsWith('packages/') && entry.license !== 'MIT') errors.push(`workspace ${path} : licence MIT attendue`);
    }
    return { errors, counts };
}

if (import.meta.main) {
    const lock = JSON.parse(readFileSync('package-lock.json', 'utf8')) as { packages: Record<string, Entry> };
    const { errors, counts } = licenseReport(lock.packages);
    const total = Object.values(counts).reduce((a, b) => a + b, 0);
    console.log(`Licences : ${total} paquets — ${Object.entries(counts).sort((a, b) => b[1] - a[1]).map(([l, n]) => `${l} ${n}`).join(', ')}`);
    const drawingErrors = checkDrawingLicenses(process.cwd());
    if (drawingErrors.length === 0) console.log('Licences des dessins : conformes');
    const allErrors = [...errors, ...drawingErrors];
    if (allErrors.length > 0) { console.error(allErrors.join('\n')); process.exit(1); }
}
