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
            if (info.project.use.hasTouch) await activer(page, info, page.locator(`#actions [data-dir="${direction}"]`));
            else await page.keyboard.press(key);
            await expect(body, `coordonnée après le pas vers ${direction}`).toHaveAttribute(`data-${axis}`, String(target));
            expect(await observation.evaluate(r => r.sprites), `pose de marche vers ${direction}`)
                .toContainEqual({ cle: expect.stringMatching(`^sprite-pestouille-${atlas}-walk-`), miroir: flip });
        } finally {
            await observation.evaluate(r => r.arreter());
            await observation.dispose();
        }
        await expect.poll(() => page.evaluate(({ atlas, flip }) => window.__PESTOUILLE_RPG_TEST__?.sprites()
            .some(({ cle, miroir }) => cle.startsWith(`sprite-pestouille-${atlas}-idle-`) && miroir === flip), { atlas, flip })).toBe(true);
    }
});
