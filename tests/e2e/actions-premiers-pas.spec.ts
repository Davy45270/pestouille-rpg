// Passe sur la CI du 29/11 (bord sud du village, 360×569 au doigt) : à l'auberge, le résumé replié « Premiers pas »
// recouvrait le bouton « Parler » : le toucher tombait sur le résumé et le dialogue ne s'ouvrait jamais.
// Exigence : aucun bouton de #actions n'est recouvert par le volet Premiers pas, et « Parler » ouvre le dialogue.
import { expect, test } from '@playwright/test';
import { activer, allerA, demarrer } from './outils';

const FORMATS = [[360, 569], [360, 740], [390, 844], [405, 720]] as const;

for (const [largeur, hauteur] of FORMATS) {
    test(`auberge en ${largeur}×${hauteur} : les commandes ne sont pas sous « Premiers pas »`, async ({ page }, info) => {
        await page.setViewportSize({ width: largeur, height: hauteur });
        await demarrer(page, info, '/?graine=slice');
        await allerA(page, info, 'village.inn');
        const volet = page.locator('[data-tutoriel]');
        await expect(volet, 'volet Premiers pas présent').toBeVisible();
        const parler = page.getByRole('button', { name: 'Parler', exact: true });
        await expect(parler).toBeVisible();
        const v = (await volet.boundingBox())!;
        for (const bouton of await page.locator('#actions button').all()) {
            if (!await bouton.isVisible()) continue;
            const b = (await bouton.boundingBox())!;
            const chevauche = b.x < v.x + v.width && v.x < b.x + b.width && b.y < v.y + v.height && v.y < b.y + b.height;
            expect(chevauche, `« ${await bouton.textContent()} » sous Premiers pas`).toBe(false);
        }
        await activer(page, info, parler);
        await expect(page.locator('#fiche[data-ecran="dialogue"]')).toBeVisible();
    });
}
