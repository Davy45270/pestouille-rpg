import { expect, test } from '@playwright/test';
import { demarrer, lancer, ouvrirMenu } from './outils';

test('[E087] le réglage agrandit le texte et persiste après rechargement', async ({ page }, info) => {
    await demarrer(page, info);
    const sortie = page.locator('#actions [data-go]').first();
    await expect(sortie).toHaveCSS('font-size', '16px');
    await ouvrirMenu(page, info, 'Options');
    await page.getByLabel('Taille du texte').selectOption('22');
    await expect(sortie).toHaveCSS('font-size', '22px');
    await page.reload();
    await lancer(page, info);
    await expect(sortie).toHaveCSS('font-size', '22px');
});
