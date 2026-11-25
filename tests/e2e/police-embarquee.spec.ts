import { expect, test } from '@playwright/test';
import { ECRANS, ouvrir } from './ecrans-outils';

// Police embarquée (25/11) : le jeu était en `system-ui, sans-serif`. D8 (journal à lignes entières) n'était vrai que
// pour DejaVu Sans, la police de l'image CI ; sur Zalman (Noto Sans), une ligne du journal n'en montrait que 19 px sur
// 20 en 390×844, et un téléphone (Roboto, SF) a encore d'autres métriques. Le jeu embarque Nunito (OFL 1.1, woff2
// auto-hébergé) : mêmes métriques en CI, sur Zalman et sur tous les téléphones.
for (const ecran of ECRANS.filter(e => ['titre', 'foret', 'combat', 'dialogue'].includes(e.id))) {
    test(`[police] ${ecran.id} : texte en Nunito embarquée, chargée avant le premier rendu mesuré`, async ({ page }) => {
        const polices: string[] = [];
        page.on('request', requete => { if (/\.woff2(\?|$)/u.test(requete.url())) polices.push(requete.url()); });
        await ouvrir(page, ecran);
        const etat = await page.evaluate(() => ({
            pret: document.fonts.status,
            normal: document.fonts.check('400 16px Nunito'),
            gras: document.fonts.check('700 16px Nunito'),
            famille: getComputedStyle(document.body).fontFamily,
            chargees: [...document.fonts].filter(f => f.family.replace(/"/gu, '') === 'Nunito' && f.status === 'loaded')
                .map(f => f.weight).sort(),
            premierRendu: document.documentElement.dataset.policePrete ?? null
        }));
        expect(etat.famille.replace(/"/gu, '').split(',')[0]?.trim(), 'famille de body').toBe('Nunito');
        expect(etat.pret, 'document.fonts').toBe('loaded');
        expect(etat.normal && etat.gras, 'Nunito 400 et 700 disponibles').toBe(true);
        expect(etat.chargees, 'faces Nunito chargées').toContain('400');
        expect(etat.premierRendu, 'premier rendu après document.fonts.ready').toBe('oui');
        const origine = new URL(page.url()).origin;
        expect(polices.length, 'au moins un woff2 demandé').toBeGreaterThan(0);
        expect(polices.filter(url => !url.startsWith(origine)), 'woff2 servis par le jeu lui-même').toEqual([]);
    });
}
