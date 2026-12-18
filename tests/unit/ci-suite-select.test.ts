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
        expect(sourcesLiees(change)).toEqual(change.files.slice(1));
        expect(fichiersSelectionnes('unit', [test('a'), test('architecture'), test('b')], change, [test('a')]))
            .toEqual([test('a'), test('architecture')]);
    });

    it('recherche aussi les tests qui importent directement un script modifié', async () => {
        const change = selection('scripts/ci-suite.ts');
        const files = [test('architecture'), test('ci-pipeline'), test('ci-suite-select')];
        const related = await specsLiees(sourcesLiees(change), files);
        expect(fichiersSelectionnes('unit', files, change, related)).toEqual(files);
    });

    it('sélectionne le contrôle de la Phalène quand son générateur ou sa chaîne change', () => {
        const files = [test('architecture'), test('assets-planches')];
        for (const path of ['tools/assets/phalene.py', 'tools/assets/chaine.json']) {
            expect(fichiersSelectionnes('unit', files, selection(path), [])).toEqual(files);
        }
    });

    it.each(['assets/redessine/phalene-lunaire.svg', 'assets/source/phalene.decoupe.json'])(
        'sélectionne la preuve de la Phalène pour une modification isolée de %s', path => {
            const files = [test('architecture'), test('assets-planches')];
            expect(fichiersSelectionnes('unit', files, selection(path), [])).toEqual([test('assets-planches')]);
        });

    it('conserve les trois tests de simulation liés', () => {
        const files = [test('simulation'), test('slice'), test('world')];
        expect(fichiersSelectionnes('simulation', files, selection('packages/core/src/rng.ts'), files)).toEqual(files);
    });

    it('conserve chaque fichier modifié ou lié pour toutes les combinaisons, avec ou sans témoin', () => {
        const files = [test('architecture'), test('a'), test('b')];
        const subset = (mask: number) => files.filter((_, i) => mask & (1 << i));
        for (let a = 0; a < 8; a++) for (let b = 0; b < 8; b++) for (const outil of [false, true]) {
            const change = selection(...subset(a), ...(outil ? ['package.json'] : []));
            expect(fichiersSelectionnes('unit', files, change, subset(b))).toEqual(subset(a | b | Number(outil)));
        }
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
