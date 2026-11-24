// Jouabilité du combat au doigt (David, 24/11) : un ennemi ne change pas de place à l'impact du souffle.
// Pendant le vol, la scène montre encore le tour précédent ; si le souffle abat un ennemi (ici le rejeton), la formation
// se recentrait à l'impact et le Roncier sautait de place : un joueur qui le touchait à ce moment touchait le vide.
// Attendu : le survivant tient sa place finale dès le début du vol, et un doigt posé sur lui pendant le vol, levé après
// l'impact, le vise.
import { expect, test, type CDPSession } from '@playwright/test';
import { DELAI_REJEU } from './ecrans-outils';

test.skip(({ isMobile }) => !isMobile, 'toucher : projet tactile seulement');
test.use({ viewport: { width: 412, height: 488 } });

test('[combat] toucher le Roncier pendant le vol du souffle qui abat le rejeton : il ne bouge pas et il est visé', async ({ page }) => {
    await page.goto('/?rejeu=roncier-rejetons');
    await expect(page.locator('[data-ecran="combat"]').first()).toBeVisible({ timeout: DELAI_REJEU });
    const actions = page.locator('#actions');
    const heros = page.locator('#actions [data-hero]');
    // Le tour du journal de la tranche : souffle de Pestouille et attaques de tous sur le rejeton, qui tombe.
    await expect(heros).toHaveAttribute('data-hero', 'pestouille');
    await actions.locator('[data-cmd="skills"]').click();
    await actions.locator('[data-skill="fire_breath"]').click();
    await actions.locator('[data-target="rejeton#1"]').click();
    for (const id of ['lila', 'borin']) {
        await expect(heros).toHaveAttribute('data-hero', id);
        await actions.locator('[data-cmd="attack"]').click();
        await actions.locator('[data-target="rejeton#1"]').click();
    }
    await expect(heros).toHaveAttribute('data-hero', 'nox');
    await actions.locator('[data-cmd="attack"]').click();
    const boiteRoncier = () => page.evaluate(() => window.__PESTOUILLE_RPG_TEST__!.ennemisEcran().find(e => e.id === 'roncier') ?? null);
    const cdp: CDPSession = await page.context().newCDPSession(page);
    const doigt = (type: 'touchStart' | 'touchEnd', x = 0, y = 0) => cdp.send('Input.dispatchTouchEvent', {
        type, touchPoints: type === 'touchEnd' ? [] : [{ x, y, id: 1 }]
    });
    await actions.locator('[data-target="rejeton#1"]').click();
    // Le vol commence : on lit le Roncier tel qu'il est affiché et on pose le doigt dessus.
    await expect(page.locator('#panneau[data-souffle]')).toHaveCount(1);
    const pendant = (await boiteRoncier())!;
    expect(pendant, 'Roncier affiché pendant le vol').not.toBeNull();
    const centre = { x: Math.round(pendant.x + pendant.width / 2), y: Math.round(pendant.y + pendant.height / 2) };
    await doigt('touchStart', centre.x, centre.y);
    // Impact : le rejeton disparaît ; le Roncier n'a pas bougé.
    await expect(page.locator('#panneau[data-souffle]')).toHaveCount(0, { timeout: 15_000 });
    await expect.poll(async () => (await page.evaluate(() => window.__PESTOUILLE_RPG_TEST__!.ennemisEcran().map(e => e.id))))
        .toEqual(['roncier']);
    const apres = (await boiteRoncier())!;
    expect(Math.abs(apres.x - pendant.x), `le Roncier reste en place à l'impact (x ${pendant.x.toFixed(0)} → ${apres.x.toFixed(0)})`).toBeLessThanOrEqual(1);
    expect(Math.abs(apres.y - pendant.y), 'le Roncier reste en place à l’impact (y)').toBeLessThanOrEqual(1);
    // Le doigt se lève après l'impact : Pestouille vise le Roncier, on passe à Lila.
    await doigt('touchEnd');
    await expect(heros).toHaveAttribute('data-hero', 'lila');
});
