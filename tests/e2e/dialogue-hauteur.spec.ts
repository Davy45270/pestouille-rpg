import { expect, test } from '@playwright/test';
import { ecran, ouvrir } from './ecrans-outils';

// Second regard agy (25/11, côte à côte 062395a) : en 1280×800, le panneau de dialogue dépassait la moitié de la
// hauteur, avec un portrait géant crénelé et un grand vide. Il reste sous la moitié de l'écran sur les 6 formats.
for (const [largeur, hauteur] of [[390, 844], [360, 740], [844, 390], [1280, 800], [412, 488], [390, 664]] as const) {
    for (const id of ['dialogue', 'dialogue-pestouille'] as const) {
        test(`[dialogue] ${id} en ${largeur}×${hauteur} : panneau sous la moitié de la hauteur`, async ({ page }) => {
            await page.setViewportSize({ width: largeur, height: hauteur });
            await ouvrir(page, id === 'dialogue' ? ecran(id)
                : { id, chemin: '/?rejeu=dialogue-pestouille', attendre: '[data-ecran=dialogue] [data-expression]' });
            const boite = (await page.locator('#fiche[data-ecran="dialogue"]').boundingBox())!;
            expect(boite.height, `hauteur du panneau (écran ${hauteur})`).toBeLessThanOrEqual(0.5 * hauteur);
            const texte = (await page.locator('.dialogue .paroles').boundingBox())!;
            expect(texte.height, 'paroles visibles').toBeGreaterThan(30);
        });
    }
}
