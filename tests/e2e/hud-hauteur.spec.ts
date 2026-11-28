import { expect, test } from '@playwright/test';
import { activer, demarrer } from './outils';

for (const [width, height] of [[390, 844], [405, 720], [360, 740]] as const) {
    test.describe(`HUD au village en ${width} × ${height}`, () => {
        test.use({ viewport: { width, height } });

        test('le haut est compact et translucide, le Menu est rond', async ({ page }, info) => {
            await demarrer(page, info);
            await expect(page.locator('#jeu')).toHaveAttribute('data-lieu', 'village');
            const haut = await page.locator('[data-bandeau-lieu], #ouvrir-menus, #hud, #hud .bourse').evaluateAll(
                elements => Math.max(...elements.map(el => el.getBoundingClientRect().bottom)));
            expect.soft(haut).toBeLessThanOrEqual(104);

            const alphas = await page.locator('#hud, #hud .membre').evaluateAll(elements => {
                const ctx = document.createElement('canvas').getContext('2d')!;
                return elements.map(el => {
                    ctx.clearRect(0, 0, 1, 1);
                    ctx.fillStyle = getComputedStyle(el).backgroundColor;
                    ctx.fillRect(0, 0, 1, 1);
                    return ctx.getImageData(0, 0, 1, 1).data[3]! / 255;
                });
            });
            expect(Math.max(...alphas)).toBeLessThanOrEqual(.6);
            expect(Math.max(...alphas)).toBeGreaterThan(0);

            const menu = page.getByRole('button', { name: 'Menu', exact: true });
            await expect(menu).toHaveCSS('border-radius', '50%');
            const boite = (await menu.boundingBox())!;
            expect(boite.width).toBe(boite.height);
            expect(boite.width).toBeGreaterThanOrEqual(44);
            expect(boite.x + boite.width / 2).toBeGreaterThan(width / 2);
        });

        test('le journal annonce le démarrage puis ne s’affiche qu’à la demande ou sur un nouveau message', async ({ page }, info) => {
            await page.clock.install();
            await demarrer(page, info);
            const journal = page.locator('#journal');
            await expect(journal).toContainText('Nouvelle partie.');
            await expect(journal).toBeVisible();
            await page.clock.fastForward(4_100);
            await expect(journal).toBeHidden();
            await expect(journal).toContainText('Nouvelle partie.');
            await expect(journal).toHaveAttribute('role', 'log');
            await expect(journal).toHaveAttribute('aria-live', 'polite');
            const bouton = page.getByRole('button', { name: 'Journal', exact: true });
            const boite = (await bouton.boundingBox())!;
            expect(Math.min(boite.width, boite.height)).toBeGreaterThanOrEqual(44);
            await activer(page, info, bouton);
            await expect(journal).toBeVisible();
            await page.clock.fastForward(4_100);
            await expect(journal).toBeHidden();
        });
    });
}
