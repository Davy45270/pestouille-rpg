import { expect, test } from '@playwright/test';
import { caseEcran, demarrer, toucher } from './outils';

test('toucher le pied de l’auberge ne déplace pas le meneur', async ({ page, isMobile }, info) => {
    test.skip(!isMobile, 'projet tactile');
    await page.setViewportSize({ width: 390, height: 844 });
    await demarrer(page, info, '/?graine=slice');
    const point = await caseEcran(page, 21, 14);
    expect(point).not.toBeNull();
    await toucher(page, point!);
    await expect(page.locator('body')).toHaveAttribute('data-cible', 'bloquee');
    await expect(page.locator('body')).toHaveAttribute('data-x', '16');
    await expect(page.locator('body')).toHaveAttribute('data-y', '12');
});
