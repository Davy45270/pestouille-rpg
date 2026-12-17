import { expect, test } from '@playwright/test';
import { attendreArret, caseEcran, demarrer, toucher } from './outils';

for (const width of [390, 360]) {
    test(`au doigt en ${width} px, la case à quatre pas est atteinte`, async ({ page, isMobile }, info) => {
        test.skip(!isMobile, 'projet tactile');
        await page.setViewportSize({ width, height: width === 390 ? 844 : 740 });
        await demarrer(page, info, '/?graine=slice');
        const point = await caseEcran(page, 19, 13);
        expect(point).not.toBeNull();
        await toucher(page, point!);
        await attendreArret(page);
        await expect(page.locator('body')).toHaveAttribute('data-x', '19');
        await expect(page.locator('body')).toHaveAttribute('data-y', '13');
    });
}

test('un appui long propose neuf cases et une cible effective de 44 px', async ({ page }, info) => {
    await page.setViewportSize({ width: 360, height: 740 });
    await demarrer(page, info, '/?graine=slice');
    const point = (await caseEcran(page, 18, 13))!;
    await page.mouse.move(point.x, point.y);
    await page.mouse.down();
    await page.waitForTimeout(550);
    await page.mouse.up();
    const cases = page.locator('#choix-case div button');
    await expect(cases).toHaveCount(9);
    for (const bouton of await page.locator('#choix-case div button:enabled').all()) {
        expect(await bouton.evaluate(el => {
            const rect = el.getBoundingClientRect();
            const x = rect.x + rect.width / 2, y = rect.y + rect.height / 2;
            return [-22, 21.99].every(dx => [-22, 21.99].every(dy => document.elementFromPoint(x + dx, y + dy) === el));
        })).toBe(true);
    }
    const cible = page.getByRole('button', { name: 'Case 19, 13' });
    if (info.project.use.hasTouch) await cible.tap();
    else await cible.click();
    await attendreArret(page);
    await expect(page.locator('body')).toHaveAttribute('data-x', '19');
    await expect(page.locator('body')).toHaveAttribute('data-y', '13');
});
