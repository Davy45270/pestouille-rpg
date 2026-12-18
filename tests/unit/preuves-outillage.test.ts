// Preuves des lignes d'outillage e2e : Playwright au dépôt, joué en CI, au clavier et au doigt, et une couverture e2e
// de chaque interaction proposée au joueur.
import { readdirSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import configPlaywright from '../../playwright.config';

interface ConfigPw {
    testDir?: string; use?: { bypassCSP?: boolean }; webServer?: { command?: string };
    projects?: { name?: string; use?: { hasTouch?: boolean; isMobile?: boolean } }[];
}
const playwright = configPlaywright as unknown as ConfigPw;

const lire = (chemin: string): string => readFileSync(chemin, 'utf8');
const scripts = (JSON.parse(lire('package.json')) as { scripts: Record<string, string>; devDependencies: Record<string, string> });
const e2eYml = lire('.woodpecker/e2e.yml');
const specs = readdirSync('tests/e2e').filter(f => f.endsWith('.spec.ts'));
// Les oracles « à coder » décrivent ce qui manque : ils n'exercent rien et ne comptent pas.
const joues = specs.filter(f => f !== 'preuves-a-coder.spec.ts');
// Seuls les specs comptent : un sélecteur écrit dans un outil partagé mais jamais joué ne prouve rien.
const texteE2e = joues.map(f => lire(`tests/e2e/${f}`)).join('\n');
const commandesYml = e2eYml.split('\n').filter(l => /^\s+- [^&*]/.test(l)).map(l => l.replace(/^\s+- /, '').trim());

describe('Playwright', () => {
    it('[E105] la configuration Playwright est au dépôt et joue tests/e2e sous la CSP de production', () => {
        expect(scripts.devDependencies['@playwright/test']).toMatch(/^\d+\.\d+\.\d+$/);
        expect(playwright.testDir).toBe('tests/e2e');
        expect(playwright.use?.bypassCSP).toBe(false);
        expect(playwright.webServer?.command).toContain('npm run preview');
        expect(specs.length).toBeGreaterThan(0);
    });

    it('[E873] les specs e2e sont configurés pour deux projets : clavier et tactile', () => {
        const projets: Record<string, { hasTouch?: boolean; isMobile?: boolean }> = Object.fromEntries((playwright.projects ?? [])
            .map(p => [p.name ?? '', p.use ?? {}] as const));
        expect(Object.keys(projets).sort()).toEqual(['clavier', 'tactile']);
        expect(projets.clavier?.hasTouch ?? false).toBe(false);
        expect(projets.tactile).toMatchObject({ hasTouch: true, isMobile: true });
        // Les specs choisissent le geste selon le projet : appui au doigt ou touche Entrée.
        expect(lire('tests/e2e/outils.ts')).toMatch(/hasTouch\) await el\.tap\(\)/);
    });

    it('[E233][E900] la CI joue le démarrage sous CSP, puis les specs sélectionnés, dont le smoke en N3', () => {
        expect(scripts.scripts['test:e2e']).toBe('playwright test');
        expect(commandesYml).toContain('npx playwright test tests/e2e/demarrage-csp.spec.ts --project=clavier');
        expect(e2eYml).toMatch(/N1\|N2\|manuel\|N3\)\n(?:[^\n]*\n)*?\s+npx playwright test \$\$SPECS --reporter=list ;;/);
        for (const f of readdirSync('.woodpecker', { recursive: true, withFileTypes: true }).filter(f => f.isFile())) {
            const yaml = readFileSync(`${f.parentPath}/${f.name}`, 'utf8');
            expect(yaml, f.name).not.toMatch(/\bnpm[ \t]+run[ \t]+test:e2e\b/);
            expect(yaml, f.name).not.toMatch(/\bplaywright[ \t]+test\b(?![ \t]+(?:\$\$SPECS|tests\/e2e\/[\w.-]+\.spec\.ts)(?=\s|$))/);
        }
        expect(e2eYml).toMatch(/event: \[pull_request, manual\]/);
        expect(e2eYml).not.toContain('cron');
        // L'étape e2e est une étape du pipeline, liée aux contrôles et déclenchée sur main et les demandes de fusion.
        expect(e2eYml).toMatch(/^depends_on: \[checks\]/m);
        expect(e2eYml).toMatch(/branch: main/);
        expect(e2eYml).toMatch(/image: &playwright mcr\.microsoft\.com\/playwright:v([\d.]+)-noble/);
        const image = /playwright:v([\d.]+)-noble/.exec(e2eYml)?.[1];
        expect(scripts.devDependencies['@playwright/test']).toBe(image);
    });
});

/**
 * Chaque interaction que l'interface propose au joueur, et la marque qu'un spec e2e doit porter pour l'exercer.
 * La liste est confrontée à apps/web/ui.ts : une interaction ajoutée à l'interface sans entrée ici fait rougir.
 */
const INTERACTIONS: Record<string, RegExp> = {
    'data-dir': /data-dir|keyboard\.press\('Arrow/,
    'data-exit': /data-exit/,
    'data-go': /data-go|type: 'move'/,
    'data-collect': /data-collect/,
    'data-rest': /data-rest|'Se reposer'/,
    'data-starting-job': /data-starting-job/,
    'data-claim': /data-claim/,
    'data-lanterne': /data-lanterne/,
    'data-interagir': /data-interagir/,
    'data-commerce': /data-commerce/,
    'data-achat': /data-achat/,
    'data-vente': /data-vente/,
    'data-evolution': /activer\(page, info, [^\n]*data-evolution/,
    'viser une case par appui long': /await appuiLong\(\)/,
    'annuler la visée': /#annuler-case/,
    'data-equiper': /data-equiper/,
    'data-replique': /data-replique="suivante"/,
    'data-choix': /data-choix/,
    'data-target': /data-target/,
    'data-skill': /data-skill/,
    'data-item': /data-item/,
    'data-recruter=oui': /data-recruter="oui"/,
    'data-recruter=non': /data-recruter="non"/,
    'data-cmd=attack': /data-cmd="attack"/,
    'data-cmd=skills': /data-cmd="skills"/,
    'data-cmd=items': /data-cmd="items"/,
    'data-cmd=defend': /data-cmd="defend"/,
    'data-cmd=soothe': /data-cmd="soothe"/,
    'data-cmd=flee': /data-cmd="flee"/,
    'data-cmd=back': /data-cmd="back"/,
    'data-cmd=reset_puzzle': /data-cmd="reset_puzzle"/,
    'data-cmd=reset': /data-cmd="reset"|ouvrirMenu\(page, info, 'Nouvelle partie'\)/,
    'menu Nouvelle partie': /ouvrirMenu\(page, info, 'Nouvelle partie'\)/,
    // Lot 1 de la v2 : la scène se pilote au doigt.
    'toucher la scène': /toucher\(page, |touchscreen\.tap/,
    'glisser sur la scène': /Input\.dispatchTouchEvent/,
    'menu Équipement': /ouvrirMenu\(page, info, 'Équipement'\)/,
    'menu Camp': /ouvrirMenu\(page, info, 'Camp'\)/,
    'menu Diagnostic': /ouvrirMenu\(page, info, 'Diagnostic'\)/,
    'menu Objets': /ouvrirMenu\(page, info, 'Objets'\)/,
    'menu Compétences': /ouvrirMenu\(page, info, 'Compétences'\)/,
    'menu Métiers': /ouvrirMenu\(page, info, 'Métiers'\)/,
    'menu Quêtes': /ouvrirMenu\(page, info, 'Quêtes'\)/,
    'menu Carte': /ouvrirMenu\(page, info, 'Carte'\)/,
    'menu Options': /ouvrirMenu\(page, info, 'Options'\)/,
    'Parler': /(name: |menu\(page, info, )'Parler'/,
    'Fermer': /(name: |menu\(page, info, )'Fermer'/,
    'Jouer': /#jouer|demarrer\(/,
    'Continuer': /#continuer|lancer\(page, info, true\)/,
    'option taille-texte': /#taille-texte/,
    'option vitesse-messages': /#vitesse-messages/,
    'option Réduire les animations': /Réduire les animations/,
    'option Contraste renforcé': /Contraste renforcé/,
    'option touches': /Touches de déplacement|legend/,
    'Échap ferme la fiche': /press\('Escape'\)/
};

describe('paquets de l’architecture', () => {
    const manifeste = (dossier: string): { name: string; exports: unknown; dependencies?: Record<string, string> } => JSON.parse(lire(`${dossier}/package.json`)) as { name: string; exports: unknown; dependencies?: Record<string, string> };

    it('[E119] le paquet renderer-phaser est l’adaptateur : lui seul dépend de Phaser et porte la scène', () => {
        const rendu = manifeste('packages/renderer-phaser');
        expect(rendu.name).toBe('@pestouille/renderer-phaser');
        expect(rendu.dependencies).toHaveProperty('phaser');
        expect(rendu.exports).toMatchObject({ '.': './src/view.ts' });
        expect(lire('packages/renderer-phaser/src/view.ts')).toMatch(/extends Phaser\.Scene/);
        // L'interface ne parle à Phaser que par l'adaptateur.
        const web = readdirSync('apps/web').filter(f => f.endsWith('.ts')).map(f => lire(`apps/web/${f}`));
        expect(web.filter(t => /from 'phaser'/.test(t))).toEqual([]);
        expect(web.some(t => /from '@pestouille\/renderer-phaser'/.test(t))).toBe(true);
    });

    it('[E120] le paquet web porte la PWA : page d’entrée, manifeste et service worker générés par le build', () => {
        expect(manifeste('apps/web').name).toBe('@pestouille/web');
        expect(lire('index.html')).toMatch(/<script type="module" src="\/apps\/web\/main\.ts"><\/script>/);
        const vite = lire('vite.config.ts');
        expect(vite).toMatch(/import \{ VitePWA \} from 'vite-plugin-pwa'/);
        expect(vite).toMatch(/VitePWA\(\{[\s\S]*strategies: 'generateSW'[\s\S]*manifest/);
    });
});

describe('interactions', () => {
    it('[E038] chaque interaction proposée par l’interface est exercée par un spec e2e', () => {
        const ui = lire('apps/web/ui.ts');
        // Boutons de l'interface : attributs data-* posés par button(…, { 'data-…': … }).
        const attributs = new Set([...ui.matchAll(/\{\s*'(data-[a-z-]+)'\s*:\s*('[^']*'|[a-zA-Z.]+)/g)].map(m => {
            const valeur = m[2]!.startsWith("'") ? m[2]!.slice(1, -1) : '';
            return m[1] === 'data-cmd' || m[1] === 'data-recruter' ? `${m[1]}=${valeur}` : m[1]!;
        }));
        expect(attributs.size).toBeGreaterThan(10);
        expect([...attributs].filter(a => !(a in INTERACTIONS)), 'interaction de apps/web/ui.ts absente du catalogue').toEqual([]);
        // Menus de l'en-tête : leurs libellés.
        const menus = /const labels[^}]*\{([^}]*)\}/.exec(ui)?.[1] ?? '';
        for (const libelle of [...menus.matchAll(/:\s*'([^']+)'/g)].map(m => m[1]!)) expect(INTERACTIONS, libelle).toHaveProperty([`menu ${libelle}`]);
        // Chaque entrée du catalogue est exercée par au moins un fichier de tests/e2e.
        const absentes = Object.entries(INTERACTIONS).filter(([, motif]) => !motif.test(texteE2e)).map(([nom]) => nom);
        expect(absentes, 'interactions sans e2e').toEqual([]);
        // Le choix de dialogue n'est proposé que si le contenu en offre : aucun aujourd'hui, sinon il lui faudrait un e2e.
        const choix = /"choices"\s*:\s*\[\s*\{/.test(lire('content/scenes/first_flame.json'));
        expect(choix ? /choose_dialogue|data-choix/.test(texteE2e) : true).toBe(true);
    });
});
