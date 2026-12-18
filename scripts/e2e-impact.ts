// Sélection des e2e touchés par un changement : la CI ne rejoue que les specs concernés.
// Portage de scripts/e2e-impact.js d'Opencade (mêmes niveaux, même sortie pour l'étape suivante).
//
//   node scripts/e2e-impact.ts --base <rev> [--head <rev>]      diff depuis la base commune, rapport lisible
//   node scripts/e2e-impact.ts --files a.ts b.ts                 même chose depuis une liste explicite
//   node scripts/e2e-impact.ts --event <évènement Woodpecker> [--prev <sha>] [--base <rev>] --out <fichier>
//       base choisie selon l'évènement (voir baseCi), puis level/specs/count/source écrits dans <fichier>.
//
// Niveaux, du plus léger :
//   H   push d'une fusion dont l'arbre est celui de la tête de PR fusionnée : les e2e de la PR valent pour ce commit
//       (aucun navigateur) ; publier-opencade.py vérifie que le pipeline de cette PR est vert avant d'accepter.
//   N0  rien que les e2e exercent : documentation, tests Vitest.
//   N1  un spec, ou un fichier d'une zone de ZONES : ces specs + LIGHT_SPECS.
//   N2  une aide e2e partagée : les specs qui l'importent + LIGHT_SPECS.
//   N3  dépendances, configuration, CI, fichier non classé, ou pas de base : smoke (LIGHT_SPECS).
// Les specs de Pestouille passent par la page (elles n'importent pas les sources du jeu) : le graphe des imports ne les
// rattache pas à leur code. ZONES est la table explicite « fichiers → specs qui les exercent par la page ».
import { execFileSync } from 'node:child_process';
import { appendFileSync, existsSync, readdirSync, readFileSync } from 'node:fs';
import { join, normalize } from 'node:path';
import process from 'node:process';
import { fileURLToPath } from 'node:url';

export const E2E_DIR = 'tests/e2e';

/** Zones du jeu exercées par la page : motif de chemin → specs (noms sans .spec.ts). Un fichier y est rattaché s'il
 * correspond à au moins un motif ; plusieurs zones s'additionnent. */
export const ZONES: [RegExp, string[]][] = [
    // Village : projection, zoom et centrage du locuteur (renderer-phaser/src/village.ts), carte et table des tuiles.
    // Pas camera-stable (5 min, 60 tests, mesuré le 28/11) : il juge la caméra d'exploration de view.ts sur 15 rejeux de
    // tous les lieux ; le centrage du locuteur est jugé par tuiles-locuteurs.
    [/^(packages\/renderer-phaser\/src\/village\.ts|content\/tiled\/village\.json|content\/maps\/village_lucioles\/.*|assets\/cartes\/tuiles-village\.json)$/,
        ['village-v2', 'tuiles-locuteurs', 'tuiles-doigt', 'tuiles-pixel', 'tuiles-tailles', 'tuiles-emprises',
            'bandeau-lieu', 'carte-plein-ecran', 'doigt']],
    // Éditeur de cartes (pilote.html) et cartes éditées.
    [/^(pilote\.html|apps\/web\/pilote\.(ts|css)|apps\/web\/pilote-cartes\.json|apps\/web\/carte-(import|url)\.ts)$/,
        ['editeur-cartes', 'editeur-export-import', 'carte-editee-murs', 'carte-editee-sauvegarde']],
    // Choix du doyen et résolution des branches. Le dialogue contient aussi la réplique d’Églantine.
    [/^(packages\/content\/src\/game-data\.ts|content\/(scenes|dialogues)\/first_flame\.json)$/, ['choix-dialogue']],
    // Portraits et miniatures, réplique d’Églantine et calcul des PV maximaux des héros.
    [/^(packages\/renderer-phaser\/src\/sprites\.ts|content\/dialogues\/first_flame\.json|packages\/characters\/src\/progression\.ts)$/,
        ['personnages-et-jauges']],
    [/^apps\/web\/mise-a-jour\.ts$/, ['mise-a-jour', 'hors-ligne']],
    [/^apps\/web\/manette\.ts$/, ['manette']],
    [/^apps\/web\/options\.ts$/, ['options', 'accessibilite']],
    [/^apps\/web\/(police\.ts|polices\/.*)$/, ['police-embarquee', 'accessibilite']],
    [/^packages\/renderer-phaser\/src\/souffle\.ts$/, ['souffle-impact', 'expressions-et-souffle']],
    [/^apps\/web\/(gestes|scene-gestes)\.ts$/, ['scene-gestes', 'doigt', 'tuiles-doigt']],
];
/** Specs smoke (deux au plus), joués seuls en N3 et ajoutés aux sélections N1 et N2. */
export const LIGHT_SPECS = ['parcours'];
const DOCS = /(\.md$|^docs\/|^LICENSES?\/|^LICENSE$|^NOTICE\.md$)/;
/** Tests Vitest : sans effet sur les e2e, sauf si un spec les importe. */
const VITEST = /^tests\/(unit|ci|integration)\//;
const SPEC_ARG = /^tests\/e2e\/[A-Za-z0-9._-]+\.spec\.ts$/;
const LEVELS = ['H', 'N0', 'N1', 'N2', 'N3'];
const EXTENSIONS = ['', '.ts', '.js', '.mjs', '.json', '/index.ts'];

export interface Raison { file: string; level: string; why: string; specs: string[] }
export interface Selection { level: string; specs: string[]; reasons: Raison[]; source?: string }

const specPath = (name: string): string => `${E2E_DIR}/${name}.spec.ts`;
const sansExt = (f: string): string => f.replace(/\.spec\.ts$|\.d\.ts$|\.(ts|js|mjs)$/, '');

/** Fichiers du dépôt importés par chaque fichier .ts de tests/e2e (relatifs résolus, `@pestouille/x` = packages/x/). */
export function importsE2e(root: string): Map<string, string[]> {
    const dir = join(root, E2E_DIR);
    const out = new Map<string, string[]>();
    for (const f of readdirSync(dir).filter(n => /\.(ts|js)$/.test(n))) {
        const cibles: string[] = [];
        for (const m of readFileSync(join(dir, f), 'utf8').matchAll(/(?:from|import)\s*\(?\s*'([^']+)'/g)) {
            const spec = m[1] ?? '';
            if (spec.startsWith('.')) {
                const base = normalize(join(E2E_DIR, spec));
                const trouve = EXTENSIONS.map(e => base + e).find(c => existsSync(join(root, c)) && !c.endsWith('/'));
                if (trouve) cibles.push(trouve);
            } else if (spec.startsWith('@pestouille/')) cibles.push(`packages/${spec.slice(12).split('/')[0]}/`);
        }
        out.set(`${E2E_DIR}/${f}`, cibles);
    }
    return out;
}

/** Specs (noms) qui atteignent `path` par leurs imports, au travers des aides de tests/e2e. */
export function importeurs(path: string, imports: Map<string, string[]>): string[] {
    const touche = (cibles: string[]): boolean => cibles.some(c => c === path || (c.endsWith('/') && path.startsWith(c)));
    const vus = new Set<string>();
    const todo = [...imports.keys()].filter(f => touche(imports.get(f) ?? []));
    while (todo.length) {
        const f = todo.pop() as string;
        if (vus.has(f)) continue;
        vus.add(f);
        for (const [g, l] of imports) if (l.includes(f) && !vus.has(g)) todo.push(g);
    }
    return [...vus].filter(f => f.endsWith('.spec.ts')).map(f => sansExt(f.slice(E2E_DIR.length + 1))).sort();
}

/** Classe un chemin changé : { level, why, specs }. */
export function classify(path: string, imports: Map<string, string[]>): Raison {
    const r = (level: string, why: string, specs: string[] = []): Raison => ({ file: path, level, why, specs });
    const e2e = path.startsWith(`${E2E_DIR}/`) ? path.slice(E2E_DIR.length + 1) : null;
    if (e2e !== null) {
        const snap = /^([^/]+)\.spec\.ts-snapshots\//.exec(e2e);
        if (snap) return r('N1', 'référence de capture du spec', [snap[1] ?? '']);
        if (e2e.includes('/')) return r('N3', 'fichier de tests/e2e non classé');
        if (e2e.endsWith('.spec.ts')) return r('N1', 'spec modifié', [sansExt(e2e)]);
        const users = importeurs(path, imports);
        if (users.length) return r('N2', `aide e2e partagée (${users.length} specs)`, users);
        return r('N3', 'fichier de tests/e2e qu’aucun spec n’importe (lu à l’exécution ?)');
    }
    const users = importeurs(path, imports);
    const zones = ZONES.filter(([motif]) => motif.test(path)).flatMap(([, specs]) => specs);
    if (zones.length || (users.length && VITEST.test(path))) {
        return r('N1', zones.length ? 'zone de la table ZONES' : 'importé par un spec', [...new Set([...zones, ...users])]);
    }
    if (DOCS.test(path)) return r('N0', 'documentation');
    if (VITEST.test(path)) return r('N0', 'test Vitest');
    return r('N3', users.length ? `source importée par ${users.length} spec(s) hors zone` : 'fichier non classé (ou dépendances, configuration, CI)');
}

/** Sélection pour une liste de fichiers changés, ou null (pas de base utilisable) pour le smoke N3. */
export function select(files: string[] | null, root: string): Selection {
    const allSpecs = readdirSync(join(root, E2E_DIR)).filter(f => f.endsWith('.spec.ts')).map(sansExt);
    const imports = importsE2e(root);
    const reasons = files === null ? [{ file: '(base absente)', level: 'N3', why: 'pas de base de comparaison', specs: [] }]
        : files.map(f => classify(f, imports));
    const level = reasons.reduce((top, x) => LEVELS.indexOf(x.level) > LEVELS.indexOf(top) ? x.level : top, 'N0');
    const specs = new Set(level === 'N3' ? [] : reasons.flatMap(x => x.specs).filter(s => allSpecs.includes(s)));
    if (level !== 'N0') for (const s of LIGHT_SPECS) specs.add(s);
    const missing = [...specs].filter(s => !allSpecs.includes(s));
    if (missing.length) throw new Error(`specs absents de ${E2E_DIR} : ${missing.join(', ')}`);
    return { level, specs: [...specs].sort().map(specPath), reasons };
}

/** Liste explicite (pipeline manuel, variable E2E_SPECS) : chaque entrée doit être un spec existant. */
export function manual(text: string, root: string): Selection {
    const list = text.split(/[\s,]+/).filter(Boolean);
    if (!list.length) throw new Error('sélection manuelle vide');
    const bad = list.filter(s => !SPEC_ARG.test(s) || !existsSync(join(root, s)));
    if (bad.length) throw new Error(`specs refusés : ${bad.join(' ')}`);
    return { level: 'manuel', specs: [...new Set(list)].sort(), reasons: [] };
}

type Git = (...a: string[]) => string;
const gitDe = (root: string): Git => (...a) => execFileSync('git', a, { cwd: root, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim();
const essai = (f: () => string): string | null => { try { return f(); } catch { return null; } };

/** Chemins changés depuis la base commune de base et head, ou null quand la base est absente, nulle ou inconnue. */
export function changedFiles(base: string | null | undefined, head: string, root: string): string[] | null {
    if (!base || /^0+$/.test(base)) return null;
    const git = gitDe(root);
    try {
        git('cat-file', '-e', `${base}^{commit}`);
        const from = git('merge-base', base, head);
        return execFileSync('git', ['diff', '--name-only', '--no-renames', '-z', from, head], {
            cwd: root, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore']
        }).split('\0').filter(Boolean);
    } catch {
        return null;
    }
}

/** Fusion de PR dont l'arbre est celui de la tête fusionnée (second parent) : le sha de cette tête, sinon null. */
export function teteHeritee(root: string, head = 'HEAD'): string | null {
    const git = gitDe(root);
    const p2 = essai(() => git('rev-parse', '-q', '--verify', `${head}^2^{commit}`));
    if (!p2 || essai(() => git('rev-parse', `${head}^3`))) return null;
    return git('rev-parse', `${head}^{tree}`) === git('rev-parse', `${p2}^{tree}`) ? p2 : null;
}

/** Dernier commit de main dans l'historique d'une PR : le premier « Merge pull request … into main » (deux parents)
 * en descendant les premiers parents depuis head. Le clone d'une PR n'a pas la branche main ; une base plus ancienne
 * que le vrai point de départ ne fait qu'élargir le diff. */
export function basePR(root: string, head = 'HEAD', limite = 400): string | null {
    const lignes = gitDe(root)('log', '--first-parent', `-n${limite}`, '--format=%H %P%x09%s', head).split('\n');
    for (const l of lignes.slice(1)) {
        const [ids = '', sujet = ''] = l.split('\t');
        if (ids.split(' ').length === 3 && /^Merge pull request '.*' \(#\d+\) from .+ into main$/.test(sujet)) return ids.split(' ')[0] ?? null;
    }
    return null;
}

/** Base du diff selon l'évènement Woodpecker. null = pas de base : smoke N3. */
export function baseCi(event: string, root: string, prev?: string, manuelle?: string): string | null {
    const git = gitDe(root);
    if (event === 'pull_request') return basePR(root);
    if (event === 'manual') return manuelle || null;
    if (event === 'push') {
        const p1 = essai(() => git('rev-parse', '-q', '--verify', 'HEAD^1^{commit}'));
        if (p1 && essai(() => git('rev-parse', '-q', '--verify', 'HEAD^2^{commit}'))) return p1;          // fusion : ce qu'elle apporte
        const tete = git('rev-parse', 'HEAD');
        if (prev && prev !== tete && essai(() => git('merge-base', '--is-ancestor', prev, 'HEAD')) !== null) return prev;
        return null;
    }
    return null;                                                   // cron et tout autre évènement sans base : smoke N3
}

function option(args: string[], name: string): string | undefined {
    const i = args.indexOf(name);
    return i < 0 ? undefined : args[i + 1] ?? '';
}

function main(args: string[]): void {
    const root = fileURLToPath(new URL('../', import.meta.url));
    const fileArgs = args.includes('--files') ? args.slice(args.indexOf('--files') + 1).filter(a => !a.startsWith('--')) : null;
    const explicit = option(args, '--specs');
    const event = option(args, '--event');
    let result: Selection;
    let base: string | null | undefined = option(args, '--base');
    if (explicit && explicit.trim()) result = manual(explicit, root);
    else if (fileArgs) result = select(fileArgs, root);
    else {
        const herite = event === 'push' ? teteHeritee(root) : null;
        if (herite) result = { level: 'H', specs: [], source: herite, reasons: [{ file: '(arbre)', level: 'H', specs: [],
            why: `arbre identique à la tête de PR ${herite.slice(0, 7)} : e2e hérités du pipeline de cette PR` }] };
        else {
            if (event) base = baseCi(event, root, option(args, '--prev'), base);
            result = select(changedFiles(base, option(args, '--head') || 'HEAD', root), root);
        }
    }
    const lines = [`Niveau ${result.level} — ${result.level === 'N3' ? 'smoke, ' : ''}${result.specs.length} spec(s)`
        + `${event ? ` ; évènement ${event}` : ''}${base ? ` ; base ${base.slice(0, 7)}` : ''}`];
    for (const x of result.reasons) lines.push(`  ${x.level} ${x.file} — ${x.why}`);
    lines.push(result.specs.length ? 'Specs :' : 'Aucun e2e à lancer.');
    for (const s of result.specs) lines.push(`  ${s}`);
    if (result.source) lines.push(`e2e hérité de ${result.source}`);
    process.stdout.write(`${lines.join('\n')}\n`);
    const out = option(args, '--out');
    if (out) appendFileSync(out, `level=${result.level}\nspecs=${result.specs.join(' ')}\ncount=${result.specs.length}\nsource=${result.source ?? ''}\n`);
}
if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) main(process.argv.slice(2));
