import { expect, test } from '@playwright/test';
import { activer, demarrer } from './outils';

test('[E290] Pestouille marche de face puis de dos', async ({ page }, info) => {
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    await demarrer(page, info);
    const body = page.locator('body');
    const y = Number(await body.getAttribute('data-y'));
    for (const [direction, key, face, target] of [
        ['down', 'ArrowDown', 'south', y + 1], ['up', 'ArrowUp', 'north', y]
    ] as const) {
        // Armer l'observation avant le pas : un seul déplacement revient vite à la pose de repos.
        const walking = page.waitForFunction(dir => window.__PESTOUILLE_RPG_TEST__?.sprites()
            .some(({ cle }) => cle.startsWith(`sprite-pestouille-${dir}-walk-`)), face);
        const move = info.project.use.hasTouch
            ? activer(page, info, page.locator(`#actions [data-dir="${direction}"]`))
            : page.keyboard.press(key);
        await Promise.all([walking, move]);
        await expect(body).toHaveAttribute('data-y', String(target));
    }
});
