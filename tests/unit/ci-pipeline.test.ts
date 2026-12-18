// Structure de la CI Woodpecker : ordre de la stratégie de tests, une étape par porte G0–G6, porte rouge = pipeline rouge.
import { readdirSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import config, { COVERAGE_TARGETS } from '../../vitest.config';
import playwright from '../../playwright.config';
import { classify, COVERED, SUITES, suiteFiles } from '../../scripts/ci-suite';

interface Step { name: string; body: string; commands: string[] }
export function steps(yaml: string): Step[] {
    const section = yaml.slice(yaml.indexOf('\nsteps:'));
    return section.split(/\n {2}- name: /).slice(1).map(chunk => {
        const [first = '', ...rest] = chunk.split('\n');
        const body = rest.join('\n');
        const commandBlock = body.split('\n    commands:\n')[1] ?? '';
        const commands = commandBlock.split('\n').filter(l => /^ {6}- /.test(l)).map(l => l.replace(/^ {6}- /, '').trim());
        return { name: first.trim(), body, commands };
    });
}
const checksYaml = readFileSync('.woodpecker/checks.yml', 'utf8');
const checks = steps(checksYaml);
const e2e = readFileSync('.woodpecker/e2e.yml', 'utf8');
const scripts = (JSON.parse(readFileSync('package.json', 'utf8')) as { scripts: Record<string, string> }).scripts;
const commandeSelective = 'VITEST_SELECTION=.vitest-select.out npm run';
const index = (pattern: RegExp): number => checks.findIndex(s => s.commands.some(c => pattern.test(c)));

describe('pipeline Woodpecker', () => {
    it('la passe de nuit exécute uniquement l’audit des dépendances', () => {
        const audit = readFileSync('.woodpecker/audit-nuit.yml', 'utf8');
        const triggers = /^when:\n((?: +[^\n]*\n)+)/m;
        expect(audit.match(triggers)?.[1]).toBe('  - event: cron\n');
        for (const pipeline of [checksYaml, e2e]) {
            const when = pipeline.match(triggers)?.[1];
            expect(when).toContain('- event: [pull_request, manual]');
            expect(when).not.toMatch(/\bcron\b/);
        }
        expect(audit).not.toMatch(/^depends_on:/m);
        const auditSteps = steps(audit);
        expect(auditSteps.map(s => s.name)).toEqual(['npm ci', 'vulnérabilités']);
        expect(auditSteps.map(s => s.commands)).toEqual([
            ['npm ci --ignore-scripts'],
            ['npm run check:audit'],
        ]);
        expect(auditSteps.flatMap(s => s.commands).join('\n')).not.toMatch(/test|build|playwright|vitest|e2e/i);
    });
    it('sélectionne les tests Vitest après npm ci avec le même historique que les e2e', () => {
        const clone = (pipeline: string): string | undefined => pipeline.match(/^clone:\n([\s\S]*?)\nsteps:/m)?.[1];
        expect(clone(checksYaml)).toBeDefined();
        expect(clone(checksYaml)?.replace(/^ +#.*\n/gm, '')).toBe(clone(e2e)?.replace(/^ +#.*\n/gm, ''));
        expect(checks.slice(0, 2).map(s => s.name)).toEqual(['npm ci', 'sélection vitest']);
        expect(checks[1]?.commands).toEqual(['node scripts/vitest-base.ts']);
        const commandes = checks.flatMap(s => s.commands).filter(c => c.includes('npm run test:suite'));
        expect(commandes).toEqual(SUITES.map(suite => `${commandeSelective} test:suite -- ${suite}`));
        expect(checks.flatMap(s => s.commands)).toContain('npm run --if-present test:levels');
    });
    it('[E033][E104][E108][E461][E036][E1032][E462] lint → typecheck → schémas → unitaires → propriétés → golden → simulation → build → SBOM → scans', () => {
        const order = [/^npm ci$/, /node scripts\/vitest-base\.ts$/, /npm run lint$/, /npm run typecheck$/, /npm run validate:content/, /test:suite -- schemas/,
            /test:suite -- unit$/, /test:suite -- property$/, /test:suite -- golden$/, /test:suite -- simulation$/, /npm run build$/,
            /npm run sbom:check/, /check:licenses/, /check:audit/, /gitleaks git/];
        const positions = order.map(index);
        expect(positions.every(p => p >= 0), String(positions)).toBe(true);
        expect([...positions].sort((a, b) => a - b)).toEqual(positions);
        expect(scripts.test).toMatch(/^vitest run\b/);
        expect(scripts['test:suite']).toBe('node scripts/ci-suite.ts');
        expect(config.test?.include).toContain('tests/unit/*.test.ts');
        expect(suiteFiles('unit').length).toBeGreaterThan(0);
        expect(readFileSync('eslint.config.mjs', 'utf8')).toMatch(/typescript-eslint/);
        expect(scripts.lint).toMatch(/^oxlint --max-warnings=0 && eslint --max-warnings=0 \.$/);
    });
    it('[E143] ordre du pipeline du lint au contrôle des licences et de la taille après le smoke Playwright', () => {
        expect(e2e).toMatch(/^depends_on: \[checks\]$/m);
        const licences = checks.find(s => s.name.startsWith('G0 '))!;
        expect(licences.commands).toContain('npm run check:licenses');
        expect(licences.body).toContain('when: *toujours');
        expect(checksYaml).not.toMatch(/npx playwright test/);
        const commandes = checks.flatMap(s => s.commands);
        const ordre = ['npm run lint', 'npm run typecheck', 'npm run validate:content',
            ...['schemas', 'unit', 'property', 'golden'].map(suite => `${commandeSelective} test:suite -- ${suite}`),
            'npm run build'];
        expect(commandes.filter(c => ordre.includes(c))).toEqual(ordre);
        const etapes = steps(e2e);
        const smoke = etapes.findIndex(s => s.commands.includes('npx playwright test tests/e2e/demarrage-csp.spec.ts --project=clavier'));
        expect(smoke).toBeGreaterThanOrEqual(0);
        expect(etapes[smoke + 1]?.commands).toEqual(['npm run check:licenses', 'npm run assets:check']);
    });
    it('[E901][E902][E903][E904][E905][E906][E907][E909] une étape nommée par porte automatique G0–G6, aucune pour G7 (manuelle)', () => {
        for (const gate of ['G0', 'G1', 'G2', 'G3', 'G4', 'G6']) expect(checks.filter(s => s.name.startsWith(`${gate} `)), gate).toHaveLength(1);
        expect(e2e).toMatch(/- name: G5 /);
        expect(checks.some(s => s.name.startsWith('G7'))).toBe(false);
        expect(checks.find(s => s.name.startsWith('G0'))?.commands).toContain('npm run check:licenses');
        expect(checks.find(s => s.name.startsWith('G1'))?.commands).toEqual(['npm run validate:content', `${commandeSelective} test:suite -- schemas`]);
        expect(checks.find(s => s.name.startsWith('G2'))?.commands).toEqual([`${commandeSelective} test:coverage`, `${commandeSelective} test:suite -- acceptance`]);
        expect(checks.find(s => s.name.startsWith('G3'))?.commands).toEqual([`${commandeSelective} test:suite -- atlas`]);
        expect(checks.find(s => s.name.startsWith('G4'))?.commands).toEqual([`${commandeSelective} test:suite -- simulation`,
            'npm run test:ci -- tests/ci/rencontres.test.ts --silent=false']);
        expect(checks.find(s => s.name.startsWith('G6'))?.commands).toEqual(['npm run test:ci -- tests/ci/dist.test.ts']);
    });
    it('[E139] le démarrage sous la CSP de production a son étape, avant les autres e2e, sur la même image préparée', () => {
        const e2eSteps = steps(e2e);
        expect(e2eSteps.map(s => s.name)).toEqual(['G5 sélection par impact', 'G5 démarrage sous CSP',
            'Licences et taille des assets', 'G5 e2e et captures']);
        const [selection, csp, , g5] = e2eSteps as [Step, Step, Step, Step];
        expect(selection.commands).toEqual([expect.stringMatching(/^node scripts\/e2e-impact\.ts --event "\$\$\{CI_PIPELINE_EVENT\}" .*--out \.e2e-select\.out$/)]);
        expect(csp.commands.slice(1)).toEqual(['npm run build', 'npx playwright test tests/e2e/demarrage-csp.spec.ts --project=clavier']);
        expect(csp.body).toMatch(/image: &playwright mcr\.microsoft\.com\/playwright:v\d+\.\d+\.\d+-noble\n/);
        expect(csp.body).toMatch(/PW_IMAGE: \*playwright/);
        // Mêmes polices et même contrôle de version que G5 : une seule préparation, partagée par ancre.
        expect(csp.commands[0]).toBe('&preparer |');
        for (const attendu of [/dejavu-fonts-ttf@2\.37\.3/, /fc-match/, /npm ci/, /versions divergentes/]) expect(csp.body).toMatch(attendu);
        expect(csp.body.indexOf('npm ci')).toBeLessThan(csp.body.indexOf('versions divergentes'));
        expect(g5.body).toMatch(/image: \*playwright/);
        // Sélection par impact : H et N0 sortent avant tout navigateur ; N3 joue le smoke.
        expect(g5.commands).toEqual(['|', '*preparer', 'npm run build', '|']);
        expect(g5.body).toMatch(/N1\|N2\|manuel\|N3\)\n\s+\[ -n "\$\$SPECS" \] \|\| \{ [^\n]*exit 1; \}\n[^\n]*\n\s+npx playwright test \$\$SPECS --reporter=list ;;/);
        for (const f of readdirSync('.woodpecker', { recursive: true, withFileTypes: true }).filter(f => f.isFile())) {
            const yaml = readFileSync(`${f.parentPath}/${f.name}`, 'utf8');
            expect(yaml, f.name).not.toMatch(/\bnpm[ \t]+run[ \t]+test:e2e\b/);
            expect(yaml, f.name).not.toMatch(/\bplaywright[ \t]+test\b(?![ \t]+(?:\$\$SPECS|tests\/e2e\/[\w.-]+\.spec\.ts)(?=\s|$))/);
        }
        expect(g5.body).toMatch(/\*\) echo "sélection illisible[^\n]*exit 1 ;;/);
        expect(e2e).toMatch(/depth: 0\n\s+partial: false/);
        // Aucun échec ignoré : le rouge de l'étape CSP arrête les e2e.
        expect(e2e).not.toMatch(/failure:\s*ignore|\|\|\s*true|set \+e|status: \[success, failure\]/);
    });
    it('[E139] tous les e2e tournent sous la CSP de production : aucun contournement, ni global ni par spec', () => {
        expect(playwright.use?.bypassCSP).toBe(false);
        for (const p of playwright.projects ?? []) expect(p.use?.bypassCSP, p.name).not.toBe(true);
        for (const f of readdirSync('tests/e2e').filter(n => n.endsWith('.ts'))) expect(readFileSync(`tests/e2e/${f}`, 'utf8'), f).not.toMatch(/bypassCSP\s*:\s*true|addStyleTag|addScriptTag/);
    });
    it('[E910][E238] une porte rouge rend le pipeline rouge : aucun échec ignoré, les e2e attendent les contrôles', () => {
        expect(checksYaml).not.toMatch(/failure:\s*ignore|\|\|\s*true|set \+e/);
        // Après npm ci, chaque étape tourne même si une précédente a échoué : le verdict de chaque porte reste visible.
        for (const s of checks.slice(1)) expect(s.body, s.name).toMatch(/when: \*toujours|when: &toujours/);
        expect(checksYaml).toMatch(/when: &toujours\n\s+- status: \[success, failure\]/);
        expect(e2e).toMatch(/^depends_on: \[checks\]$/m);
        const hostLabel = /^labels:[ \t]*\r?\n(?:[ \t]+[^\r\n]*\r?\n)*?[ \t]+host:[ \t]+(\S+)[ \t]*\r?$/m;
        const checksHost = checksYaml.match(hostLabel)?.[1];
        expect(checksHost, 'label host dans checks.yml').toBeDefined();
    });
    it('[E1037][E1052] le build est reconstruit et son empreinte comparée', () => {
        const build = checks.find(s => s.name === 'build')?.body ?? '';
        expect(build).toMatch(/avant=\$\(empreinte_dist\)[\s\S]*npm run build[\s\S]*apres=\$\(empreinte_dist\)[\s\S]*test "\$\$avant" = "\$\$apres"/);
    });
    it('[E1012][E881][E912] gitleaks scanne l’historique et les artefacts (SBOM, dist), puis sa contre-épreuve tourne', () => {
        const secrets = checks.find(s => s.name === 'secrets')?.commands.join('\n') ?? '';
        expect(secrets).toMatch(/gitleaks git \. .*--exit-code 1/);
        expect(secrets).toMatch(/gitleaks dir sbom/);
        expect(secrets).toMatch(/gitleaks dir dist/);
        expect(secrets).toMatch(/cp "\$\(command -v gitleaks\)" \.tools\/gitleaks/);
        const nodeRegistry = checksYaml
            .match(/^ {4}image: &node ([^/\s]+)\/dockerhub\/library\/node:26[ \t]*\r?$/m)?.[1];
        expect(nodeRegistry, 'registre de l’image node').toBeDefined();
        const secretsImage = checks.find(s => s.name === 'secrets')?.body
            .match(/^ {4}image: (\S+)[ \t]*\r?$/m)?.[1];
        expect(secretsImage).toBe(`${nodeRegistry}/dockerhub/zricethezav/gitleaks:v8.30.1`);
        expect(checks.find(s => s.name === 'secrets, contre-épreuve')?.commands).toEqual(['GITLEAKS_BIN=.tools/gitleaks npm run test:ci -- tests/ci/secrets.test.ts']);
        // La CI des jeux est locale : aucune étape ne télécharge depuis github.com.
        expect(checksYaml).not.toMatch(/github\.com|gitleaks-install/);
        expect(scripts['hooks:install']).toBe('git config core.hooksPath .githooks');
        expect(readFileSync('.githooks/pre-commit', 'utf8')).toMatch(/git --pre-commit --staged --redact/);
    });
    it('[E1033][E1008] le SBOM est contrôlé à chaque pipeline et son empreinte est journalisée', () => {
        expect(checks.find(s => s.name === 'SBOM')?.commands).toEqual(['npm run sbom:check', 'sha256sum sbom/pestouille-rpg.cdx.json']);
        expect(scripts.sbom).toBe('node scripts/sbom.ts');
        expect(scripts['sbom:check']).toBe('node scripts/sbom.ts --check');
    });
    it('[E1015][E880] versions épinglées : lockfile présent, aucune plage de version dans package.json', () => {
        const manifest = JSON.parse(readFileSync('package.json', 'utf8')) as Record<string, Record<string, string>>;
        for (const [name, version] of Object.entries({ ...manifest.dependencies, ...manifest.devDependencies })) expect(version, name).toMatch(/^\d+\.\d+\.\d+$/);
        expect((JSON.parse(readFileSync('package-lock.json', 'utf8')) as { lockfileVersion: number }).lockfileVersion).toBe(3);
    });
});

describe('suites de tests', () => {
    it('[E231][E232][E872] chaque fichier de tests/unit appartient à exactement une suite, aucune suite vide', () => {
        const all = SUITES.flatMap(s => suiteFiles(s));
        expect(new Set(all).size).toBe(all.length);
        for (const s of SUITES) expect(suiteFiles(s).length, s).toBeGreaterThan(0);
        expect(suiteFiles('property').length).toBeGreaterThanOrEqual(3);
    });
    it('[E232] un fichier qui importe fast-check va en propriétés, sauf suite déclarée', () => {
        expect(classify('tests/unit/neuf.test.ts', "import fc from 'fast-check';")).toBe('property');
        expect(classify('tests/unit/neuf.test.ts', "import { it } from 'vitest';")).toBe('unit');
        expect(classify('tests/unit/simulation.test.ts', "import fc from 'fast-check';")).toBe('simulation');
        expect(classify('tests/unit/golden.test.ts', '')).toBe('golden');
    });
    it('[E239] couverture de branches cœur/combat/quêtes ≥ 95 %, appliquée à la fusion locale des suites', () => {
        expect(config.test?.coverage).toMatchObject({ provider: 'v8', include: COVERAGE_TARGETS, thresholds: { branches: 95 } });
        for (const file of COVERAGE_TARGETS) expect(() => readFileSync(file)).not.toThrow();
        expect(COVERAGE_TARGETS.filter(f => /\/(?:combat|quests|rng)\.ts$/.test(f))).toHaveLength(3);
        expect(scripts['test:coverage']).toBe('node scripts/ci-suite.ts --coverage');
        expect(COVERED).toEqual(['schemas', 'unit', 'property', 'golden']);
    });
});
