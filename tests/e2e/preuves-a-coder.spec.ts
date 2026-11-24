// Oracles e2e des exigences du MVP que le jeu ne réalise pas encore : chacun décrit ce qu'un joueur devrait voir.
// `test.fail()` tant que l'exigence n'est pas codée ; le jour où elle l'est, le test passe, test.fail le fait rougir :
// retirer alors `test.fail()` et remplacer « [Exxx à coder] » par « [Exxx] ».
// Le marqueur « [Exxx à coder] » n'est volontairement pas « [Exxx] » : un oracle ne doit pas compter comme preuve.
import { expect, test, type Page } from '@playwright/test';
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
    // Village v2 (lot 2) : plus de fond de 960×540 à cadrer, la scène est à l'échelle native (zoom 1, aucune image
    // agrandie, A2). L'intention demeure : la caméra suit le héros, et le monde dessiné (village et bois) remplit toute la
    // scène, au départ comme après les pas (P18) : aucune bande du fond vide de Phaser (#131f33) n'apparaît.
    expect(depart?.zoom, 'échelle native du village').toBe(1);
    expect(await fondVide(page), 'scène remplie au départ').toBe(0);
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
    expect(await fondVide(page), 'scène remplie après les pas').toBe(0);
});

/** Lignes et colonnes de la scène peintes à 95 % ou plus de la couleur de fond de Phaser (#131f33) : des bandes vides,
 * hors du monde dessiné. Un pixel sombre isolé d'un décor ne compte pas. */
async function fondVide(page: Page): Promise<number> {
    const png = (await page.locator('#scene canvas').screenshot({ animations: 'disabled' })).toString('base64');
    return page.evaluate(async png => {
        const image = new Image();
        image.src = `data:image/png;base64,${png}`;
        await image.decode();
        const c = document.createElement('canvas');
        c.width = image.width; c.height = image.height;
        const ctx = c.getContext('2d', { willReadFrequently: true })!;
        ctx.drawImage(image, 0, 0);
        const { width: l, height: h } = c, d = ctx.getImageData(0, 0, l, h).data;
        const fond = (x: number, y: number) => { const i = 4 * (y * l + x); return Math.abs(d[i]! - 0x13) + Math.abs(d[i + 1]! - 0x1f) + Math.abs(d[i + 2]! - 0x33) <= 6; };
        let bandes = 0;
        for (let y = 0; y < h; y++) { let n = 0; for (let x = 0; x < l; x++) if (fond(x, y)) n++; if (n >= .95 * l) bandes++; }
        for (let x = 0; x < l; x++) { let n = 0; for (let y = 0; y < h; y++) if (fond(x, y)) n++; if (n >= .95 * h) bandes++; }
        return bandes;
    }, png);
}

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
