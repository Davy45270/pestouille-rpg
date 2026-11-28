// Captures de David du 28/11 (19:55, salle d'énigme du temple) : Pestouille se tenait sur le sol du hall, à gauche de la
// salle, et Lila sur sa bordure de blocs ; posés sur les dalles, les quatre faisaient un amas qui cachait Pestouille.
// Décision : pendant une énigme de blocs, le groupe se replie sur le meneur (convention de RPG). Seul Pestouille est
// affiché, les pieds sur la case du joueur, à l'échelle de l'exploration, tant que l'incrustation est affichée (résolue
// ou non) ; les quatre reviennent dès qu'on a quitté la salle.
import { expect, test, type Page } from '@playwright/test';
import { WORLD_HERO_SIZE } from '../../packages/renderer-phaser/src/layout';
import { newBlocks } from '../../packages/world/src/puzzles';
import { attendreArret, pas } from './outils';
import { ouvrir } from './ecrans-outils';

const FORMATS = [[360, 569], [390, 844], [1280, 800]] as const;

/** Héros affichés : pieds (bas-centre de la boîte) en px client, taille en px de monde ; case de l'énigme sous le joueur. */
function relever(page: Page) {
    return page.evaluate(() => {
        const t = window.__PESTOUILLE_RPG_TEST__!;
        const b = t.boites(), g = t.grilleEcran(), ancre = t.repere('temple.blocks');
        const canevas = document.querySelector('#scene canvas')!.getBoundingClientRect();
        if (!b || !g || !ancre) return null;
        const sx = canevas.width / b.width, sy = canevas.height / b.height, zoom = t.etatCamera().zoom;
        return { g, ancre, x: Number(document.body.dataset.x), y: Number(document.body.dataset.y),
            heros: b.units.filter(u => u.team === 'hero').map(u => ({ id: u.id,
                piedX: canevas.left + (u.x + u.width / 2) * sx, piedY: canevas.top + (u.y + u.height) * sy,
                taille: Math.max(u.width, u.height) / zoom })) };
    });
}

for (const [largeur, hauteur] of FORMATS) {
    test(`énigme de blocs en ${largeur}×${hauteur} : Pestouille seul sur la case du joueur, le groupe revient hors de la salle`, async ({ page }, info) => {
        await page.setViewportSize({ width: largeur, height: hauteur });
        await ouvrir(page, { id: 'blocs', chemin: '/?rejeu=blocs', attendre: '#scene' });
        await page.waitForTimeout(2_000);
        const enigme = newBlocks();
        const avant = await relever(page);
        expect(avant, 'boîtes, grille et repère de l’énigme relevés').not.toBeNull();
        const { g, ancre, heros } = avant!;
        expect(heros.map(h => h.id), 'un seul héros affiché pendant l’énigme').toHaveLength(1);
        const [meneur] = heros;
        // Case du joueur dans l'énigme → case de la carte (blockTile).
        const cx = ancre.x + enigme.player[0] - 1, cy = ancre.y + enigme.player[1] - 1;
        const gauche = g.gauche + cx * g.largeurCase, haut = g.haut + cy * g.hauteurCase;
        expect(meneur!.piedX > gauche && meneur!.piedX < gauche + g.largeurCase && meneur!.piedY > haut
            && meneur!.piedY < haut + g.hauteurCase, `pieds de ${meneur!.id} (${meneur!.piedX.toFixed(0)}, ${meneur!.piedY.toFixed(0)}) sur la case du joueur`).toBe(true);
        expect(meneur!.taille, 'échelle de l’exploration (px de monde)').toBeGreaterThanOrEqual(WORLD_HERO_SIZE - 1);
        // Sortie de l'énigme : bloc poussé à droite puis vers le bas, sur la plaque.
        for (const dir of ['down', 'right', 'up', 'right', 'down'] as const) {
            await pas(page, info, dir);
            await attendreArret(page);
            await page.waitForTimeout(400);
        }
        await expect(page.locator('body[data-poussee]'), 'énigme résolue').toHaveCount(0);
        await page.waitForTimeout(1_000);
        expect((await relever(page))?.heros.length, 'juste après la résolution, toujours un seul héros').toBe(1);
        // Un pas hors de la salle d'énigme : l'incrustation disparaît, le groupe revient.
        await pas(page, info, 'up');
        await attendreArret(page);
        await page.waitForTimeout(1_000);
        const apres = await relever(page);
        expect(apres?.heros.length, 'les quatre héros affichés hors de la salle').toBe(4);
        for (const h of apres!.heros) expect(h.taille, `${h.id} à l'échelle de l'exploration`).toBeGreaterThanOrEqual(WORLD_HERO_SIZE - 1);
    });
}
