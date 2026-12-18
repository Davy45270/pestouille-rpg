import { describe, expect, it, vi } from 'vitest';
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

    it('sélectionne les preuves des images lues sur disque hors du graphe des imports', () => {
        const fichiers = [test('assets-lock'), test('sol-village-derogation')];
        for (const chemin of ['assets/export/e03-portraits.png', 'public/assets/e03-portraits.webp']) {
            expect(fichiersSelectionnes('unit', fichiers, selection(chemin), [])).toEqual([test('assets-lock')]);
        }
        // Les tuiles figurent aussi dans assets.lock.json. Les deux preuves doivent tourner.
        expect(fichiersSelectionnes('unit', fichiers, selection('public/assets/cartes/tuiles-village.png'), []))
            .toEqual(fichiers);
        expect(fichiersSelectionnes('unit', [...fichiers, test('architecture')], selection('tools/tuiles/sol-village.txt'), []))
            .toEqual([test('sol-village-derogation'), test('architecture')]);
        expect(fichiersSelectionnes('unit', fichiers, selection('docs/guide.md'), [])).toEqual([]);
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

    it('se replie sur le témoin avec un avertissement si les trois tests de simulation sont liés', () => {
        const files = [test('simulation'), test('slice'), test('world')];
        const warn = vi.fn();
        expect(fichiersSelectionnes('simulation', files, selection('packages/core/src/rng.ts'), files, warn))
            .toEqual([test('slice')]);
        expect(warn).toHaveBeenCalledExactlyOnceWith(
            `avertissement : la suite simulation serait jouée en entier ; repli sur le témoin ${test('slice')}`
        );
    });

    it('se replie aussi quand le témoin complète la sélection ou que tous les tests sont modifiés', () => {
        const files = [test('architecture'), test('a'), test('b')];
        const warn = vi.fn();
        expect(fichiersSelectionnes('unit', files, selection('package.json'), [test('a'), test('b')], warn))
            .toEqual([test('architecture')]);
        expect(fichiersSelectionnes('unit', files, selection(...files), [], warn)).toEqual([test('architecture')]);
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
        const files = [test('a'), test('b'), test('c')];
        expect(() => fichiersSelectionnes('unit', files, selection(...files), []))
            .toThrow('témoin absent de la suite unit');
    });
});
