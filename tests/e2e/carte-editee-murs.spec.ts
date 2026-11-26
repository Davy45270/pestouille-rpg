import { expect, test } from '@playwright/test';
import './ecrans-outils';

// Carte éditée (« Jouer » de l'éditeur) : chaque mur du relief est visible. Sur le village édité, le rendu retire les
// décors d'origine ; le 25/11, seuls les murs AJOUTÉS par l'éditeur étaient redessinés, et 138 cases intérieures
// murées ressemblaient à du sol libre (relecture adverse). Un mur invisible bloque le joueur sans qu'il le voie.
test('carte éditée du village : chaque case murée intérieure porte un bloc dessiné', async ({ page }) => {
    await page.goto('/pilote.html');
    await expect(page.locator('#carte option')).not.toHaveCount(0);
    await page.locator('#jouer-carte').click();
    await page.waitForURL(/[?&]carte=/u);
    await expect.poll(() => page.evaluate(() => window.__PESTOUILLE_RPG_TEST__?.carte()?.pret ?? false), { timeout: 30_000 }).toBe(true);
    const carte = (await page.evaluate(() => window.__PESTOUILLE_RPG_TEST__!.carte()))!;
    expect(carte.base).toBe('village_lucioles_overworld');
    const interieurs = carte.terrain.flatMap((ligne, y) => Array.from(ligne).flatMap((c, x) =>
        c === '#' && x > 0 && y > 0 && x < ligne.length - 1 && y < carte.terrain.length - 1 ? [`${x},${y}`] : []));
    expect(interieurs.length, 'le village a des murs intérieurs').toBeGreaterThan(0);
    await expect.poll(() => page.evaluate(() => window.__PESTOUILLE_RPG_TEST__?.sprites().filter(s => /bloc-pierre$/u.test(s.cle)).length ?? 0),
        { message: `${interieurs.length} cases murées intérieures` }).toBeGreaterThanOrEqual(interieurs.length);
});
