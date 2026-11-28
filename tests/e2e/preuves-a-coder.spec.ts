// Oracles e2e des exigences du MVP que le jeu ne réalise pas encore : chacun décrit ce qu'un joueur devrait voir.
// `test.fail()` tant que l'exigence n'est pas codée ; le jour où elle l'est, le test passe, test.fail le fait rougir :
// retirer alors `test.fail()` et remplacer « [Exxx à coder] » par « [Exxx] ».
// Le marqueur « [Exxx à coder] » n'est volontairement pas « [Exxx] » : un oracle ne doit pas compter comme preuve.
import { expect, test } from '@playwright/test';
import { DELAI_REJEU } from './ecrans-outils';
import { activer, demarrer, ouvrirMenu, pas } from './outils';

test('[E306][E386] le village enseigne le déplacement, le dialogue, la carte, l’inventaire et la quête principale', async ({ page }, info) => {
    await demarrer(page, info);
    // Un tutoriel guide le joueur dès son arrivée : une consigne par geste, dans une zone dédiée.
    const tutoriel = page.locator('[data-tutoriel]');
    await expect(tutoriel).toBeVisible({ timeout: 5_000 });
    for (const geste of [/déplac/i, /parler/i, /carte/i, /objets|inventaire/i, /quête/i]) await expect(tutoriel).toContainText(geste);
});

test('[E308] dans la forêt, le groupe apprend sa première compétence de métier', async ({ page }, info) => {
    const competences = async (etape: string): Promise<string[]> => {
        await page.goto(`/?rejeu=${etape}`);
        await expect(page.locator(`[data-lieu="${etape}"]`)).toBeVisible({ timeout: DELAI_REJEU });
        await ouvrirMenu(page, info, 'Compétences');
        return page.locator('#fiche[data-ecran="competences"] p').allInnerTexts();
    };
    const village = await competences('village');
    const foret = await competences('foret');
    expect(foret.filter(c => !village.includes(c)).length, 'une compétence nouvelle après la forêt').toBeGreaterThan(0);
    await expect(page.locator('#journal')).toContainText(/apprend/i);
});

test('[E230] une cinématique se passe d’une commande', async ({ page }, info) => {
    await page.goto('/');
    await activer(page, info, page.locator('#jouer'));
    const cinematique = page.locator('[data-cinematique]');
    await expect(cinematique).toBeVisible({ timeout: 5_000 });
    await activer(page, info, cinematique.getByRole('button', { name: /passer/i }));
    await expect(cinematique).toBeHidden();
    await expect(page.locator('[data-lieu]')).toBeVisible();
});

// E047 : l'ancien oracle cherchait le menu « Équipement » dès le démarrage, avant tout combat. La spec fonctionnelle
// (« Boucle de jeu ») place l'amélioration de l'équipement APRÈS le combat et le butin ; l'oracle conforme à cet ordre
// est `tests/e2e/parcours.spec.ts` « [E047] le butin de la forêt améliore l'équipement avant l'entrée au temple ».

test('[E505][E507] la caméra d’exploration suit le héros', async ({ page }, info) => {
    await demarrer(page, info);
    const camera = () => page.evaluate(() => window.__PESTOUILLE_RPG_TEST__?.camera() ?? null);
    const depart = await camera();
    expect(depart, 'crochet de test camera() exposé par la scène').not.toBeNull();
    const grille = () => page.evaluate(() => window.__PESTOUILLE_RPG_TEST__!.grilleEcran());
    expect((await grille())?.largeurCase).toBe(32);
    for (let i = 0; i < 4; i++) {
        await pas(page, info, 'right');
    }
    // La caméra est bornée au village : si le village entier tient en largeur dans la scène (grand écran), il reste
    // entièrement visible et la caméra n'a pas à bouger ; sinon, elle suit le héros vers la droite.
    const tient = await page.evaluate(() => {
        const g = window.__PESTOUILLE_RPG_TEST__!.grilleEcran()!, terrain = window.__PESTOUILLE_RPG_TEST__!.terrain()!;
        const scene = document.querySelector('#scene')!.getBoundingClientRect();
        return g.gauche >= scene.left - 1 && g.gauche + terrain[0]!.length * g.largeurCase <= scene.right + 1;
    });
    if (tient) expect((await camera())?.x, 'village entier visible : caméra immobile').toBe(depart?.x);
    else await expect.poll(async () => (await camera())?.x, { message: 'la caméra suit le héros' }).not.toBe(depart?.x);
    expect((await grille())?.largeurCase).toBe(32);
});

test('[E306][E386] les cinq gestes du village sont cochés après leur réalisation', async ({ page }, info) => {
    await demarrer(page, info);
    const tutoriel = page.locator('[data-tutoriel]');
    await expect(tutoriel.getByRole('checkbox', { checked: false })).toHaveCount(5);
    const fermer = () => activer(page, info, page.locator('#fiche').getByRole('button', { name: 'Fermer' }));
    await activer(page, info, page.locator('[data-interagir="parler"]'));
    await fermer();
    await expect(tutoriel.locator('[data-geste="talk"] input')).toBeChecked();
    for (const [nom, geste] of [['Carte', 'map'], ['Objets', 'inventory'], ['Quêtes', 'quest']] as const) {
        await ouvrirMenu(page, info, nom);
        await fermer();
        await expect(tutoriel.locator(`[data-geste="${geste}"] input`)).toBeChecked();
    }
    await pas(page, info, 'right');
    await expect(tutoriel.locator('[data-geste="move"] input')).toBeChecked();
});
