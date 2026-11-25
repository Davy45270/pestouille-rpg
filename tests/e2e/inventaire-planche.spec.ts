import { expect, test } from '@playwright/test';
import { ecran, ouvrir } from './ecrans-outils';

// Second regard agy (25/11, côte à côte 062395a) : sur le panneau crème de l'inventaire, les cases de la planche
// (découpées sur fond bleu nuit) gardaient leurs coins sombres. Comme Elements 03 : panneau bleu nuit, ruban de titre
// avec le sac, cases sans coin visible, libellés lisibles.
for (const [largeur, hauteur] of [[390, 844], [360, 740], [844, 390], [1280, 800], [412, 488], [390, 664]] as const) {
    test(`[inventaire] ${largeur}×${hauteur} : panneau bleu nuit, ruban au sac, huit cases au moins`, async ({ page }) => {
        await page.setViewportSize({ width: largeur, height: hauteur });
        await ouvrir(page, ecran('inventaire'));
        const r = await page.evaluate(() => {
            const fiche = document.querySelector<HTMLElement>('#fiche[data-ecran="inventaire"]')!;
            const lum = (c: string) => {
                const [r, g, b] = (c.match(/\d+(\.\d+)?/g) ?? ['0', '0', '0']).map(Number);
                return (0.299 * r! + 0.587 * g! + 0.114 * b!) / 255;
            };
            const libelle = fiche.querySelector<HTMLElement>('.inventaire li:not(.case) > span:last-child');
            return {
                fond: lum(getComputedStyle(fiche).backgroundColor),
                titre: [...fiche.querySelectorAll<HTMLElement>('h2 [data-cadre]')].map(e => e.dataset.cadre),
                cases: fiche.querySelectorAll('.inventaire > li').length,
                libelle: libelle ? lum(getComputedStyle(libelle).color) : 1
            };
        });
        expect(r.fond, 'fond bleu nuit').toBeLessThan(0.3);
        expect(r.titre, 'sac dans le ruban de titre').toContain('e03-menu/sprite-menu-objets');
        expect(r.cases, 'cases').toBeGreaterThanOrEqual(8);
        expect(r.libelle, 'libellé clair sur le bleu nuit').toBeGreaterThan(0.7);
    });
}
