import { expect, test } from '@playwright/test';
import { ouvrir } from './ecrans-outils';

// La formation ennemie se centre dans la zone de combat libre : toute la largeur de la scène, sauf la colonne du menu
// d'action quand celui-ci monte jusqu'à la hauteur des ennemis. Le 25/11 en 1280×800, les deux ennemis étaient serrés
// à gauche (centre à 27 % de la largeur) alors que le menu n'occupait que le coin bas droit : la moitié droite restait vide.
const FORMATS = [[390, 844], [360, 740], [844, 390], [1280, 800], [412, 488], [390, 664]] as const;
const ECRANS = [['combat', '/?rejeu=combat'], ['boss', '/?rejeu=boss']] as const;
const TOLERANCE = 0.15;

type Releve = { centre: number; gauche: number; droite: number; nombre: number };

for (const [largeur, hauteur] of FORMATS) {
    for (const [id, chemin] of ECRANS) {
        test(`[combat] ${largeur}×${hauteur} ${id} : groupe ennemi centré dans la zone de combat libre`, async ({ page }) => {
            await page.setViewportSize({ width: largeur, height: hauteur });
            await ouvrir(page, { id, chemin, attendre: '#actions button' });
            await expect.poll(() => page.evaluate(() => window.__PESTOUILLE_RPG_TEST__?.ennemisEcran().length ?? 0)).toBeGreaterThan(0);
            await page.waitForTimeout(400);
            const r: Releve = await page.evaluate(() => {
                const ennemis = window.__PESTOUILLE_RPG_TEST__!.ennemisEcran();
                const scene = document.querySelector('#scene')!.getBoundingClientRect();
                const actions = document.querySelector('#actions')!.getBoundingClientRect();
                const haut = Math.min(...ennemis.map(e => e.y)), bas = Math.max(...ennemis.map(e => e.y + e.height));
                const gaucheE = Math.min(...ennemis.map(e => e.x)), droiteE = Math.max(...ennemis.map(e => e.x + e.width));
                // Le menu d'action ne retire sa colonne que s'il chevauche la bande des ennemis et se tient à droite.
                const colonne = actions.height > 0 && actions.top < bas && actions.bottom > haut && actions.left > scene.left + scene.width / 3;
                const gauche = scene.left, droite = colonne ? actions.left : scene.right;
                return { centre: (gaucheE + droiteE) / 2, gauche, droite, nombre: ennemis.length };
            });
            const largeurZone = r.droite - r.gauche, milieu = (r.gauche + r.droite) / 2;
            expect(Math.abs(r.centre - milieu) / largeurZone,
                `${r.nombre} ennemi(s), centre ${r.centre.toFixed(0)} px, zone ${r.gauche.toFixed(0)}–${r.droite.toFixed(0)} px`)
                .toBeLessThanOrEqual(TOLERANCE);
        });
    }
}
