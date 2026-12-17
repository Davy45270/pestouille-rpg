// T22 : après un premier chargement, le jeu se recharge et se joue sans réseau (précache du service worker).
import { expect, test } from '@playwright/test';
import { allerA, demarrer, lancer } from './outils';

test('[E093][E140][E543][E375][E353][E529] T22 : hors ligne, le jeu se recharge et se joue', async ({ page, context }, info) => {
    await demarrer(page, info);
    await page.evaluate(async () => {
        await navigator.serviceWorker.ready;
        if (!navigator.serviceWorker.controller) await new Promise<void>(resolve => navigator.serviceWorker.addEventListener('controllerchange', () => resolve(), { once: true }));
    });
    await context.setOffline(true);
    await page.reload();
    await expect(page.locator('body')).toHaveAttribute('data-pret', 'oui');
    await lancer(page, info, true);
    await expect(page.locator('#journal')).toContainText('Partie reprise.');
    await allerA(page, info, 'village.inn');
    await expect(page.locator('body')).toHaveAttribute('data-node', 'village.inn');
    await expect(page.locator('#hud .membre')).toHaveCount(2);
    await context.setOffline(false);
});
