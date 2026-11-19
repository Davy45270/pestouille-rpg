// Découpe des tests Vitest en étapes de CI, dans l'ordre de la stratégie de tests :
// schémas → unitaires → propriétés → replays golden → simulation, puis atlas.
// Chaque fichier de tests/unit appartient à une seule suite ; un fichier nouveau tombe dans « unit »
// (ou « property » s'il importe fast-check) sans qu'on ait à le déclarer.
import { spawnSync } from 'node:child_process';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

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

// Les suites qui comptent pour la couverture de branches du moteur (fusionnées par l'étape « couverture »).
export const COVERED: readonly Suite[] = ['schemas', 'unit', 'property', 'golden'];

if (import.meta.main) {
    const suite = (process.argv[2] ?? '') as Suite;
    if (!SUITES.includes(suite)) {
        console.error(`Suite inconnue : ${suite}. Attendu : ${SUITES.join(', ')}`);
        process.exit(2);
    }
    const files = suiteFiles(suite);
    if (files.length === 0) {
        console.error(`Suite ${suite} vide : aucune étape de CI ne doit passer au vert sans test.`);
        process.exit(1);
    }
    console.log(`Suite ${suite} : ${files.join(' ')}`);
    const blob = COVERED.includes(suite)
        ? ['--coverage', '--coverage.thresholds.branches=0', '--reporter=default', '--reporter=blob', `--outputFile.blob=.vitest-reports/blob-${suite}.json`]
        : [];
    const run = spawnSync('npx', ['vitest', 'run', ...blob, ...files], { stdio: 'inherit' });
    process.exit(run.status ?? 1);
}
