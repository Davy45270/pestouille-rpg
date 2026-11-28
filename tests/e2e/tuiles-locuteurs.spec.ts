import { expect, test } from '@playwright/test';
import { ouvrir, ecran } from './ecrans-outils';

test('le locuteur nommé du dialogue est visible dans le village', async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 740 });
    await ouvrir(page, ecran('dialogue'));
    const fiche = page.locator('#fiche');
    const nom = await fiche.getAttribute('data-interlocuteur');
    expect(nom).toBeTruthy();
    const locuteurs = await page.evaluate(() => window.__PESTOUILLE_RPG_TEST__!.locuteursVillage?.() ?? []);
    expect(locuteurs).toContain(nom);
});
