import { expect, test, type Page } from '@playwright/test';
import { ouvrir } from './ecrans-outils';

// Relecture du 25/11 (capture 412×488) : sur une page à choix, le parchemin était vide, on ne voyait que le nom et ▼,
// et les deux choix, de largeurs différentes, étaient calés à droite. Chaque page à choix tirée des données montre
// désormais sa question, sans ▼ (qui fermait le dialogue sans réponse), et des choix à largeur égale, sur les 6 formats.
const FORMATS = [[390, 844], [360, 740], [844, 390], [1280, 800], [412, 488], [390, 664]] as const;

async function pagesChoix(page: Page): Promise<string[]> {
    await ouvrir(page, { id: 'aubepin', chemin: '/?rejeu=aubepin', attendre: '#jeu[data-pages-choix]' });
    return (await page.locator('#jeu').getAttribute('data-pages-choix'))!.split(' ');
}

test('[dialogue] les pages à choix viennent des données', async ({ page }) => {
    const pages = await pagesChoix(page);
    expect(pages).toContain('doyen_choix');
    expect(pages.length).toBeGreaterThanOrEqual(10);
});

for (const [largeur, hauteur] of FORMATS) {
    const format = `${largeur}×${hauteur}`;
    test(`[dialogue] ${format} : chaque page à choix montre sa question, sans ▼, choix à largeur égale`, async ({ page }) => {
        await page.setViewportSize({ width: largeur, height: hauteur });
        for (const id of await pagesChoix(page)) {
            await ouvrir(page, { id, chemin: `/?rejeu=aubepin&evenement=${id}`, attendre: '.choix-dialogue [data-choix]' });
            const fiche = page.locator('#fiche[data-ecran="dialogue"]');
            const replique = fiche.locator('.paroles p');
            await expect(replique, `${id} ${format} : question visible`).toBeVisible();
            expect((await replique.innerText()).trim().length, `${id} ${format} : question non vide`).toBeGreaterThan(10);
            await expect(fiche.locator('[data-replique="suivante"]'), `${id} ${format} : pas de ▼ devant les choix`).toBeHidden();
            const choix = await fiche.locator('.choix-dialogue [data-choix]').evaluateAll(els =>
                els.map(el => el.getBoundingClientRect()).map(({ width, right, bottom }) => ({ width, right, bottom })));
            expect(choix.length, `${id} ${format} : choix`).toBeGreaterThanOrEqual(2);
            const largeurs = choix.map(c => c.width);
            expect(Math.max(...largeurs) - Math.min(...largeurs), `${id} ${format} : choix à largeur égale`).toBeLessThanOrEqual(1);
            const panneau = (await fiche.boundingBox())!;
            expect(Math.max(...choix.map(c => c.bottom)), `${id} ${format} : choix dans le panneau`).toBeLessThanOrEqual(panneau.y + panneau.height + 0.5);
            expect(panneau.height / hauteur, `${id} ${format} : panneau sous la moitié`).toBeLessThanOrEqual(0.5);
        }
    });
}
