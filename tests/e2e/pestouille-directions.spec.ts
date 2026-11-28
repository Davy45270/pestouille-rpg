import { expect, test } from '@playwright/test';
import { STEP_MS } from '../../packages/renderer-phaser/src/layout';
import { demarrer, pas } from './outils';

test('[E290] Pestouille marche dans les quatre directions', async ({ page }, info) => {
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    await page.clock.install();
    await demarrer(page, info);
    await page.clock.pauseAt(await page.evaluate(() => Date.now() + 500));
    const body = page.locator('body');
    const y = Number(await body.getAttribute('data-y'));
    const x = Number(await body.getAttribute('data-x'));
    for (const [direction, orientation, axis, target, flip] of [
        ['down', 'south', 'y', y + 1, false], ['up', 'north', 'y', y, false],
        ['right', 'east', 'x', x + 1, false], ['left', 'east', 'x', x, true]
    ] as const) {
        const racine = `sprite-pestouille-${orientation}-pestouille-${orientation}-`;
        // Le rendu sélectionne la pose avant que le panneau publie la nouvelle coordonnée.
        // L'observateur la relève dans le navigateur, même si le prochain échange arrive après le retour au repos.
        const observation = await page.evaluateHandle(({ axis, target }) => {
            const resultat = {
                sprites: [] as { cle: string; miroir: boolean }[],
                arreter: () => observer.disconnect()
            };
            const observer = new MutationObserver(() => {
                if (document.body.getAttribute(`data-${axis}`) !== String(target)) return;
                resultat.sprites = window.__PESTOUILLE_RPG_TEST__?.sprites() ?? [];
                observer.disconnect();
            });
            observer.observe(document.body, { attributeFilter: [`data-${axis}`] });
            return resultat;
        }, { axis, target });
        try {
            await pas(page, info, direction);
            await expect(body, `coordonnée après le pas vers ${direction}`).toHaveAttribute(`data-${axis}`, String(target));
            expect(await observation.evaluate(r => r.sprites), `pose de marche vers ${direction}`)
                .toContainEqual({ cle: expect.stringMatching(`^${racine}walk-`), miroir: flip });
        } finally {
            await observation.evaluate(r => r.arreter());
            await observation.dispose();
        }
        await page.clock.runFor(2 * STEP_MS);
        const sprites = await page.evaluate(() => window.__PESTOUILLE_RPG_TEST__?.sprites());
        expect(sprites, `pose au repos après le pas vers ${direction}`)
            .toContainEqual({ cle: expect.stringMatching(`^${racine}idle-`), miroir: flip });
    }
});
