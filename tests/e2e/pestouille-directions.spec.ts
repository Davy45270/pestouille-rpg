import { expect, test } from '@playwright/test';
import { activer, demarrer } from './outils';

test('[E290] Pestouille marche dans les quatre directions', async ({ page }, info) => {
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    await demarrer(page, info);
    const body = page.locator('body');
    const y = Number(await body.getAttribute('data-y'));
    const x = Number(await body.getAttribute('data-x'));
    for (const [direction, key, atlas, axis, target, flip] of [
        ['down', 'ArrowDown', 'south', 'y', y + 1, false], ['up', 'ArrowUp', 'north', 'y', y, false],
        ['right', 'ArrowRight', 'east', 'x', x + 1, false], ['left', 'ArrowLeft', 'east', 'x', x, true]
    ] as const) {
        // Armer l'observation avant le pas : un seul déplacement revient vite à la pose de repos.
        const walking = page.waitForFunction(({ atlas, flip }) => window.__PESTOUILLE_RPG_TEST__?.sprites()
            .some(({ cle, miroir }) => cle.startsWith(`sprite-pestouille-${atlas}-walk-`) && miroir === flip), { atlas, flip });
        const move = info.project.use.hasTouch
            ? activer(page, info, page.locator(`#actions [data-dir="${direction}"]`))
            : page.keyboard.press(key);
        await Promise.all([walking, move]);
        await expect(body).toHaveAttribute(`data-${axis}`, String(target));
        await expect.poll(() => page.evaluate(({ atlas, flip }) => window.__PESTOUILLE_RPG_TEST__?.sprites()
            .some(({ cle, miroir }) => cle.startsWith(`sprite-pestouille-${atlas}-idle-`) && miroir === flip), { atlas, flip })).toBe(true);
    }
});
