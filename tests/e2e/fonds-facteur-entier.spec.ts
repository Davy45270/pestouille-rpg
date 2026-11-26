import { expect, test } from '@playwright/test';
import { ecran, ouvrir } from './ecrans-outils';

// A2 (plan v2) : tout fond s'affiche à un facteur entier, en plus proche voisin. Côte à côte 062395a : fonds de la forêt,
// du temple et des combats agrandis de 2,4 à 3,4 fois, flous et crénelés. Mesure : px CSS par px de l'atlas, sur les
// 6 formats et les écrans à fond peint.
// Exemption (arbitrage du 25/11) : quand la file et la case devant Pestouille ne tiennent pas au facteur entier qui couvre
// l'écran, la scène dézoome à l'entier inférieur ; si cet entier laisserait une bande sur les côtés, le zoom reste
// fractionnaire. Les seuls cas permis sont nommés ici ; tout autre fond fractionnaire est une faute.
// - foret 844×390 : en paysage, la couverture est fixée par la largeur ; la file ne tient pas à l'entier au-dessus, et
//   l'entier en dessous laisserait une bande à gauche et à droite.
const EXEMPTES: readonly string[] = ['foret 844×390'];
const MARCHES = ['source-est', 'source-ouest'] as const;

for (const [largeur, hauteur] of [[390, 844], [360, 740], [844, 390], [1280, 800], [412, 488], [390, 664]] as const) {
    // Le temple : son fond peint est la façade du parvis ; l'intérieur est en carreaux (décision David 26/11, bouton).
    for (const id of ['foret', 'source', ...MARCHES, 'parvis', 'combat', 'boss'] as const) {
        test(`[A2] ${id} en ${largeur}×${hauteur} : fond affiché à un facteur entier`, async ({ page }) => {
            await page.setViewportSize({ width: largeur, height: hauteur });
            await ouvrir(page, id.startsWith('source') ? { id, chemin: `/?rejeu=${id}`, attendre: '[data-lieu="foret"]' }
                : id === 'parvis' ? { id, chemin: '/?rejeu=parvis', attendre: 'body[data-cases-hors-sol="0"] #scene canvas' } : ecran(id));
            const fonds = (await page.evaluate(() => window.__PESTOUILLE_RPG_TEST__!.echelles()))
                .filter(e => e.atlas.endsWith('-fonds'));
            expect(fonds.length, 'fond relevé').toBeGreaterThan(0);
            const cas = `${id} ${largeur}×${hauteur}`;
            const exempte = EXEMPTES.includes(cas);
            expect(fonds.some(e => e.fractionnaire), `${cas} : dézoom fractionnaire`).toBe(exempte);
            if (exempte) {
                // Preuve de l'exemption : à l'entier inférieur, le fond (largeur relevée × entier / échelle actuelle) ne
                // couvrirait plus la largeur de l'écran, une bande resterait sur les côtés.
                const bandes = fonds.filter(e => !e.fractionnaire || e.largeur * Math.floor(e.echelle + 1e-3) / e.echelle >= largeur - 0.5)
                    .map(e => `${e.cle} ×${e.echelle.toFixed(3)} : ${Math.round(e.largeur * Math.floor(e.echelle + 1e-3) / e.echelle)} px à l'entier inférieur`);
                expect(bandes, `${cas} : exemption sans bande prouvée`).toEqual([]);
                console.log(`[A2] exemption ${cas} : ${fonds.map(e => `×${e.echelle.toFixed(3)} ; ${Math.round(e.largeur * Math.floor(e.echelle + 1e-3) / e.echelle)} px < ${largeur} px`).join(' / ')}`);
                return;
            }
            const non = fonds.filter(e => Math.abs(e.echelle - Math.round(e.echelle)) > 0.02 || e.echelle < 0.98)
                .map(e => `${e.cle} ×${e.echelle.toFixed(3)}`);
            expect(non, 'fonds à un facteur non entier').toEqual([]);
        });
    }
}
