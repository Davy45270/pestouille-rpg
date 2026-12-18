import { expect, test } from '@playwright/test';

for (const [width, height] of [[390, 844], [360, 740], [1280, 800]] as const) {
    for (const lieu of ['oree', 'source', 'potager', 'prismite']) {
        test(`Cartes de combat à ${lieu} en ${width}×${height}`, async ({ page, isMobile }) => {
            test.skip(isMobile !== (width < 600));
            await page.setViewportSize({ width, height });
            await page.goto(`/?rejeu=combat-${lieu}`);
            await expect(page.locator('#combattants li')).toHaveCount(4);
            await expect(page.locator('#hud .membre')).toHaveCount(4);
            await expect(page.locator('#ouvrir-menus')).toBeVisible();
            await page.evaluate(() => document.fonts.ready);
            const erreurs = await page.locator('#combattants li, #hud .membre').evaluateAll(cartes => {
                const menu = document.querySelector('#ouvrir-menus')!.getBoundingClientRect();
                const erreurs: string[] = [];
                for (const carte of cartes) {
                    const nom = carte.querySelector('strong')!;
                    const r = carte.getBoundingClientRect();
                    if (!r.width || r.left < 0 || r.right > innerWidth || r.top < 0 || r.bottom > innerHeight)
                        erreurs.push(`${nom.textContent} hors écran (${r.left}–${r.right})`);
                    if (r.left < menu.right && menu.left < r.right && r.top < menu.bottom && menu.top < r.bottom)
                        erreurs.push(`Menu sur ${nom.textContent}`);
                    for (const texte of [nom, carte.querySelector('[data-jauge="pv"] > span:first-child')!]) {
                        const t = texte.getBoundingClientRect();
                        if (!texte.clientWidth || texte.scrollWidth > texte.clientWidth || t.left < r.left || t.right > r.right)
                            erreurs.push(`${nom.textContent} : ${texte.textContent} déborde`);
                    }
                }
                return erreurs;
            });
            expect(erreurs).toEqual([]);
        });
    }
}
