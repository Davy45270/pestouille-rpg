// Découpe des tests Vitest en étapes de CI, dans l'ordre de la stratégie de tests :
// schémas → unitaires → propriétés → replays golden → simulation, puis atlas.
// Chaque fichier de tests/unit appartient à une seule suite ; un fichier nouveau tombe dans « unit »
// (ou « property » s'il importe fast-check) sans qu'on ait à le déclarer.
import { spawnSync } from 'node:child_process';
import { readdirSync, readFileSync } from 'node:fs';
import { join, relative } from 'node:path';
import lock from '../assets.lock.json' with { type: 'json' };

export const SUITES = ['schemas', 'unit', 'property', 'golden', 'acceptance', 'simulation', 'atlas'] as const;
export type Suite = typeof SUITES[number];

// Suites déclarées par nom de fichier ; le reste se classe par contenu.
const DECLARED: Record<string, Suite> = {
    'source-schemas.test.ts': 'schemas',
    'content.test.ts': 'schemas',
    'source-content.test.ts': 'schemas',
    'factory-request.test.ts': 'schemas',
    'golden.test.ts': 'golden',
    'acceptance.test.ts': 'acceptance',
    'simulation.test.ts': 'simulation',
    'world.test.ts': 'simulation',
    'slice.test.ts': 'simulation',
    'web-assets.test.ts': 'atlas',
    'atlas-generation.test.ts': 'atlas'
};
const usesFastCheck = /from\s+['"]fast-check['"]/;

export function classify(file: string, source: string): Suite {
    const name = file.split('/').at(-1) ?? file;
    return DECLARED[name] ?? (usesFastCheck.test(source) ? 'property' : 'unit');
}

export function suiteFiles(suite: Suite, dir = 'tests/unit', read = (f: string): string => readFileSync(f, 'utf8')): string[] {
    return readdirSync(dir).filter(f => f.endsWith('.test.ts')).sort()
        .map(f => join(dir, f)).filter(f => classify(f, read(f)) === suite);
}

export const TEMOINS = {
    schemas: 'source-content.test.ts', // Valide les deux jeux de données et leurs références.
    unit: 'architecture.test.ts', // Contrôle les frontières des workspaces et la pureté du moteur.
    property: 'rng.test.ts', // Vérifie les bornes, le déterminisme et l’immuabilité du hasard.
    golden: 'golden.test.ts', // Rejoue chaque version de règles contre son empreinte versionnée.
    acceptance: 'acceptance.test.ts', // Vérifie que chaque scénario prioritaire a une preuve automatisée.
    simulation: 'slice.test.ts', // Joue le parcours complet, vérifie sa réussite et son déterminisme.
    atlas: 'atlas-generation.test.ts' // Vérifie les manifestes, les cadres et les pixels livrés.
} satisfies Record<Suite, string>;

const OUTILLAGE = /^(?:(?:\.woodpecker|scripts|tools)\/|(?:package(?:-lock)?\.json|vitest[^/]*\.config\.[^/]+|vite\.config\.[^/]+|tsconfig[^/]*\.json)$)/;

export interface SelectionVitest {
    base: string | null;
    files: string[];
}

export function sourcesLiees(selection: SelectionVitest): string[] {
    if (!selection.base) throw new Error('pas de base : la CI ne joue jamais tout');
    return selection.files.filter(file => !file.startsWith('.woodpecker/'));
}

export function fichiersSelectionnes(
    suite: Suite, files: readonly string[], selection: SelectionVitest, related: readonly string[]
): string[] {
    const changed = sourcesLiees(selection);
    const selected = new Set([...changed, ...related]);
    // Les lectures binaires et le plan texte échappent au graphe des imports Vitest.
    if (suite === 'unit') {
        const sourcesPhalene = ['tools/assets/phalene.py', 'tools/assets/chaine.json',
            'assets/redessine/phalene-lunaire.svg', 'assets/source/phalene.decoupe.json'];
        if (sourcesPhalene.some(path => changed.includes(path))) {
            selected.add('tests/unit/assets-planches.test.ts');
        }
        if (lock.assets.some(asset => changed.includes(asset.path))) selected.add('tests/unit/assets-lock.test.ts');
        if (changed.includes('public/assets/cartes/tuiles-village.png') || selection.files.includes('tools/tuiles/sol-village.txt')) {
            selected.add('tests/unit/sol-village-derogation.test.ts');
        }
    }
    const temoin = `tests/unit/${TEMOINS[suite]}`;
    const outillage = selection.files.some(file => OUTILLAGE.test(file));
    if (outillage) {
        if (!files.includes(temoin)) throw new Error(`témoin absent de la suite ${suite} : ${temoin}`);
        selected.add(temoin);
    }
    return files.filter(file => selected.has(file));
}

// L’API utilise le même graphe que « vitest related » et permet de lister les specs avant de les lancer.
export async function specsLiees(sources: string[], files: string[]): Promise<string[]> {
    if (!sources.length) return [];
    const { createVitest } = await import('vitest/node');
    const ctx = await createVitest({ run: true, watch: false, related: sources });
    try {
        return (await ctx.getRelevantTestSpecifications(files)).map(spec => relative(ctx.config.root, spec.moduleId));
    } finally {
        await ctx.close();
    }
}

// Les suites qui comptent pour la couverture de branches du moteur en local.
export const COVERED: readonly Suite[] = ['schemas', 'unit', 'property', 'golden'];

function vitest(args: string[]): number {
    return spawnSync('npx', ['vitest', ...args], { stdio: 'inherit' }).status ?? 1;
}

async function main(suite: Suite | '--coverage', selectionPath: string | undefined): Promise<number> {
    if (suite === '--coverage') {
        if (selectionPath === undefined) return vitest(['--merge-reports', '.vitest-reports', '--coverage']);
        console.log('couverture non mesurée : CI sélective');
        return 0;
    }
    if (!SUITES.includes(suite)) {
        console.error(`Suite inconnue : ${suite}. Attendu : ${SUITES.join(', ')}`);
        return 2;
    }
    let files = suiteFiles(suite);
    if (selectionPath !== undefined) {
        const selection = JSON.parse(readFileSync(selectionPath, 'utf8')) as SelectionVitest;
        const related = await specsLiees(sourcesLiees(selection), files);
        files = fichiersSelectionnes(suite, files, selection, related);
        if (!files.length) {
            console.log(`suite ${suite} : aucun test concerné`);
            return 0;
        }
    }
    if (!files.length) throw new Error(`Suite ${suite} vide : aucun test à lancer.`);
    console.log(`Suite ${suite} : ${files.join(' ')}`);
    const blob = selectionPath === undefined && COVERED.includes(suite)
        ? ['--coverage', '--coverage.thresholds.branches=0', '--reporter=default', '--reporter=blob', `--outputFile.blob=.vitest-reports/blob-${suite}.json`]
        : [];
    return vitest(['run', ...blob, ...files]);
}

if (import.meta.main) {
    try {
        process.exitCode = await main((process.argv[2] ?? '') as Suite | '--coverage', process.env.VITEST_SELECTION);
    } catch (error) {
        console.error(error instanceof Error ? error.message : error);
        process.exitCode = 1;
    }
}
