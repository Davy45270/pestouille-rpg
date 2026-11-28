import { expect, test } from '@playwright/test';
import { ouvrir, ecran } from './ecrans-outils';

test('le locuteur nommé du dialogue est visible dans le village', async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 740 });
    await ouvrir(page, ecran('dialogue'));
    const fiche = page.locator('#fiche');
    await expect(page.locator('body')).toHaveAttribute('data-pret', 'oui');
    const nom = await fiche.getAttribute('data-interlocuteur');
    expect(nom).toBeTruthy();
    const locuteurs = await page.evaluate(() => window.__PESTOUILLE_RPG_TEST__!.locuteursVillage());
    expect(locuteurs).toContain(nom);
});

test('la réplique attend le retour de la projection d’Églantine dans le cadre', async ({ page, isMobile }) => {
    test.skip(isMobile, 'redimensionnement du cadre au clavier');
    await page.setViewportSize({ width: 360, height: 740 });
    await ouvrir(page, ecran('dialogue'));
    const fiche = page.locator('#fiche');
    const paroles = fiche.locator('.paroles p');
    await expect(fiche).toHaveAttribute('data-interlocuteur', 'eglantine');
    await expect(paroles).toBeVisible();
    await page.setViewportSize({ width: 16, height: 740 });
    await expect(fiche).not.toHaveAttribute('data-interlocuteur', 'eglantine');
    await expect(paroles).toBeHidden();
    await page.setViewportSize({ width: 360, height: 740 });
    await expect(fiche).toHaveAttribute('data-interlocuteur', 'eglantine');
    await expect(paroles).toBeVisible();
});
