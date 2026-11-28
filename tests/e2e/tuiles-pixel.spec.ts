import { expect, test } from '@playwright/test';
import { demarrer } from './outils';

for (const width of [390, 360]) {
    test(`un pixel de texture vaut deux pixels CSS en ${width} px`, async ({ page }, info) => {
        await page.setViewportSize({ width, height: width === 390 ? 844 : 740 });
        await demarrer(page, info, '/?graine=slice');
        const mesures = await page.evaluate(() => window.__PESTOUILLE_RPG_TEST__!.pixelsVillage?.() ?? []);
        expect(new Set(mesures.map(m => m.genre))).toEqual(new Set(['sol', 'objet', 'personnage']));
        for (const m of mesures) {
            expect(m.width / m.textureWidth, m.id).toBe(2);
            expect(m.height / m.textureHeight, m.id).toBe(2);
        }
    });
}
