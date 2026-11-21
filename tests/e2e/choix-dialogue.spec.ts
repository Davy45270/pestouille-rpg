// Un choix de dialogue se joue par son bouton, au clavier et au doigt, et la branche choisie s'affiche.
import { expect, test } from '@playwright/test';
import { activer, demarrer } from './outils';

test('[E038] le joueur parle au doyen, choisit la forge, et lit la réplique de cette branche', async ({ page }, info) => {
    await demarrer(page, info);
    const choix = page.locator('[data-choix]');
    const lignes = page.locator('#journal p');
    // Le doyen parle en plusieurs fois : on reparle jusqu'à ce que son choix soit proposé.
    for (let i = 0; i < 8 && await choix.count() === 0; i++) {
        const avant = await lignes.count();
        await activer(page, info, page.locator('#actions [data-interagir="parler"]'));
        await expect.poll(async () => await choix.count() + await lignes.count()).toBeGreaterThan(avant);
    }
    await expect(choix).toHaveCount(2);
    await expect(page.locator('[data-choix="doyen_choix_b"]')).toHaveText('Commencer par la forge');
    await activer(page, info, page.locator('[data-choix="doyen_choix_b"]'));
    // Les choix du doyen disparaissent ; le dialogue suivant peut proposer les siens.
    await expect(page.locator('[data-choix^="doyen_choix"]')).toHaveCount(0);
    // La réplique de la branche choisie, et non celle de l'autre branche.
    const replique = page.locator('#fiche .paroles p:visible');
    await expect(replique).toHaveCount(1);
    await expect(replique).toContainText('Je commence par la forge.');
    await expect(page.locator('body')).not.toContainText('Je commence par l\'auberge.');
});
