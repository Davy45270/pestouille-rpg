// Les 40 scénarios d'acceptation de la spec (tests/acceptance.json). Un scénario P0 est couvert quand le TITRE
// d'un test actif (Vitest ou Playwright) porte « scénario N ». Les P1 sont écartés par décision du mainteneur
// (docs/adr/0004-scenarios-p1-ecartes.md) : ils restent listés, mais aucun test n'est exigé.
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import ts from 'typescript';
import { describe, expect, it } from 'vitest';

interface Scenario { scenario: number; domain: string; givenWhenThen: string; priority: 'P0' | 'P1'; automated: boolean }
const catalogue = JSON.parse(readFileSync('tests/acceptance.json', 'utf8')) as { sourceSha256: string; scenarios: Scenario[] };

// Titres des tests actifs : it/test, sans .skip/.todo/.fixme, même guillemet ouvrant et fermant.
const TITLE = /(?<![\w.])(?:it|test)(?:\.only|\.concurrent)?\s*\(\s*(['"`])((?:\\.|(?!\1).)*)\1/g;
// Retire les commentaires avec l'analyseur TypeScript (chaînes, gabarits et expressions régulières compris) :
// un test commenté n'est pas un test actif.
export function withoutComments(source: string): string {
    const file = ts.createSourceFile('test.ts', source, ts.ScriptTarget.Latest, true, ts.ScriptKind.TS);
    return ts.createPrinter({ removeComments: true }).printFile(file);
}
export function scenariosIn(source: string): number[] {
    const found: number[] = [];
    for (const [, , title] of withoutComments(source).matchAll(TITLE)) {
        for (const [, n] of (title ?? '').matchAll(/(?<![\p{L}])sc[ée]nario\s+(\d{1,3})(?!\d)/giu)) found.push(Number(n));
    }
    return found;
}
const SOURCES: [string, RegExp][] = [['tests/unit', /\.test\.ts$/], ['tests/e2e', /\.spec\.ts$/]];
export function coveredScenarios(): Map<number, string[]> {
    const covered = new Map<number, string[]>();
    for (const [dir, pattern] of SOURCES) {
        if (!existsSync(dir)) continue;
        for (const file of readdirSync(dir).filter(f => pattern.test(f) && f !== 'acceptance.test.ts')) {
            for (const n of scenariosIn(readFileSync(join(dir, file), 'utf8'))) covered.set(n, [...covered.get(n) ?? [], file]);
        }
    }
    return covered;
}

describe('scénarios d’acceptation', () => {
    it('[E243] tests/acceptance.json est la copie des 40 scénarios priorisés de la spec', () => {
        const { scenarios } = catalogue;
        expect(catalogue.sourceSha256).toMatch(/^[0-9a-f]{64}$/);
        expect(scenarios.map(s => s.scenario)).toEqual(Array.from({ length: 40 }, (_, i) => i + 1));
        expect(scenarios.filter(s => s.priority === 'P0')).toHaveLength(25);
        expect(scenarios.filter(s => s.priority === 'P1')).toHaveLength(15);
        for (const s of scenarios) expect(s.givenWhenThen.length).toBeGreaterThan(5);
    });

    it('[E243][E457] chaque scénario P0 a un test automatisé dont le titre porte « scénario N »', () => {
        const covered = coveredScenarios();
        const missing = catalogue.scenarios.filter(s => s.priority === 'P0' && !covered.has(s.scenario))
            .map(s => `scénario ${s.scenario} (${s.domain}) : ${s.givenWhenThen}`);
        expect(missing, `scénarios P0 sans test automatisé :\n${missing.join('\n')}`).toEqual([]);
    });

    it('[E457] les scénarios P1 sont écartés par décision du mainteneur : aucun test n’est exigé', () => {
        const p1 = catalogue.scenarios.filter(s => s.priority === 'P1').map(s => s.scenario);
        expect(p1).toEqual(Array.from({ length: 15 }, (_, i) => i + 26));
        expect(readFileSync('docs/adr/0004-scenarios-p1-ecartes.md', 'utf8')).toMatch(/P1/);
    });

    it('le lien ne compte que les titres de tests actifs et le numéro exact', () => {
        const q = "'";
        expect(scenariosIn(`it(${q}scénario 10 : soins${q}, () => {})`)).toEqual([10]);
        expect(scenariosIn('test("[E1] Scénario 3 et scénario 4", () => {})')).toEqual([3, 4]);
        expect(scenariosIn('it(`scenario 7`, () => {})')).toEqual([7]);
        expect(scenariosIn(`it.skip(${q}scénario 5${q}, () => {})`)).toEqual([]);
        expect(scenariosIn(`it.todo(${q}scénario 5${q})`)).toEqual([]);
        expect(scenariosIn(`// scénario 5\nit(${q}autre chose${q}, () => {})`)).toEqual([]);
        expect(scenariosIn(`it(${q}sous-scénario 12${q}, () => {})`)).toEqual([12]);
        expect(scenariosIn(`it(${q}pré-scénario${q}, () => {})`)).toEqual([]);
        expect(scenariosIn(`describe(${q}scénario 2${q}, () => {})`)).toEqual([]);
    });

    it('un titre placé dans du code commenté ne compte pas', () => {
        const q = "'";
        expect(scenariosIn(`// it(${q}scénario 5 — commenté${q}, () => {})`)).toEqual([]);
        expect(scenariosIn(`    // test(${q}scénario 6${q}, () => {})\nit(${q}scénario 7${q}, () => {})`)).toEqual([7]);
        expect(scenariosIn(`/* it(${q}scénario 8${q}, () => {}) */ it(${q}scénario 9${q}, () => {})`)).toEqual([9]);
        expect(scenariosIn(`/*\n it(${q}scénario 10${q}, () => {})\n*/`)).toEqual([]);
        expect(scenariosIn(`/** it(${q}scénario 11${q}) */`)).toEqual([]);
        // Les marques de commentaire DANS une chaîne ne masquent pas le test qui suit.
        expect(scenariosIn(`const url = ${q}http://exemple/*x${q};\nit(${q}scénario 12${q}, () => {})`)).toEqual([12]);
        expect(scenariosIn(`it(${q}scénario 13 // pas un commentaire${q}, () => {})`)).toEqual([13]);
        expect(scenariosIn('it(`scénario 14 /* gabarit */`, () => {})')).toEqual([14]);
        expect(scenariosIn(`const s = ${q}l\\${q}apostrophe // ${q};\nit(${q}scénario 15${q}, () => {})`)).toEqual([15]);
        expect(scenariosIn(`const r = /[${q}"]/;\n// it(${q}scénario 16${q})\nit(${q}scénario 17${q}, () => {})`)).toEqual([17]);
    });
});
