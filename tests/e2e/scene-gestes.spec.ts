import { expect, test } from '@playwright/test';
import { DELAI_REJEU } from './ecrans-outils';
import { activer, caseEcran, demarrer, toucher } from './outils';

test('le bouton droit ne lance pas la marche et le bouton gauche rejoint la case', async ({ page }, info) => {
    await demarrer(page, info);
    const corps = page.locator('body');
    await expect(corps).toHaveAttribute('data-x', '16');
    await expect(corps).toHaveAttribute('data-y', '12');
    const lireCible = () => caseEcran(page, 18, 12);
    await expect.poll(lireCible).not.toBeNull();
    const cible = (await lireCible())!;

    await page.mouse.click(cible.x, cible.y, { button: 'right' });
    // La prise en compte d’un toucher marque sa cible dès le lever du bouton, avant la fin de la marche.
    await expect(corps).not.toHaveAttribute('data-cible', /.+/u);
    await expect(corps).toHaveAttribute('data-x', '16');
    await page.mouse.click(cible.x, cible.y);
    await expect(corps).toHaveAttribute('data-x', '18');
    await expect(corps).toHaveAttribute('data-y', '12');
});

test('toucher directement un ennemi lance une attaque sur cet ennemi', async ({ page }, info) => {
    await page.goto('/?rejeu=combat');
    await expect(page.locator('#panneau[data-ecran="combat"]')).toBeVisible({ timeout: DELAI_REJEU });
    const id = 'flameling-2';
    const cible = () => page.evaluate(ennemi =>
        window.__PESTOUILLE_RPG_TEST__?.ennemisEcran().find(e => e.id === ennemi) ?? null, id);
    await expect.poll(cible).not.toBeNull();
    const boite = (await cible())!;
    const point = { x: boite.x + boite.width / 2, y: boite.y + boite.height / 2 };
    const ennemi = page.locator(`#combattants [data-unit="${id}"]`);
    const pv = Number(await ennemi.getAttribute('data-hp'));
    expect(pv).toBeGreaterThan(0);
    const heros = page.locator('#actions [data-hero]');
    await expect(heros).toHaveAttribute('data-hero', 'pestouille');
    await expect(page.locator('#actions [data-cmd="attack"]')).toBeVisible();

    if (info.project.use.hasTouch) await toucher(page, point);
    else await page.mouse.click(point.x, point.y);
    for (const suivant of ['lila', 'borin', 'nox']) {
        await expect(heros).toHaveAttribute('data-hero', suivant);
        await activer(page, info, page.locator('#actions [data-cmd="defend"]'));
    }
    await expect(page.locator('#journal')).toContainText(/Pestouille inflige [1-9]\d* à Flammèche/u);
    await expect.poll(async () => await ennemi.count() ? Number(await ennemi.getAttribute('data-hp')) : 0).toBeLessThan(pv);
});
