// Captures de David du 28/11 (19:55, salle d'énigme du temple) : Pestouille se tenait sur le sol du hall, à gauche de la
// salle, et Lila sur sa bordure de blocs. En énigme de blocs, le groupe était posé en rangée sans tenir compte des cases
// de l'incrustation. Exigence : les PIEDS de chaque membre (bas-centre de sa boîte) tombent sur une dalle libre de
// l'incrustation, jamais sur le bloc à pousser, une bordure ou le sol du hall ; le sprite peut déborder vers le haut.
// Les héros gardent l'échelle de l'exploration (« personnages à la même échelle ») : aucune réduction dans l'énigme.
import { expect, test } from '@playwright/test';
import { WORLD_HERO_SIZE } from '../../packages/renderer-phaser/src/layout';
import { newBlocks } from '../../packages/world/src/puzzles';
import { ouvrir } from './ecrans-outils';

const FORMATS = [[360, 569], [390, 844], [1280, 800]] as const;

for (const [largeur, hauteur] of FORMATS) {
    test(`énigme de blocs en ${largeur}×${hauteur} : les pieds de chaque membre sur une dalle libre, à l'échelle de l'exploration`, async ({ page }) => {
        await page.setViewportSize({ width: largeur, height: hauteur });
        await ouvrir(page, { id: 'blocs', chemin: '/?rejeu=blocs', attendre: '#scene' });
        await page.waitForTimeout(2_000);
        const enigme = newBlocks();
        const releve = await page.evaluate(() => {
            const t = window.__PESTOUILLE_RPG_TEST__!;
            const b = t.boites(), g = t.grilleEcran(), ancre = t.repere('temple.blocks');
            const canevas = document.querySelector('#scene canvas')!.getBoundingClientRect();
            if (!b || !g || !ancre) return null;
            const sx = canevas.width / b.width, sy = canevas.height / b.height, zoom = t.etatCamera().zoom;
            return { g, ancre, heros: b.units.filter(u => u.team === 'hero').map(u => ({ id: u.id,
                piedX: canevas.left + (u.x + u.width / 2) * sx, piedY: canevas.top + (u.y + u.height) * sy,
                taille: Math.max(u.width, u.height) / zoom })) };
        });
        expect(releve, 'boîtes, grille et repère de l’énigme relevés').not.toBeNull();
        const { g, ancre, heros } = releve!;
        expect(heros.length, 'membres du groupe affichés').toBeGreaterThan(1);
        // Dalles praticables de l'incrustation : case (colonne, rangée) de l'énigme → case (x, y) de la carte.
        const dalles = enigme.map.flatMap((ligne, rangee) => Array.from(ligne).flatMap((c, colonne) =>
            c === '.' && !(colonne === enigme.block[0] && rangee === enigme.block[1])
                ? [{ x: ancre.x + colonne - 1, y: ancre.y + rangee - 1 }] : []));
        for (const h of heros) {
            const dalle = dalles.find(({ x, y }) => {
                const gauche = g.gauche + x * g.largeurCase, haut = g.haut + y * g.hauteurCase;
                return h.piedX > gauche && h.piedX < gauche + g.largeurCase && h.piedY > haut && h.piedY < haut + g.hauteurCase;
            });
            expect(dalle, `pieds de ${h.id} (${h.piedX.toFixed(0)}, ${h.piedY.toFixed(0)}) sur une dalle libre`).toBeDefined();
            expect(h.taille, `${h.id} à l'échelle de l'exploration (px de monde)`).toBeGreaterThanOrEqual(WORLD_HERO_SIZE - 1);
        }
    });
}
