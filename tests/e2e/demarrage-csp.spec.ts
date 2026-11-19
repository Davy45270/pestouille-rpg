// Garde de démarrage sous la CSP de production : le build servi (`dist/`, `vite preview`) doit atteindre son premier
// écran jouable sans que le navigateur refuse quoi que ce soit au titre de la politique de sécurité du contenu.
//
// - CSP appliquée deux fois, comme en production : le `<meta>` injecté au build par `csp.ts` et l'en-tête HTTP
//   `Content-Security-Policy` posé par `preview.headers` dans `vite.config.ts`, de valeur `CSP` importée de `csp.ts`.
// - `bypassCSP: false` : la configuration Playwright la contourne par défaut pour les mesures de contraste.
// - Premier écran jouable : `#jouer` visible et actif (contrat DOM de `ecrans.spec.ts`). `#titre` est `hidden` dans
//   `index.html` et n'est montré que par le script du jeu : un script refusé ou planté laisse `#jouer` invisible.
// - Échec sur toute erreur de console qui parle de CSP, d'`EvalError` ou d'`unsafe-eval`, sur tout
//   `securitypolicyviolation` (écouteur posé avant le premier script par `addInitScript`) et sur tout `pageerror`.
import { expect, test, type Page } from '@playwright/test';
import { CSP } from '../../csp.ts';

test.use({ bypassCSP: false });

const MOTIFS_CSP = /Content Security Policy|EvalError|unsafe-eval/i;
const DELAI_DEMARRAGE = 60_000;

interface Violation { directive: string; bloque: string; source: string; ligne: number }

/** Collecte les erreurs de console liées à la CSP, les exceptions de page et les violations CSP de la page. */
async function surveiller(page: Page): Promise<{ console: string[]; exceptions: string[]; violations: () => Promise<Violation[]> }> {
    const console: string[] = [];
    const exceptions: string[] = [];
    page.on('console', m => { if (MOTIFS_CSP.test(m.text())) console.push(`[${m.type()}] ${m.text()}`); });
    page.on('pageerror', e => { exceptions.push(`${e.name}: ${e.message}`); });
    await page.addInitScript(() => {
        const liste: { directive: string; bloque: string; source: string; ligne: number }[] = [];
        (window as unknown as { __violationsCsp: typeof liste }).__violationsCsp = liste;
        document.addEventListener('securitypolicyviolation', e => {
            liste.push({ directive: e.violatedDirective, bloque: e.blockedURI, source: e.sourceFile, ligne: e.lineNumber });
        });
    });
    const violations = (): Promise<Violation[]> =>
        page.evaluate(() => (window as unknown as { __violationsCsp?: Violation[] }).__violationsCsp ?? []);
    return { console, exceptions, violations };
}

test('[E139] le serveur de prévisualisation sert l’en-tête CSP de production, et le build garde son <meta>', async ({ request, page }) => {
    const r = await request.get('/');
    expect(r.ok()).toBe(true);
    expect(r.headers()['content-security-policy']).toBe(CSP);
    // Le <meta> est lu dans le DOM : le build échappe les apostrophes de l'attribut (&#39;).
    await page.route('**/*', route => route.request().resourceType() === 'document' ? route.continue() : route.abort());
    await page.goto('/');
    await expect(page.locator('meta[http-equiv="Content-Security-Policy"]')).toHaveAttribute('content', CSP);
});

test('[E139] le jeu atteint son premier écran jouable sous la CSP de production', async ({ page }) => {
    const s = await surveiller(page);
    const reponse = await page.goto('/');
    expect(reponse?.headers()['content-security-policy']).toBe(CSP);
    const jouer = page.locator('#jouer');
    try {
        await expect(jouer, '#jouer visible').toBeVisible({ timeout: DELAI_DEMARRAGE });
        await expect(jouer, '#jouer actif').toBeEnabled();
        await page.evaluate(() => document.fonts.ready.then(() => undefined));
    } finally {
        // Le verdict CSP passe avant celui de l'écran : c'est lui qui nomme la cause quand le jeu ne démarre pas.
        // Les trois sources sont rapportées ensemble (expect.soft) : chacune est un défaut à elle seule.
        const violations = await s.violations().catch(() => [] as Violation[]);
        expect.soft(s.exceptions, 'exceptions de page').toEqual([]);
        expect.soft(s.console, 'erreurs de console liées à la CSP').toEqual([]);
        expect.soft(violations, 'événements securitypolicyviolation').toEqual([]);
    }
});
