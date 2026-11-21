import { createBattle, resolveRound } from '@pestouille/combat';
import { readdirSync, readFileSync } from 'node:fs';
import { extname, join, relative, resolve } from 'node:path';
import ts from 'typescript';
import { expect, it } from 'vitest';
import { rules, unit } from './helpers';

// Dépendances orientées vers les règles ou les contrats utilisés. La composition reste au-dessus des domaines.
const dat = {
    core: [],
    'assets-pipeline': [],
    characters: ['core'],
    creatures: ['characters', 'core'],
    combat: ['characters', 'core', 'creatures'],
    quests: ['core'],
    inventory: ['core'],
    world: ['core', 'quests'],
    solver: ['combat', 'core'],
    engine: ['characters', 'combat', 'core', 'creatures', 'inventory', 'quests', 'solver', 'world'],
    content: ['engine'],
    'renderer-phaser': ['engine'],
    web: ['content', 'engine', 'renderer-phaser', 'world']
} as const;
const scope = '@pestouille/';
const external: Record<string, string[]> = {
    content: ['ajv'], 'renderer-phaser': ['phaser'], 'assets-pipeline': ['node:crypto', 'node:fs', 'node:path', 'node:zlib']
};
const workspace = (name: string) => name === 'web' ? 'apps/web' : `packages/${name}`;

interface Manifest {
    name: string;
    exports: string | Record<string, string>;
    dependencies?: Record<string, string>;
    optionalDependencies?: Record<string, string>;
    peerDependencies?: Record<string, string>;
}
function manifest(name: string): Manifest {
    return JSON.parse(readFileSync(join(workspace(name), 'package.json'), 'utf8')) as Manifest;
}

function sourceFiles(directory: string): string[] {
    return readdirSync(directory, { withFileTypes: true }).flatMap(entry => {
        const path = join(directory, entry.name);
        if (entry.isDirectory()) return sourceFiles(path);
        return /\.[cm]?[jt]sx?$/.test(entry.name) ? [path] : [];
    });
}

const parsed = new Map<string, ts.SourceFile>();

function visit(file: string, inspect: (node: ts.Node) => void): void {
    let source = parsed.get(file);
    if (!source) {
        source = ts.createSourceFile(file, readFileSync(file, 'utf8'), ts.ScriptTarget.Latest, true);
        parsed.set(file, source);
    }
    function walk(node: ts.Node): void {
        inspect(node);
        ts.forEachChild(node, walk);
    }
    walk(source);
}

function dependencyImports(file: string): string[] {
    const specifiers: string[] = [];
    visit(file, node => {
        let specifier: ts.Node | undefined;
        if (ts.isImportDeclaration(node) || ts.isExportDeclaration(node)) specifier = node.moduleSpecifier;
        if (ts.isExternalModuleReference(node)) specifier = node.expression;
        if (ts.isImportTypeNode(node) && ts.isLiteralTypeNode(node.argument)) specifier = node.argument.literal;
        if (ts.isCallExpression(node) && (node.expression.kind === ts.SyntaxKind.ImportKeyword
            || (ts.isIdentifier(node.expression) && node.expression.text === 'require'))) {
            expect(node.arguments[0], file).toBeDefined();
            specifier = node.arguments[0];
        }
        if (specifier) {
            expect(ts.isStringLiteralLike(specifier), file).toBe(true);
            if (ts.isStringLiteralLike(specifier)) specifiers.push(specifier.text);
        }
    });
    return specifiers;
}

function dependency(name: string, file: string, specifier: string): string | undefined {
    if (specifier.startsWith('.')) {
        const target = resolve(file, '..', specifier);
        if (relative(workspace(name), target).startsWith('..')) {
            expect(extname(target), `${file} → ${specifier} doit passer par un export public`).toBe('.json');
        }
        return undefined;
    }
    const parts = specifier.split('/');
    return parts.slice(0, specifier.startsWith('@') ? 2 : 1).join('/');
}

function checkAcyclic(graph: ReadonlyMap<string, string[]>): void {
    const visited = new Set<string>();
    const active = new Set<string>();
    function traverse(name: string): void {
        expect(active.has(name), [...active, name].join(' → ')).toBe(false);
        if (visited.has(name)) return;
        active.add(name);
        for (const target of graph.get(name) ?? []) traverse(target);
        active.delete(name);
        visited.add(name);
    }
    for (const name of graph.keys()) traverse(name);
}

it('[E099][E1006][E006][E110][E111][E112][E113][E114][E115][E116][E117][E118][E334][E997][E998] les domaines du DAT ont un workspace et des exports publics', () => {
    const root = JSON.parse(readFileSync('package.json', 'utf8')) as { workspaces: string[] };
    expect(root.workspaces).toEqual(expect.arrayContaining(['packages/*', 'apps/web']));
    expect(readdirSync('packages').sort()).toEqual(Object.keys(dat).filter(name => name !== 'web').sort());
    for (const name of Object.keys(dat)) {
        const pkg = manifest(name);
        expect(pkg.name).toBe(scope + name);
        const exports = typeof pkg.exports === 'string' ? { '.': pkg.exports } : pkg.exports;
        expect(exports['.'], name).toBeDefined();
        for (const file of Object.values(exports)) {
            expect(file, name).toMatch(/^\.\/src\/.+\.ts$|^\.\/main\.ts$/);
            expect(readFileSync(join(workspace(name), file), 'utf8').trim().length, name).toBeGreaterThan(0);
        }
    }
});

it('[E121][E335][E976] les imports et manifestes suivent le graphe du DAT, sans cycle', () => {
    const graph = new Map<string, string[]>();
    for (const [name, edges] of Object.entries(dat)) {
        const pkg = manifest(name);
        const declared = Object.keys({ ...pkg.dependencies, ...pkg.optionalDependencies, ...pkg.peerDependencies });
        const allowed = [...edges.map(edge => scope + edge), ...(external[name] ?? [])].sort();
        expect(declared.sort(), name).toEqual(allowed.filter(dep => !dep.startsWith('node:')));
        const files = sourceFiles(name === 'web' ? 'apps/web' : join(workspace(name), 'src'));
        const actual = new Set(files.flatMap(file => dependencyImports(file)
            .flatMap(specifier => dependency(name, file, specifier) ?? [])));
        expect([...actual].sort(), name).toEqual(allowed);
        graph.set(name, [...actual].filter(dep => dep.startsWith(scope)).map(dep => dep.slice(scope.length)));
    }
    checkAcyclic(graph);
}, 15_000);

const browserGlobals = /^(?:window|document|navigator|Date|localStorage|indexedDB|fetch|performance|requestAnimationFrame|EventTarget|Document|Window|Navigator|HTML\w*Element|SVG\w*Element|CanvasRenderingContext2D|MouseEvent|KeyboardEvent|MutationObserver|IntersectionObserver|ResizeObserver|DOMParser)$/;
it('[E018][E128] Phaser reste dans le rendu, aucune API DOM, horloge ou source de hasard implicite dans le métier', () => {
    const outsideWorkspaces = [...sourceFiles('web'), ...sourceFiles('scripts'),
        ...readdirSync('.').filter(file => file.endsWith('.ts'))];
    for (const file of outsideWorkspaces) {
        expect(dependencyImports(file).filter(specifier => /^phaser(?:\/|$)/.test(specifier)), file).toEqual([]);
    }
    for (const name of Object.keys(dat)) {
        if (name === 'renderer-phaser') continue;
        for (const file of sourceFiles(name === 'web' ? 'apps/web' : join(workspace(name), 'src'))) {
            expect(dependencyImports(file).filter(specifier => /^phaser(?:\/|$)/.test(specifier)), file).toEqual([]);
            if (name === 'web' || name === 'assets-pipeline') continue;
            const forbidden: string[] = [];
            visit(file, node => {
                if (ts.isIdentifier(node) && browserGlobals.test(node.text)) forbidden.push(node.text);
                if (ts.isStringLiteralLike(node) && ts.isElementAccessExpression(node.parent)
                    && browserGlobals.test(node.text)) forbidden.push(node.text);
                if (!ts.isIdentifier(node) || node.text !== 'Math') return;
                const parent = node.parent;
                if (ts.isPropertyAccessExpression(parent) && parent.name.text === 'random') forbidden.push('Math.random');
                if (ts.isElementAccessExpression(parent) && ts.isStringLiteralLike(parent.argumentExpression)
                    && parent.argumentExpression.text === 'random') forbidden.push('Math.random');
                if (ts.isVariableDeclaration(parent) && ts.isObjectBindingPattern(parent.name)
                    && parent.name.elements.some(element => (element.propertyName ?? element.name).getText() === 'random')) {
                    forbidden.push('Math.random');
                }
            });
            expect(forbidden, file).toEqual([]);
        }
    }
}, 15_000);

it('[E096] le réducteur s’exécute en Node avec son contenu, hors navigateur', () => {
    expect(typeof window).toBe('undefined');
    const battle = createBattle({ seed: 'node', rulesetVersion: 'slice-1.1', units: [
        unit('hero', 'player'), unit('target', 'enemy', { hp: 10 })
    ] });
    expect(resolveRound(battle, [{ type: 'attack', actorId: 'hero', targetId: 'target' }], rules).battle.outcome).toBe('victory');
});
