import { expect, test } from '@playwright/test';
import tailles from '../../content/echelles.json' with { type: 'json' };
import { ouvrir, ecran } from './ecrans-outils';

test('Borin, Pestouille et les habitants ont leur hauteur déclarée', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await ouvrir(page, ecran('village'));
    await expect(page.locator('body')).toHaveAttribute('data-pret', 'oui');
    const mesures = await page.evaluate(() => window.__PESTOUILLE_RPG_TEST__!.pixelsVillage().filter(m => m.genre === 'personnage'));
    expect(mesures.find(m => m.id === 'borin')?.height).toBe(48);
    expect(mesures.find(m => m.id === 'pestouille')?.height).toBe(40);
    for (const m of mesures) expect(m.height / 2).toBe(tailles[m.id as keyof typeof tailles]);
});
