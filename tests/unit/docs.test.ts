// Documentation OSS : fichiers attendus, décisions d'architecture datées, fiches de réutilisation comparatives.
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { campaignRuleset } from '../../apps/web/campaign';
import { manifest } from '../../pwa-manifest';

const read = (file: string): string => readFileSync(file, 'utf8');
const adrs = readdirSync('docs/adr').filter(f => /^\d{4}-.+\.md$/.test(f)).sort();

// Une fiche compare au moins deux candidats dans un tableau, puis dit son choix.
export function reuseProblems(markdown: string, exists: (path: string) => boolean = existsSync): string[] {
    const problems: string[] = [];
    const candidates = /^## Candidats\s*$([\s\S]*?)(?=^## |(?![\s\S]))/m.exec(markdown)?.[1] ?? '';
    const rows = candidates.split('\n').filter(l => /^\|/.test(l) && !/^\|\s*-/.test(l)).slice(1);
    if (rows.length < 2) problems.push('moins de deux candidats dans « ## Candidats »');
    if (!/^## Choix\s*$\n+\S/m.test(markdown)) problems.push('section « ## Choix » absente ou vide');
    if (!/^## Tests de qualification\s*$/m.test(markdown)) problems.push('section « ## Tests de qualification » absente');
    else {
        const section = /^## Tests de qualification\s*$([\s\S]*?)(?=^## |(?![\s\S]))/m.exec(markdown)?.[1] ?? '';
        const cited = [...section.matchAll(/\btests\/[\w./-]+\.(?:test|spec)\.ts\b/g)].map(([path]) => path);
        if (cited.length === 0) problems.push('aucun fichier de test cité dans « ## Tests de qualification »');
        for (const path of cited) if (!exists(path)) problems.push(`fichier de test cité absent : ${path}`);
    }
    return problems;
}

describe('documentation du dépôt', () => {
    it('[E1005][E1004][E1029][E012] fichiers OSS présents : README, CONTRIBUTING, SECURITY, CODE_OF_CONDUCT, NOTICE, LICENSE, LICENSES/', () => {
        for (const f of ['README.md', 'CONTRIBUTING.md', 'SECURITY.md', 'CODE_OF_CONDUCT.md', 'NOTICE.md', 'LICENSE', 'LICENSES/MIT.txt', 'LICENSES/CC-BY-SA-4.0.txt']) {
            expect(existsSync(f), f).toBe(true);
        }
        expect(read('LICENSES/MIT.txt')).toBe(read('LICENSE'));
        expect(read('LICENSES/CC-BY-SA-4.0.txt')).toMatch(/^Attribution-ShareAlike 4\.0 International\n/);
        expect(read('NOTICE.md')).toContain('sbom/pestouille-rpg.cdx.json');
    });
    it('[E001] le titre complet identifie la page d’accueil et la PWA', () => {
        const title = 'Pestouille RPG — Les Chroniques des Sept Flammes';
        const html = read('index.html');
        expect(html).toContain(`<title>${title}</title>`);
        expect(html).toContain(`id="titre" aria-label="${title}"`);
        expect(manifest.name).toBe(title);
    });
    it('[E1044] le README suffit pour cloner, installer, tester et construire', () => {
        const readme = read('README.md');
        expect(readme.split('\n')).toContain('git clone https://forgejo.pingfr.duckdns.org/david/pestouille-rpg.git pestouille-rpg');
        const order = ['git clone', 'npm ci', 'npm test', 'npm run build'].map(c => readme.indexOf(c));
        expect(order.every(i => i >= 0), String(order)).toBe(true);
        expect([...order].sort((a, b) => a - b)).toEqual(order);
        expect(readme).toMatch(/Node\.js 26/);
        expect(read('.nvmrc').trim()).toBe('26');
    });
    it('[E1018] SECURITY.md décrit un signalement privé avec délais', () => {
        const security = read('SECURITY.md');
        expect(security).toMatch(/## Signaler une vulnérabilité/);
        expect(security).toMatch(/ne pas\*\* ouvrir de ticket public/);
        expect(security).toMatch(/sous 7 jours/);
        expect(security).toMatch(/ne garantit pas l['’]absence de vulnérabilités/);
    });
    it('[E035][E984][E1017] une décision d’architecture par fichier, datée, avec contexte, décision et conséquences, indexée', () => {
        expect(adrs.length).toBeGreaterThanOrEqual(8);
        const index = read('docs/adr/README.md');
        for (const f of adrs) {
            const adr = read(join('docs/adr', f));
            expect(adr, f).toMatch(/^- Date : \d{4}-\d{2}-\d{2}$/m);
            for (const section of ['## Contexte', '## Décision', '## Conséquences']) expect(adr, `${f} ${section}`).toContain(section);
            expect(index, f).toContain(`](${f})`);
        }
        expect(adrs.some(f => read(join('docs/adr', f)).includes('signature des releases'))).toBe(true);
    });
    it('[E970][E978][E979][E983][E991] chaque fiche de réutilisation compare au moins deux candidats et dit son choix', () => {
        const fiches = readdirSync('docs/reuse-decisions').filter(f => f.endsWith('.md') && f !== 'inventaire.md').sort();
        const problems = fiches.flatMap(f => reuseProblems(read(join('docs/reuse-decisions', f))).map(p => `${f} : ${p}`));
        expect(problems).toEqual([]);
    });
    it('le contrôle des fiches refuse une fiche à un seul candidat ou sans choix', () => {
        const fiche = (rows: string, choix = '## Choix\n\nA.\n'): string =>
            `# X\n\n## Candidats\n\n| Candidat | Licence |\n|---|---|\n${rows}\n${choix}\n## Tests de qualification\n\ntests/unit/rng.test.ts\n`;
        expect(reuseProblems(fiche('| A | MIT |\n| B | MIT |\n'))).toEqual([]);
        expect(reuseProblems(fiche('| A | MIT |\n'))).toHaveLength(1);
        expect(reuseProblems(fiche('| A | MIT |\n| B | MIT |\n', ''))).toHaveLength(1);
        expect(reuseProblems('# X\n\nDu texte.\n')).toHaveLength(3);
    });
    it('le contrôle des fiches exige des tests de qualification qui existent', () => {
        const fiche = (tests: string): string =>
            `# X\n\n## Candidats\n\n| Candidat | Licence |\n|---|---|\n| A | MIT |\n| B | MIT |\n\n## Choix\n\nA.\n\n## Tests de qualification\n\n${tests}\n`;
        expect(reuseProblems(fiche('`tests/unit/rng.test.ts` : bornes.'))).toEqual([]);
        expect(reuseProblems(fiche('Des tests existent.'))).toEqual(['aucun fichier de test cité dans « ## Tests de qualification »']);
        expect(reuseProblems(fiche('`tests/unit/absent.test.ts`'))).toEqual(['fichier de test cité absent : tests/unit/absent.test.ts']);
    });
    it('[E977][E1028] l’inventaire relie chaque domaine du dépôt à sa fiche', () => {
        const inventory = read('docs/reuse-decisions/inventaire.md');
        for (const f of readdirSync('docs/reuse-decisions').filter(n => n.endsWith('.md') && n !== 'inventaire.md')) {
            expect(inventory, f).toContain(`(${f})`);
        }
    });
    it('[E547][E546] guides de modding et de contribution', () => {
        expect(read('docs/modding.md')).toMatch(/npm run validate:content/);
        expect(read('CONTRIBUTING.md')).toMatch(/npm run hooks:install/);
        for (const gate of ['G0', 'G1', 'G2', 'G3', 'G4', 'G5', 'G6']) expect(read('docs/architecture.md'), gate).toContain(`| ${gate} |`);
    });
});

it('la règle de campagne annoncée correspond au démarrage du jeu', () => {
    const texte = read('docs/game-rules/combat.md');
    expect(texte).toContain(`La campagne de la première flamme utilise \`${campaignRuleset}\` par défaut`);
});
