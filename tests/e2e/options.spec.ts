import { expect, test } from '@playwright/test';
import { demarrer, lancer, ouvrirMenu } from './outils';

test('[E087] le réglage agrandit le texte et persiste après rechargement', async ({ page }, info) => {
    await demarrer(page, info);
    // Le bouton du menu suit la taille de texte réglée (1rem).
    const sortie = page.locator('#ouvrir-menus');
    await expect(sortie).toHaveCSS('font-size', '16px');
    await ouvrirMenu(page, info, 'Options');
    await page.getByLabel('Taille du texte').selectOption('22');
    await expect(sortie).toHaveCSS('font-size', '22px');
    await page.reload();
    await lancer(page, info);
    await expect(sortie).toHaveCSS('font-size', '22px');
});
