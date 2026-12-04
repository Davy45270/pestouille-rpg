import { describe, expect, it } from 'vitest';
import { fichiersSelectionnes, sourcesLiees, specsLiees, SUITES, suiteFiles, TEMOINS } from '../../scripts/ci-suite';

const selection = (...files: string[]) => ({ base: 'base', files });
const test = (name: string): string => `tests/unit/${name}.test.ts`;

describe('sélection Vitest en CI', () => {
    it('demande au graphe Vitest les dépendances importées parmi les fichiers candidats', async () => {
        expect(await specsLiees(['tests/unit/helpers.ts'], [test('architecture'), test('ci-pipeline')]))
            .toEqual([test('architecture')]);
    });

    it('ne retient que les tests liés de la suite et les tests directement modifiés, sans doublons', () => {
        expect(fichiersSelectionnes('unit', [test('a'), test('b'), test('c')], selection(test('a'), 'packages/core/src/rng.ts'),
            [test('a'), test('b'), test('rng')])).toEqual([test('a'), test('b')]);
    });

    it('laisse la sélection vide si aucun test de la suite n’est concerné', () => {
        expect(fichiersSelectionnes('unit', [test('a')], selection('docs/guide.md'), [test('rng')])).toEqual([]);
        expect(fichiersSelectionnes('unit', [test('a')], selection(), [])).toEqual([]);
    });

    it.each(SUITES)('joue le témoin nommé de la suite %s pour un changement d’outillage seul', suite => {
        const change = selection('.woodpecker/checks.yml');
        expect(sourcesLiees(change)).toEqual([]);
        expect(fichiersSelectionnes(suite, suiteFiles(suite), change, [])).toEqual([`tests/unit/${TEMOINS[suite]}`]);
    });

    it('ajoute le témoin aux tests liés aux autres changements', () => {
        const change = selection('.woodpecker/checks.yml', 'scripts/ci-suite.ts', 'tools/assets/generate.ts',
            'package.json', 'package-lock.json', 'vitest.ci.config.ts', 'vitest.config.ts', 'vite.config.mts',
            'tsconfig.json', 'tsconfig.build.json', 'packages/core/src/rng.ts');
        expect(sourcesLiees(change)).toEqual(['packages/core/src/rng.ts']);
        expect(fichiersSelectionnes('unit', [test('a'), test('architecture'), test('b')], change, [test('a')]))
            .toEqual([test('a'), test('architecture')]);
    });

    it('refuse une suite de plus de deux fichiers si le témoin complète la sélection', () => {
        const files = [test('architecture'), test('a'), test('b')];
        expect(() => fichiersSelectionnes('unit', files, selection('package.json'), [test('a'), test('b')]))
            .toThrow('la suite unit serait jouée en entier : refus');
        expect(() => fichiersSelectionnes('unit', files, selection(...files), []))
            .toThrow('la suite unit serait jouée en entier : refus');
    });

    it('autorise tous les fichiers d’une suite de deux fichiers ou moins', () => {
        const files = [test('atlas-generation'), test('web-assets')];
        expect(fichiersSelectionnes('atlas', files, selection('package.json', test('web-assets')), [])).toEqual(files);
        expect(fichiersSelectionnes('golden', [test('golden')], selection(test('golden')), [])).toEqual([test('golden')]);
    });

    it('refuse une base absente avant la recherche de tests liés', () => {
        const change = { base: null, files: [] };
        expect(() => sourcesLiees(change)).toThrow('pas de base : la CI ne joue jamais tout');
        expect(() => fichiersSelectionnes('unit', [test('a')], change, [])).toThrow('pas de base : la CI ne joue jamais tout');
    });

    it('refuse un témoin absent de sa suite', () => {
        expect(() => fichiersSelectionnes('unit', [test('a')], selection('scripts/ci-suite.ts'), []))
            .toThrow('témoin absent de la suite unit');
    });
});
