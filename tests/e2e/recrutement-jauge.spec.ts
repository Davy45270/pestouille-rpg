import { expect, test } from '@playwright/test';
import './ecrans-outils';

// La jauge d'affinité du recrutement se remplit à la chance calculée (relecture adverse du 25/11 : `--niveau` était
// posé, mais aucune règle ne le consommait pour `.jauge-affinite` ; la jauge montrait le remplissage imprimé).
test('recrutement : la jauge est remplie à la chance annoncée', async ({ page }) => {
    await page.goto('/?rejeu=recrutement');
    await expect(page.locator('#fiche[data-ecran=recrutement]')).toBeVisible({ timeout: 30_000 });
    const jauge = page.locator('#fiche .jauge-affinite');
    const chance = Number(await jauge.getAttribute('aria-valuenow'));
    expect(chance, 'chance annoncée').toBeGreaterThan(0);
    const mesure = await jauge.evaluate(el => {
        const piste = el.querySelector('.piste')!.getBoundingClientRect();
        const remplissage = el.querySelector('.remplissage')!.getBoundingClientRect();
        return remplissage.width / piste.width;
    });
    expect(Math.abs(mesure - chance / 100), `remplissage ${(mesure * 100).toFixed(1)} % pour ${chance} %`).toBeLessThanOrEqual(0.02);
});
