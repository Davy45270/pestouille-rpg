import { expect, test } from '@playwright/test';
import dialogues from '../../content/dialogues/first_flame.json' with { type: 'json' };
import { ouvrir, ecran } from './ecrans-outils';
import { activer } from './outils';

test('le locuteur nommé du dialogue est visible dans le village', async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 740 });
    await ouvrir(page, ecran('dialogue'));
    const fiche = page.locator('#fiche');
    await expect(page.locator('body')).toHaveAttribute('data-pret', 'oui');
    const nom = await fiche.getAttribute('data-interlocuteur');
    expect(nom).toBeTruthy();
    const locuteurs = await page.evaluate(() => window.__PESTOUILLE_RPG_TEST__!.locuteursVillage());
    expect(locuteurs).toContain(nom);
});

const formats = [{ width: 360, height: 740 }, { width: 844, height: 390 }];

test('chaque réplique de PNJ est dite avec le locuteur dans la vue de la caméra', async ({ page }, info) => {
    for (const format of formats) {
        await test.step(`${format.width}×${format.height}`, async () => {
            // Au tactile, le premier toucher passe le jeu en plein écran : on en sort avant de changer de format.
            await page.evaluate(async () => { if (document.fullscreenElement) await document.exitFullscreen(); });
            await page.setViewportSize(format);
            await ouvrir(page, { ...ecran('dialogue'), chemin: '/?rejeu=dialogue&hors-champ=1' });
            await expect(page.locator('body')).toHaveAttribute('data-pret', 'oui');
            await expect(page.locator('#jeu')).toHaveAttribute('data-lieu', 'village');
            const avant = await page.evaluate(() => window.__PESTOUILLE_RPG_TEST__!.vueAvantDialogue());
            expect(avant).toMatchObject({ locuteur: 'Églantine', dansLaVue: false });

            const fiche = page.locator('#fiche[data-ecran="dialogue"]');
            const paroles = fiche.locator('.paroles p');
            const suivante = fiche.getByRole('button', { name: 'Réplique suivante' });
            for (const ligne of dialogues.appel_eglantine.fr) {
                const separateur = ligne.indexOf(':');
                const locuteur = ligne.slice(0, separateur).trim();
                const texte = ligne.slice(separateur + 1).trim();
                await expect(paroles).toBeVisible();
                await expect(paroles).toHaveText(texte);
                await expect(fiche).toHaveAttribute('data-interlocuteur', locuteur === 'Églantine' ? 'eglantine' : locuteur.toLowerCase());
                if (locuteur !== 'Pestouille') {
                    const mesure = await page.evaluate(nom => window.__PESTOUILLE_RPG_TEST__!.locuteurDansLaVue(nom), locuteur);
                    expect(mesure, ligne).toMatchObject({ locuteur, dansLaVue: true });
                }
                await activer(page, info, suivante);
            }
            await expect(fiche).toBeHidden();
        });
    }
});
