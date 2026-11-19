// Joue le journal du bot avec les commandes de l’interface et vérifie le retour au repos après une défaite.
import { readFileSync } from 'node:fs';
import { expect, test } from '@playwright/test';
import type { ReplayLog } from '@pestouille/engine';
import { capture, demarrer, jouerCommande, lancer } from './outils';

const { log } = JSON.parse(readFileSync('web/journal-slice.json', 'utf8')) as { log: ReplayLog };
const { checkpoints } = JSON.parse(readFileSync('content/world/world_graph.json', 'utf8')) as { checkpoints: string[] };

test.use({ bypassCSP: false });

test('[E374] de la place du village au Roncier, clavier et tactile avec reprise après défaite', async ({ page }, info) => {
    await demarrer(page, info, '/?graine=slice');
    const body = page.locator('body');
    let defeats = 0;
    let repos = await body.getAttribute('data-node');
    for (const action of log.actions) {
        const depart = await body.getAttribute('data-node');
        await jouerCommande(page, info, action);
        if (action.type === 'battle') {
            const arrivee = await body.getAttribute('data-node');
            if (arrivee !== depart) {
                defeats++;
                expect(arrivee).toBe(repos);
                await expect(page.locator('#journal')).toContainText('Le groupe est vaincu');
                await expect(body).toHaveAttribute('data-mode', 'exploration');
            }
        }
        if (action.type !== 'move') continue;
        await expect(body).toHaveAttribute('data-node', action.to);
        if (checkpoints.includes(action.to)) repos = action.to;
        if (action.to === 'forest.camp') {
            await expect(body).toHaveAttribute('data-sauvegarde', 'ok');
            await page.reload();
            await expect(body).toHaveAttribute('data-pret', 'oui');
            await lancer(page, info, true);
            await expect(body).toHaveAttribute('data-node', 'forest.camp');
            await expect(page.locator('#hud .membre')).toHaveCount(4);
        }
        if (action.to === 'temple.boss') {
            await info.attach('combat-roncier', { path: await capture(page, info.outputPath('combat-roncier.png')), contentType: 'image/png' });
        }
    }
    expect(defeats).toBeGreaterThan(0);
    await expect(body).toHaveAttribute('data-mode', 'fin');
    await expect(page.locator('#journal')).toContainText('Objet obtenu : Première flamme');
    await expect(page.locator('#hud [aria-label="première flamme"]')).toBeVisible();
    await info.attach('fin-premiere-flamme', { path: await capture(page, info.outputPath('fin-premiere-flamme.png')), contentType: 'image/png' });
});
