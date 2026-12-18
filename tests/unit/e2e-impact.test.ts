// Sélection des e2e par impact (scripts/e2e-impact.ts) : un spec ou une zone connue rejoue ses specs, tout fichier non
// classé ou de configuration lance le smoke, une fusion à l'arbre de la tête de PR hérite de ses e2e.
import { execFileSync } from 'node:child_process';
import { existsSync, mkdtempSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, describe, expect, it } from 'vitest';
import { basePR, baseCi, manual, select, teteHeritee, LIGHT_SPECS, ZONES } from '../../scripts/e2e-impact.ts';

const racine = process.cwd();
const specs = readdirSync('tests/e2e').filter(f => f.endsWith('.spec.ts')).map(f => f.slice(0, -8));

describe('sélection par impact', () => {
    it('chaque spec de ZONES existe', () => {
        for (const [motif, liste] of ZONES) for (const s of liste) expect(specs, `${String(motif)} → ${s}`).toContain(s);
    });
    it.each([
        ['packages/content/src/game-data.ts', ['choix-dialogue']],
        ['content/scenes/first_flame.json', ['choix-dialogue']],
        ['content/dialogues/first_flame.json', ['choix-dialogue', 'personnages-et-jauges']],
        ['packages/characters/src/progression.ts', ['personnages-et-jauges']],
        ['packages/renderer-phaser/src/sprites.ts', ['personnages-et-jauges']],
        ['apps/web/mise-a-jour.ts', ['hors-ligne']],
        ['apps/web/options.ts', ['options', 'accessibilite', 'parcours']],
    ] as const)('--files %s sélectionne les specs exercées par la page', (source, attendues) => {
        expect(existsSync(source)).toBe(true);
        const sortie = execFileSync(process.execPath, ['scripts/e2e-impact.ts', '--files', source], { encoding: 'utf8' });
        const selection = sortie.trim().split('\n').map(l => l.trim()).filter(l => l.endsWith('.spec.ts'));
        for (const nom of attendues) expect(selection).toContain(`tests/e2e/${nom}.spec.ts`);
        expect(selection.length).toBeLessThanOrEqual(specs.length * 0.30);
    });
    it('un fichier de vue du village rejoue les specs du village, pas la suite', () => {
        const r = select(['packages/renderer-phaser/src/village.ts'], racine);
        expect(r.level).toBe('N1');
        expect(r.specs).toContain('tests/e2e/village-v2.spec.ts');
        expect(r.specs).toContain('tests/e2e/parcours.spec.ts');
        expect(r.specs.length).toBeLessThan(specs.length);
    });
    it('configuration globale, dépendances, CI, fichier non classé ou base absente : smoke N3', () => {
        expect(LIGHT_SPECS.length).toBeGreaterThan(0);
        expect(LIGHT_SPECS.length).toBeLessThanOrEqual(2);
        const smoke = LIGHT_SPECS.map(s => `tests/e2e/${s}.spec.ts`).sort();
        for (const f of ['vite.config.ts', 'package.json', 'package-lock.json', 'playwright.config.ts', '.woodpecker/e2e.yml',
            'apps/web/main.ts', 'packages/renderer-phaser/src/view.ts', 'scripts/e2e-impact.ts', 'tests/e2e/rejeux-assets.json']) {
            expect(select([f], racine), f).toMatchObject({ level: 'N3', specs: smoke });
        }
        expect(select(null, racine)).toMatchObject({ level: 'N3', specs: smoke });
        expect(select(['tests/e2e/options.spec.ts', 'package.json'], racine)).toMatchObject({ level: 'N3', specs: smoke });
    });
    it('une sélection qui couvre tous les specs conserve son niveau et sa liste', () => {
        const fichiers = [...specs].sort().map(s => `tests/e2e/${s}.spec.ts`);
        expect(select(fichiers, racine)).toMatchObject({ level: 'N1', specs: fichiers });
        expect(select([...fichiers, 'tests/e2e/opacite-sprites.ts'], racine)).toMatchObject({ level: 'N2', specs: fichiers });
    });
    it('un spec supprimé laisse le smoke dans la sélection N1', () => {
        expect(select(['tests/e2e/supprime.spec.ts'], racine)).toMatchObject({
            level: 'N1', specs: LIGHT_SPECS.map(s => `tests/e2e/${s}.spec.ts`).sort(),
        });
    });
    it('une sélection manuelle vide est refusée', () => {
        expect(() => manual(' , ', racine)).toThrow('sélection manuelle vide');
    });
    it('un spec modifié est toujours rejoué ; sa référence de capture aussi', () => {
        expect(select(['tests/e2e/options.spec.ts'], racine).specs).toContain('tests/e2e/options.spec.ts');
        expect(select(['tests/e2e/preuves-rendu.spec.ts-snapshots/scene-test-1280x800-clavier-linux.png'], racine).specs)
            .toContain('tests/e2e/preuves-rendu.spec.ts');
    });
    it('documentation et tests Vitest seuls : aucun e2e ; une aide Vitest importée par un spec rejoue ce spec', () => {
        expect(select(['docs/adr/x.md', 'README.md', 'tests/unit/combat.test.ts'], racine)).toMatchObject({ level: 'N0', specs: [] });
        expect(select(['tests/unit/slice-bot.ts'], racine).level).toBe('N1');
    });
    it('une aide e2e partagée rejoue les specs qui l’importent', () => {
        const r = select(['tests/e2e/opacite-sprites.ts'], racine);
        expect(r.level).toBe('N2');
        expect(r.specs.length).toBeGreaterThan(1);
    });
});

describe('base du diff et héritage après fusion', () => {
    const d = mkdtempSync(join(tmpdir(), 'e2e-impact-'));
    const git = (...a: string[]): string => execFileSync('git', a, { cwd: d, encoding: 'utf8' }).trim();
    git('init', '-q', '-b', 'main');
    git('config', 'user.email', 'ci@example.invalid'); git('config', 'user.name', 'ci');
    const ecrire = (f: string, t: string): void => { writeFileSync(join(d, f), t); git('add', f); };
    ecrire('a.txt', '1'); git('commit', '-qm', 'départ');
    git('checkout', '-qb', 'pr'); ecrire('a.txt', '2'); git('commit', '-qm', 'travail');
    const tete = git('rev-parse', 'HEAD');
    git('checkout', '-q', 'main');
    git('merge', '-q', '--no-ff', 'pr', '-m', "Merge pull request 'x' (#1) from pr into main");
    const fusion = git('rev-parse', 'HEAD');
    afterAll(() => rmSync(d, { recursive: true, force: true }));

    it('fusion à l’arbre de la tête de PR : niveau H, source = cette tête', () => {
        expect(teteHeritee(d)).toBe(tete);
    });
    it('fusion qui apporte autre chose que la tête de PR : pas d’héritage, base = premier parent', () => {
        git('checkout', '-qb', 'pr2', 'main~1'); ecrire('b.txt', 'b'); git('commit', '-qm', 'autre');
        git('checkout', '-q', 'main'); ecrire('c.txt', 'c'); git('commit', '-qm', 'direct');
        git('merge', '-q', '--no-ff', 'pr2', '-m', "Merge pull request 'y' (#2) from pr2 into main");
        expect(teteHeritee(d)).toBeNull();
        expect(baseCi('push', d)).toBe(git('rev-parse', 'HEAD^1'));
    });
    it('PR : base = dernière fusion de main dans son historique ; cron sans base = smoke N3', () => {
        git('checkout', '-qb', 'pr3', fusion); ecrire('d.txt', 'd'); git('commit', '-qm', 'travail 3');
        expect(basePR(d)).toBe(fusion);
        expect(baseCi('cron', d)).toBeNull();
    });
});
