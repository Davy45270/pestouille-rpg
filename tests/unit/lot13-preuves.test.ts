import { createHash } from 'node:crypto';
import { cpSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, relative, resolve } from 'node:path';
import { preProcessFile } from 'typescript';
import { describe, expect, it } from 'vitest';
import { checkAssets } from '../../scripts/assets-check';
import { contentFileErrors, contentValidator } from '../../scripts/content-files';
import { publicFiles } from '../../scripts/public-files';

const lire = (path: string): string => readFileSync(path, 'utf8');
const racine = process.cwd();
const checks = checkAssets(racine);

const horsArchive = new Set([
    '.git', '.superpowers', '.npm-cache', '.pw-browsers', '.codex-logs', '.agents', '.aws', '.codex',
    '.tools', 'node_modules', 'dist', 'test-results', 'playwright-report', 'blob-report', 'coverage', '.vitest-reports'
]);

function fichiersArchive(root: string, chemin = ''): string[] {
    return readdirSync(join(root, chemin), { withFileTypes: true }).flatMap(entry => {
        if (horsArchive.has(entry.name) || entry.name === '.DS_Store' || entry.name.endsWith('.log')) return [];
        const file = join(chemin, entry.name);
        return entry.isDirectory() ? fichiersArchive(root, file) : [file];
    });
}

it('[E002] le dépôt et ses imports sont autonomes vis-à-vis du jeu d’action', () => {
    const action = /pestouille[-_/](?:action|arcade)(?:[/_.-]|$)|(?:^|[/])action-v1\.0(?:\/|$)/i;
    const tracked = fichiersArchive(racine);
    expect(tracked.filter(path => action.test(path))).toEqual([]);
    // Contrats de référence et exemple de puzzle de la spec du jeu d’action.
    const originals = new Set([
        '8c7520d23895572fed334278fc9a8d2cf3c5c83149f48d4434b3853682faaa6e',
        '509c39f97d3385cc31fe93be95e81edae949bfaaa975a63bda21da6d7e6b8b65',
        '4d9102261d434571dd94f2a0d6aea7325cdc70f227d77f08b722610d09e39b4e',
        '006ba9a3f47bab6a61ed1b6423eef68e91a5c0f3ee87845e03c96cf2e3cb4bb4',
        '76f6455b4f83504c0bbadbed77eaed0e1300d4b38956e6a78dab1c3fb431a261'
    ]);
    const publicPaths = publicFiles(racine, () => tracked);
    expect(publicPaths.filter(path => originals.has(createHash('sha256').update(readFileSync(path)).digest('hex')))).toEqual([]);
    const code = publicPaths.filter(path => /\.(?:[cm]?[jt]s)$/.test(path) && !path.startsWith('tests/'));
    expect(code).not.toHaveLength(0);
    for (const file of code) {
        const source = lire(file);
        for (const { fileName } of preProcessFile(source, true, true).importedFiles) {
            expect(fileName, file).not.toMatch(action);
            expect(fileName, file).not.toMatch(/^(?:file:|\/)/);
            if (fileName.startsWith('.')) {
                expect(relative(racine, resolve(dirname(file), fileName)), file).not.toMatch(/^\.\.(?:\/|$)/);
            }
        }
        // Le contrat source du jeu d’action caractérise son état à un seul joueur et son action d’esquive.
        expect(source, file).not.toMatch(/\bunlockedElements\s*:\s*Element\[\]|\btype\s*:\s*['"]DODGE['"]/);
    }
});

it('[E039] chaque fichier de contenu est réellement validé par un schéma AJV', () => {
    expect(contentFileErrors('content')).toEqual([]);
    for (const path of [
        'v1.0/localisation.json', 'v1.0/references.json', 'world/world_graph.json', 'world/first_flame.json', 'scenes/first_flame.json'
    ]) {
        const validate = contentValidator(path);
        expect(validate?.({}), path).toBe(false);
        expect(validate?.errors?.length, path).toBeGreaterThan(0);
    }
    expect(contentValidator('inconnu.json')).toBeUndefined();
    // Contre-épreuve : le disque est parcouru, pas seulement le registre. Un JSON de contenu que personne n'a inscrit
    // est refusé, et un JSON inscrit mais invalide aussi.
    const copie = mkdtempSync(join(tmpdir(), 'pestouille-contenu-'));
    try {
        cpSync('content', copie, { recursive: true });
        writeFileSync(join(copie, 'divers-sans-schema.json'), '{"id":"temoin"}');
        writeFileSync(join(copie, 'scenes', 'temoin-invalide.json'), '{}');
        const erreurs = contentFileErrors(copie);
        expect(erreurs).toContain('divers-sans-schema.json : schéma absent');
        expect(erreurs.some(e => e.startsWith('scenes/temoin-invalide.json'))).toBe(true);
    } finally { rmSync(copie, { recursive: true, force: true }); }
});

it('[E250] la feuille de route situe le contenu complet comme cible de livraison', () => {
    expect(lire('docs/feuille-de-route.md')).toContain('Le contenu complet est une cible de conception et de planification. Sa livraison ne constitue pas un engagement.');
});

it('[E860] les atlas sont mis à l’échelle au plus proche voisin', () => {
    expect(lire('packages/renderer-phaser/src/view.ts')).toMatch(/\bpixelArt:\s*true\b/);
    expect(lire('apps/web/style.css')).toMatch(/#scene canvas, \.illustration\s*\{\s*image-rendering:\s*pixelated\b/);
});

describe('chaîne des manifestes', () => {
    function withFixture(test: (root: string) => void): void {
        const root = mkdtempSync(join(tmpdir(), 'pestouille-manifestes-'));
        try {
            for (const path of ['assets', 'public/assets', 'assets-budget.json']) cpSync(path, join(root, path), { recursive: true });
            test(root);
        } finally { rmSync(root, { recursive: true, force: true }); }
    }

    it('[E861] le validateur vérifie les palettes, pivots et noms de tous les manifestes', () => {
        expect(checks.manifestes).toEqual([]);
        withFixture(root => {
            const set = (name: string, previous: string, next: string): void => {
                const path = join(root, 'assets', 'manifests', `${name}.json`);
                writeFileSync(path, lire(path).replace(previous, next));
            };
            set('e03-interface', '"palette": ', '"anciennePalette": ');
            set('e03-menu', '"y": 0.5', '"y": 1');
            set('e03-objets', 'pestouille.e03-objets', 'pestouille.obsolete');
            expect(checkAssets(root).manifestes).toEqual(expect.arrayContaining([
                'e03-interface : palette de la planche attendue',
                'e03-menu : pivot incohérent avec les ancrages de découpe',
                'assets/manifests/e03-objets.json : contrat du manifeste incomplet'
            ]));
        });
    });

    it('[E867] une source provisoire interdit une livraison au statut final', () => {
        withFixture(root => {
            const path = join(root, 'assets/manifests/p02-pestouille.json');
            expect(lire(path)).toContain('"status": "provisoire"');
            writeFileSync(path, lire(path).replace('"status": "provisoire"', '"status": "final"'));
            const lock = join(root, 'assets/liste-assets.json');
            writeFileSync(lock, lire(lock).replace(/("fichier": "public\/assets\/redessine\/eglantine-portrait\.png",\n +)"status": "provisoire"/,
                '$1"status": "final"'));
            expect(checkAssets(root).manifestes).toEqual(expect.arrayContaining([
                'p02-pestouille : statut incompatible avec la source',
                'public/assets/redessine/eglantine-portrait.png : statut incompatible avec la source'
            ]));
        });
    });
});

it('[E972] chaque fichier sous assets est attribué, licencié et couvert par la politique de secrets', () => {
    const doc = lire('docs/content-provenance/illustrations.md');
    const { assets: locked } = JSON.parse(lire('assets/liste-assets.json')) as {
        assets: { fichier: string; licence: string[]; origine: string[]; planches?: { sha256: string }[] }[];
    };
    const { assets: origins } = JSON.parse(lire('assets/provenance.json')) as {
        assets: { atlas: string; source?: string; planche: string; planche_sha256: string; licence: string }[];
    };
    const lockedByPath = new Map(locked.map(entry => [entry.fichier.startsWith('public/assets/') && /^public\/assets\/[^/]+\.png$/.test(entry.fichier)
        ? entry.fichier.replace('public/assets/', 'assets/export/') : entry.fichier, entry]));
    const invalid: string[] = [];
    for (const path of readdirSync('assets', { withFileTypes: true, recursive: true })) {
        if (path.isDirectory()) continue;
        const file = join(path.parentPath, path.name);
        const dir = file.split('/')[1];
        const key = path.name.replace(/(?:\.decoupe)?\.json$/, '');
        const pattern = dir === 'source' ? 'assets/source/*.decoupe.json'
            : dir === 'manifests' ? 'assets/manifests/*.json' : dir === 'redessine' ? 'assets/redessine/*.svg'
                : ['export', 'cutouts', 'aseprite'].includes(dir ?? '') ? `assets/${dir}/*` : file;
        const docLine = doc.split('\n').find(line => line.split('|')[1]?.includes(`\`${pattern}\``));
        const plan = origins.filter(entry => entry.atlas === `public/assets/${key}.png`);
        const lock = lockedByPath.get(file);
        const valid = file === 'assets/provenance.json' || file === 'assets/liste-assets.json'
            ? docLine?.includes('MIT')
            : file === `assets/source/${key}.decoupe.json` || file === `assets/manifests/${key}.json` ? plan.length > 0
                : dir === 'redessine' ? origins.some(entry => entry.source === file && entry.licence === 'LicenseRef-David-Prive-Tous-Droits-Reserves')
                    : lock?.licence.length === 1 && lock.licence[0] === 'LicenseRef-David-Prive-Tous-Droits-Reserves' && lock.origine.length > 0 && lock.planches?.length
                        && lock.planches.every(planche => /^[a-f0-9]{64}$/.test(planche.sha256));
        if (!path.isFile() || !docLine || !valid) invalid.push(file);
    }
    expect(invalid).toEqual([]);
    expect(checks.licences).toEqual([]);
    expect(checks.provenance).toEqual([]);
    expect(checks.empreintes).toEqual([]);
    expect(origins.every(entry => entry.planche && /^[a-f0-9]{64}$/.test(entry.planche_sha256) && entry.licence === 'LicenseRef-David-Prive-Tous-Droits-Reserves')).toBe(true);
    expect(lire('.woodpecker/checks.yml')).toMatch(/gitleaks git \. --no-banner --redact --exit-code 1/);
    expect(lire('.githooks/pre-commit')).toMatch(/git --pre-commit --staged --redact --no-banner --exit-code 1/);
});

it('[E1001] les tests unitaires, d’intégration, e2e et leurs fixtures sont présents', () => {
    for (const [dir, extension] of [
        ['unit', /\.test\.ts$/], ['integration', /\.test\.ts$/], ['e2e', /\.spec\.ts$/], ['fixtures', /\.json$/]
    ] as const) {
        expect(readdirSync(`tests/${dir}`, { recursive: true, encoding: 'utf8' }).some(file => extension.test(file)), dir).toBe(true);
    }
});
