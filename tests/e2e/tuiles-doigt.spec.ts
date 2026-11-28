import { expect, test } from '@playwright/test';
import { attendreArret, caseEcran, demarrer, toucher } from './outils';

for (const width of [390, 360]) {
    test(`au doigt en ${width} px, la case à quatre pas est atteinte`, async ({ page, isMobile }, info) => {
        test.skip(!isMobile, 'projet tactile');
        await page.setViewportSize({ width, height: width === 390 ? 844 : 740 });
        await demarrer(page, info, '/?graine=slice');
        const grille = await page.evaluate(() => window.__PESTOUILLE_RPG_TEST__!.grilleEcran());
        expect(grille?.largeurCase).toBe(32);
        const point = await caseEcran(page, 19, 13);
        expect(point).not.toBeNull();
        await toucher(page, point!);
        await attendreArret(page);
        await expect(page.locator('body')).toHaveAttribute('data-x', '19');
        await expect(page.locator('body')).toHaveAttribute('data-y', '13');
    });
}
