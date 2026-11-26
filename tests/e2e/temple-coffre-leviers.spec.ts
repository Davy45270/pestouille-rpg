import { expect, test, type Page } from '@playwright/test';
import './ecrans-outils';

// Temple (26/11, P16 : E1311, E1314, E1316) : les leviers et l'interrupteur de la salle des leviers, et le coffre doré de
// la salle de la clé, sont à l'écran ; à l'arrivée, la clé sort du coffre. Jusque-là, ces éléments n'étaient dessinés
// qu'avant l'énigme ou avant l'ouverture, et cachés derrière le groupe : le joueur ne les voyait jamais.
const visibles = (page: Page) => page.evaluate(() => window.__cadresVisibles());

test('salle des leviers : un levier sous chaque lanterne, et l’interrupteur mural', async ({ page }) => {
    await page.goto('/?rejeu=leviers');
    await expect(page.locator('body')).toHaveAttribute('data-node', 'temple.switches', { timeout: 30_000 });
    await expect.poll(() => visibles(page)).toEqual(expect.arrayContaining(['e03-objets/sprite-levier', 'e03-objets/sprite-interrupteur-mural']));
    const leviers = await page.evaluate(() => window.__PESTOUILLE_RPG_TEST__!.sprites().filter(s => /sprite-levier$/u.test(s.cle)).length);
    expect(leviers, 'un levier par lanterne').toBe(4);
});

test('salle de la clé : le coffre doré reste visible, et la clé en sort à l’arrivée', async ({ page }) => {
    await page.goto('/?rejeu=ouverture-coffre');
    await expect(page.locator('body')).toHaveAttribute('data-node', 'temple.key', { timeout: 30_000 });
    await expect.poll(() => page.evaluate(() => window.__PESTOUILLE_RPG_TEST__?.sprites().some(s => /sprite-cle$/u.test(s.cle)) ?? false),
        { message: 'la clé sort du coffre', timeout: 10_000, intervals: [50] }).toBe(true);
    await expect.poll(() => visibles(page)).toContain('e03-objets/sprite-coffre-dore');
});
