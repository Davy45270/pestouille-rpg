import { expect, test } from '@playwright/test';
import { ouvrir } from './ecrans-outils';

// Relecture du 25/11 (côte à côte 062395a, second regard agy) : chaque bouton d'action du combat portait deux icônes
// côte à côte, l'icône de la maquette (m01-boutons) et celle de la planche d'éléments (e04-icones). Un bouton porte une
// seule icône : celle de la planche d'éléments au combat ordinaire, celle de la maquette contre le boss.
for (const [id, atlas] of [['combat', 'e04-icones'], ['boss', 'm01-boutons']] as const) {
    test(`[icônes] ${id} : chaque commande porte une seule icône, de l'atlas ${atlas}`, async ({ page }) => {
        await page.setViewportSize({ width: 390, height: 844 });
        await ouvrir(page, { id, chemin: `/?rejeu=${id}`, attendre: '#panneau[data-ecran="combat"]' });
        const boutons = await page.locator('#panneau [data-cmd]').evaluateAll(liste => liste.map(b => ({
            cmd: (b as HTMLElement).dataset.cmd,
            cadres: [...b.querySelectorAll<HTMLElement>('.icones-commande [data-cadre]')].map(i => i.dataset.cadre ?? '')
        })));
        expect(boutons.length, 'commandes du combat').toBeGreaterThanOrEqual(4);
        expect(boutons.filter(b => b.cadres.length !== 1), 'commandes sans icône unique').toEqual([]);
        const commandes = boutons.filter(b => b.cmd !== 'soothe');
        expect(commandes.filter(b => !b.cadres[0]!.startsWith(`${atlas}/`)), `icônes hors de l'atlas ${atlas}`).toEqual([]);
    });
}
