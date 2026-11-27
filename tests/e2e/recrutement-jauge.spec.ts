import { expect, test } from '@playwright/test';
import { activer } from './outils';

// La jauge d'affinité du recrutement se remplit à la chance calculée (relecture adverse du 25/11 : `--niveau` était
// posé, mais aucune règle ne le consommait pour `.jauge-affinite` ; la jauge montrait le remplissage imprimé).
test('recrutement : la jauge est remplie à la chance annoncée', async ({ page }) => {
    await page.goto('/?rejeu=recrutement');
    await expect(page.locator('#fiche[data-ecran=recrutement]')).toBeVisible({ timeout: 30_000 });
    const jauge = page.locator('#fiche .jauge-affinite');
    // Le journal de la tranche s’arrête au premier apaisement du tutoriel.
    const chance = 100;
    await expect(jauge).toHaveAttribute('aria-valuenow', String(chance));
    await expect(jauge).toHaveAttribute('data-issue', 'garantie');
    const mesure = await jauge.evaluate(el => {
        const piste = el.querySelector('.piste')!.getBoundingClientRect();
        const remplissage = el.querySelector('.remplissage')!.getBoundingClientRect();
        return remplissage.width / piste.width;
    });
    expect(Math.abs(mesure - chance / 100), `remplissage ${(mesure * 100).toFixed(1)} % pour ${chance} %`).toBeLessThanOrEqual(0.02);
});

test('recrutement en campagne : la jauge annonce 40 % pour le Moussin à l’orée', async ({ page }, info) => {
    await page.goto('/?rejeu=combat-oree');
    await activer(page, info, page.locator('#actions [data-cmd="soothe"]'));
    await activer(page, info, page.locator('#actions [data-target="mossling-1"]'));
    const jauge = page.locator('#fiche[data-ecran="recrutement"] .jauge-affinite');
    // Règles de campagne au début de ce combat : base de 40, PV pleins, affinité nulle
    // et Pestouille de niveau 5 face au Moussin de niveau 3.
    await expect(jauge).toHaveAttribute('aria-valuenow', '40');
    await expect(jauge).toHaveAttribute('data-issue', 'tirage');
});
