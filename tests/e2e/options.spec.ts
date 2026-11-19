import { expect, test } from '@playwright/test';
import { activer, demarrer, lancer } from './outils';

test.use({ bypassCSP: false });

test('[E087] le réglage agrandit le texte et persiste après rechargement', async ({ page }, info) => {
    await demarrer(page, info);
    const options = page.getByRole('button', { name: 'Options' });
    const sortie = page.locator('#actions [data-go]').first();
    await expect(sortie).toHaveCSS('font-size', '16px');
    await activer(page, info, options);
    await page.getByLabel('Taille du texte').selectOption('22');
    await expect(sortie).toHaveCSS('font-size', '22px');
    await page.reload();
    await lancer(page, info);
    await expect(sortie).toHaveCSS('font-size', '22px');
});
