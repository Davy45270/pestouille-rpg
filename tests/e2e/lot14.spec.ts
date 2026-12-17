import { readFileSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import { expect, test, type Page, type TestInfo } from '@playwright/test';
import type { ReplayLog } from '@pestouille/engine';
import { activer, allerA, demarrer, jouerCommande, lancer, ouvrirMenu, pas } from './outils';

// Lecture comme les autres specs : l'import JSON sans attribut `type: json` fait échouer tout le chargement de Playwright.
const journal = JSON.parse(readFileSync('web/journal-slice.json', 'utf8')) as { log: ReplayLog };

const body = (page: Page) => page.locator('body');
async function voyage(page: Page, info: TestInfo, id: string): Promise<void> {
    await allerA(page, info, id);
    await expect(body(page)).toHaveAttribute('data-node', id, { timeout: 15_000 });
    await expect(page.locator('[data-marche]')).toHaveCount(0);
}

test('[E053] le camp permet d’échanger une créature recrutée et un compagnon', async ({ page }, info) => {
    await demarrer(page, info, '/?graine=slice');
    for (const action of journal.log.actions) {
        if (action.type === 'move') {
            await voyage(page, info, action.to);
            if (action.to === 'forest.camp') break;
        } else await jouerCommande(page, info, action);
    }
    await ouvrirMenu(page, info, 'Camp');
    const camp = page.locator('[data-ecran="camp"]');
    await expect(camp.locator('[data-sprite="fond-campement"]')).toBeVisible();
    await expect(camp.locator('[data-reserve]')).toContainText('Moussin');
    await expect(camp.locator('[data-reserve] [data-evolution=groveguard]')).toBeDisabled();
    await activer(page, info, camp.getByRole('button', { name: 'Échanger Lila avec Moussin' }));
    await expect(camp.locator('[data-reserve]')).toContainText('Lila');
    await expect(camp.locator('[data-actifs]')).toContainText('Moussin');
});

test('[E084] le sprite de l’orée précède le combat déclenché au contact', async ({ page }, info) => {
    await demarrer(page, info, '/?graine=slice');
    await voyage(page, info, 'village.forest_gate');
    await activer(page, info, page.locator('[data-exit="exit_next"]'));
    await expect(body(page)).toHaveAttribute('data-mode', 'exploration');
    await expect(page.locator('[data-lieu="foret"]')).toBeVisible();
    await expect.poll(() => page.evaluate(() =>
        window.__PESTOUILLE_RPG_TEST__?.sprites().some(sprite => sprite.cle.startsWith('sprite-mossling'))
    )).toBe(true);
    await pas(page, info, 'up');
    await expect(body(page)).toHaveAttribute('data-node', 'forest.entry');
    await expect(body(page)).toHaveAttribute('data-mode', 'combat');
});

test('[E085] reprend après une transition sûre et après Se reposer', async ({ page }, info) => {
    await demarrer(page, info);
    await voyage(page, info, 'village.clinic');
    await expect(body(page)).toHaveAttribute('data-sauvegarde', 'ok');
    await page.reload();
    await lancer(page, info, true);
    await expect(body(page)).toHaveAttribute('data-node', 'village.clinic');
    const status = page.locator('body[data-sauvegarde]');
    await expect(status).toHaveCount(0);
    await activer(page, info, page.getByRole('button', { name: 'Se reposer' }));
    await expect(body(page)).toHaveAttribute('data-sauvegarde', 'ok');
    await page.reload();
    await lancer(page, info, true);
    await expect(body(page)).toHaveAttribute('data-node', 'village.clinic');
    await voyage(page, info, 'village.forest_gate');
    await activer(page, info, page.locator('[data-exit="exit_next"]'));
    await expect(body(page)).toHaveAttribute('data-sauvegarde', 'ok');
    const departure = await body(page).getAttribute('data-y');
    await pas(page, info, 'up');
    await expect(body(page)).toHaveAttribute('data-mode', 'combat');
    await page.reload();
    await lancer(page, info, true);
    await expect(body(page)).toHaveAttribute('data-mode', 'exploration');
    await expect(body(page)).toHaveAttribute('data-y', departure ?? '');
});

test('[E145][E146] le diagnostic affiche et exporte des métriques sans données personnelles', async ({ page }, info) => {
    await demarrer(page, info);
    await page.evaluate(() => window.dispatchEvent(new ErrorEvent('error', { message: 'donnée à exclure' })));
    await ouvrirMenu(page, info, 'Diagnostic');
    const fiche = page.locator('[data-ecran="diagnostic"]');
    await expect(fiche).toContainText('Erreurs capturées : 1');
    const download = page.waitForEvent('download');
    await activer(page, info, fiche.getByRole('button', { name: 'Exporter le diagnostic' }));
    const fichier = await download;
    expect(fichier.suggestedFilename()).toBe('diagnostic-pestouille.json');
    const raw = await readFile(await fichier.path(), 'utf8');
    expect(JSON.parse(raw)).toEqual({ chargementMs: expect.any(Number), erreurs: 1, hashRejeu: expect.stringMatching(/^[0-9a-f]+$/) });
});

test('[E097] le voyage de la forêt au temple affiche la région en moins de trois secondes', async ({ page }, info) => {
    await page.goto('/?rejeu=foret');
    await expect(page.locator('[data-lieu="foret"]')).toBeVisible();
    await expect(body(page)).toHaveAttribute('data-pret', 'oui');
    await voyage(page, info, 'forest.temple_gate');
    const start = performance.now();
    // Le temple commence au parvis, sa façade peinte (décision David 26/11, bouton).
    const versLeTemple = allerA(page, info, 'temple.parvis');
    await expect(page.locator('[data-lieu="temple"]')).toBeVisible();
    const ms = performance.now() - start;
    await versLeTemple;
    await info.attach('voyage-temple-ms', { body: String(ms), contentType: 'text/plain' });
    expect(ms).toBeLessThan(3_000);
});
