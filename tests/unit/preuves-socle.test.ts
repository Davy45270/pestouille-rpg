import { readdirSync, readFileSync } from 'node:fs';
import { inflateSync } from 'node:zlib';
import ts from 'typescript';
import { expect, it } from 'vitest';
import vite from '../../vite.config';
import { manifest } from '../../pwa-manifest';

const lire = (chemin: string): string => readFileSync(chemin, 'utf8');
const scripts = (JSON.parse(lire('package.json')) as { scripts: Record<string, string>; devDependencies: Record<string, string> });
const checks = lire('.woodpecker/checks.yml');

it('[E032][E100][E460] le moteur est typé en mode strict et vérifié par la CI', () => {
    const config = ts.getParsedCommandLineOfConfigFile('tsconfig.json', {}, {
        ...ts.sys,
        onUnRecoverableConfigFileDiagnostic: diagnostic => { throw new Error(ts.flattenDiagnosticMessageText(diagnostic.messageText, '\n')); }
    });
    expect(config?.errors).toEqual([]);
    const options = config!.options;
    expect(options.strict).toBe(true);
    expect(options.noCheck).not.toBe(true);
    for (const option of [
        'alwaysStrict', 'noImplicitAny', 'noImplicitThis', 'strictBindCallApply', 'strictBuiltinIteratorReturn',
        'strictFunctionTypes', 'strictNullChecks', 'strictPropertyInitialization', 'useUnknownInCatchVariables'
    ] as const) {
        expect(options[option], option).not.toBe(false);
    }
    expect(options.noUncheckedIndexedAccess).toBe(true);
    expect(options.exactOptionalPropertyTypes).toBe(true);
    for (const file of ['packages/core/src/rng.ts', 'packages/engine/src/index.ts', 'apps/web/main.ts']) {
        expect(config!.fileNames.some(f => f.endsWith('/' + file)), file).toBe(true);
    }
    expect(scripts.scripts.typecheck).toBe('tsc --noEmit');
    expect(checks).toMatch(/^\s+- npm run typecheck$/m);
});

it('[E005] Node LTS et le gestionnaire des workspaces sont alignés entre dépôt et CI', () => {
    expect(lire('.nvmrc').trim()).toBe('26');
    expect(checks).toMatch(/^\s+image: &node \S+\/node:26$/m);
    if (process.versions.node.startsWith('26.')) expect(process.release.lts).toBe('Lithium');
    const lock = JSON.parse(lire('package-lock.json')) as { packages: Record<string, { link?: boolean }> };
    expect(lock.packages['node_modules/@pestouille/engine']?.link).toBe(true);
    expect(checks).toMatch(/^\s+- npm ci$/m);
});

it('[E101] la CI construit la véritable entrée web avec Vite', () => {
    expect(scripts.devDependencies.vite).toMatch(/^\d+\.\d+\.\d+$/);
    expect(scripts.scripts.build?.split(' && ').at(-1)).toBe('vite build');
    expect(checks).toMatch(/^\s+- npm run build$/m);
    expect(vite.base).toBe('./');
    expect(lire('index.html')).toMatch(/<script type="module" src="\/apps\/web\/main\.ts">/);
});

it('[E093][E140][E543] le service worker précache l’entrée, les scripts et les ressources du jeu', () => {
    const config = lire('vite.config.ts');
    expect(config).toMatch(/VitePWA\(\{\s*strategies: 'generateSW', registerType: 'prompt', injectRegister: false, manifest,/);
    const extensions = /workbox: \{[^\n]*globPatterns: \['\*\*\/\*\.\{([^}]+)\}'\]/.exec(config)?.[1]?.split(',');
    expect(extensions).toEqual(expect.arrayContaining(['html', 'js', 'css', 'png', 'webp', 'json', 'webmanifest']));
    // Plein écran d'abord (lot 1 de la v2), avec repli sur le mode autonome.
    expect(manifest).toMatchObject({ display: 'fullscreen', display_override: ['fullscreen', 'standalone'], start_url: './', scope: './' });
});

it('[E004][E1002] les rubriques du dépôt donnent accès aux contrats, cartes, règles et contributions', () => {
    const documents = {
        'docs/architecture.md': /\| G0 \|/,
        'docs/architecture/README.md': /\]\(\.\.\/architecture\.md\)/,
        'docs/adr/README.md': /\]\(\d{4}-[^)]+\.md\)/,
        'docs/reuse-decisions/inventaire.md': /\]\([^)]+\.md\)/,
        'docs/game-rules/combat.md': /## Dégâts/,
        'docs/content-provenance/illustrations.md': /assets\/provenance\.json/,
        'docs/feuille-de-route.md': /Périmètre \| Sortie attendue/,
        'AGENTS.md': /Moteur pur/
    };
    for (const [file, contenu] of Object.entries(documents)) expect(lire(file), file).toMatch(contenu);
    for (const [folder, pattern] of [
        ['contracts', /\.schema\.json$/],
        ['content/maps', /\.json$/],
        ['content/creatures', /\.json$/],
        ['tests/unit', /\.test\.ts$/]
    ] as const) {
        expect(readdirSync(folder, { recursive: true, encoding: 'utf8' }).some(file => pattern.test(file)), folder).toBe(true);
    }
});

it('[E996] les modèles guident la reproduction et la vérification', () => {
    const issue = lire('.github/ISSUE_TEMPLATE/anomalie.md');
    expect(issue).toMatch(/^---\nname: .+\nabout: .+/);
    for (const section of ['Étapes de reproduction', 'Résultat observé', 'Résultat attendu']) {
        expect(issue).toContain('## ' + section);
    }
    const pr = lire('.github/pull_request_template.md');
    expect(pr).toMatch(/## Vérifications[\s\S]*tests ciblés[\s\S]*fixture/);
    expect(pr).toMatch(/## Ressources[\s\S]*origine, leur licence et leurs transformations/);
});

it('[E1036] les règles, formules et conventions de rejeu sont documentées avec leurs tests', () => {
    const combat = lire('docs/game-rules/combat.md');
    expect(combat).toMatch(/floor\(25 × 1,5\) = 37/);
    expect(combat).toContain('tests/unit/rulesets.test.ts');
    const rejeu = lire('docs/game-rules/rejeu.md');
    expect(rejeu).toMatch(/xoshiro128\*\*[\s\S]*11 520/);
    expect(rejeu).toMatch(/journal facultatif[\s\S]*mêmes événements ordonnés et la même empreinte/);
    expect(rejeu).toContain('tests/unit/rng.test.ts');
    expect(rejeu).toContain('tests/unit/slice.test.ts');
    for (const file of ['rulesets', 'rng', 'slice']) {
        expect(lire(`tests/unit/${file}.test.ts`)).toMatch(/\bit\(/);
    }
});

it('[E260][E262] le projet batch contient les calques, images et tags du manifeste', () => {
    const key = 'p02-pestouille';
    const manifeste = JSON.parse(lire(`assets/export/${key}.manifest.json`)) as {
        animations: string[];
        tags: Record<string, { durations: number[] }>;
    };
    const projet = readFileSync(`assets/aseprite/${key}.aseprite`);
    expect(projet.readUInt32LE(0)).toBe(projet.length);
    expect(projet.readUInt16LE(4)).toBe(0xA5E0);
    expect(projet.readUInt16LE(12)).toBe(32);
    expect(manifeste.animations.length).toBeGreaterThan(1);

    const calques: string[] = [];
    const tags = new Map<string, number[]>();
    const durees: number[] = [];
    const images: number[][] = [];
    const chaine = (bloc: Buffer, offset: number): string =>
        bloc.toString('utf8', offset + 2, offset + 2 + bloc.readUInt16LE(offset));

    // Format natif Aseprite : en-tête de 128 octets, puis cadres de 16 octets
    // d’en-tête et blocs de 6 octets d’en-tête. La CI peut les lire sans l’éditeur.
    let offset = 128;
    while (offset < projet.length) {
        const fin = offset + projet.readUInt32LE(offset);
        expect(fin).toBeGreaterThan(offset + 16);
        expect(fin).toBeLessThanOrEqual(projet.length);
        expect(projet.readUInt16LE(offset + 4)).toBe(0xF1FA);
        durees.push(projet.readUInt16LE(offset + 8));
        const cels: number[] = [];
        images.push(cels);
        for (let pos = offset + 16; pos < fin;) {
            const taille = projet.readUInt32LE(pos);
            expect(taille).toBeGreaterThanOrEqual(6);
            expect(pos + taille).toBeLessThanOrEqual(fin);
            const bloc = projet.subarray(pos + 6, pos + taille);
            switch (projet.readUInt16LE(pos + 4)) {
                case 0x2004:
                    expect(bloc.readUInt16LE(2)).toBe(0);
                    calques.push(chaine(bloc, 16));
                    break;
                case 0x2005: {
                    expect(bloc.readUInt16LE(7)).toBe(2);
                    const longueur = 4 * bloc.readUInt16LE(16) * bloc.readUInt16LE(18);
                    const pixels = inflateSync(bloc.subarray(20), { maxOutputLength: longueur });
                    expect(pixels.length).toBe(longueur);
                    expect(pixels.some((valeur, i) => i % 4 === 3 && valeur > 0)).toBe(true);
                    cels.push(bloc.readUInt16LE(0));
                    break;
                }
                case 0x2018:
                    for (let i = 0, depart = 10; i < bloc.readUInt16LE(0); i++) {
                        const nom = chaine(bloc, depart + 17);
                        tags.set(nom, [bloc.readUInt16LE(depart), bloc.readUInt16LE(depart + 2)]);
                        depart += 19 + bloc.readUInt16LE(depart + 17);
                    }
                    break;
            }
            pos += taille;
        }
        offset = fin;
    }
    expect(calques).toEqual(manifeste.animations);
    expect([...tags.keys()].sort()).toEqual([...manifeste.animations].sort());
    expect(durees.length).toBe(projet.readUInt16LE(6));
    let debut = 0;
    for (const [calque, nom] of manifeste.animations.entries()) {
        const animation = manifeste.tags[nom]!;
        const fin = debut + animation.durations.length;
        expect(tags.get(nom), nom).toEqual([debut, fin - 1]);
        expect(durees.slice(debut, fin), nom).toEqual(animation.durations);
        expect(images.slice(debut, fin), nom).toEqual(animation.durations.map(() => [calque]));
        debut = fin;
    }
    expect(durees.length).toBe(debut);
    expect(lire('tools/assets/projet-animation.lua')).toMatch(/newCel[\s\S]*newTag[\s\S]*saveAs/);
    const decoupe = lire('tools/assets/decouper.py');
    expect(decoupe).toMatch(/def emballer\([\s\S]*--sheet-pack/);
    expect(decoupe).toMatch(/--rembg[\s\S]*emballer\(nom, sprites, EXPORT\)/);
    expect(scripts.scripts['assets:check']).toBe('node scripts/assets-check.ts');
    expect(checks).toMatch(/^\s+- npm run assets:check$/m);
});
