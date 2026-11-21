import { expect, test, type Page, type TestInfo } from '@playwright/test';
import { ecran, ouvrir } from './ecrans-outils';
import { activer, demarrer, ouvrirMenu } from './outils';

async function preuve(page: Page, info: TestInfo, nom: string, attendus: readonly string[]): Promise<void> {
    const relever = () => page.evaluate(() => window.__cadresVisibles());
    await expect.poll(relever).toEqual(expect.arrayContaining([...attendus]));
    const cadres = await relever();
    await info.attach(nom, { body: await page.screenshot(), contentType: 'image/png' });
    await info.attach(`${nom}-cadres`, { body: JSON.stringify(cadres), contentType: 'application/json' });
}

test('les Quêtes affichent les sept flammes et leur progression', async ({ page }, info) => {
    await ouvrir(page, ecran('village'));
    await ouvrirMenu(page, info, 'Quêtes');
    await expect(page.locator('.flammes [data-flamme="a-trouver"]')).toHaveCount(7);
    await preuve(page, info, 'flammes', ['orange', 'rouge', 'bleue', 'verte', 'cyan', 'violette', 'rose']
        .map(couleur => `e04-icones/sprite-flamme-${couleur}`));
});

test('les planches des objets, équipements et métiers se consultent dans leurs fiches', async ({ page }, info) => {
    await ouvrir(page, ecran('village'));
    for (const [menu, titre, cadres] of [
        ['Équipement', 'Types d’équipement', ['m01-icones/sprite-bouclier', 'm01-icones/sprite-armure', 'p02-objets/sprite-bottes']],
        ['Objets', 'Types d’objets', ['m01-icones/sprite-potion-rouge', 'm01-icones/sprite-grimoire', 'p02-objets/sprite-plume']],
        ['Métiers', 'Illustrations des métiers', ['e03-objets/sprite-metier-pretre', 'e03-objets/sprite-metier-artisan']]
    ] as const) {
        await ouvrirMenu(page, info, menu);
        await activer(page, info, page.locator('#fiche summary').filter({ hasText: titre }));
        await preuve(page, info, menu, cadres);
        await page.keyboard.press('Escape');
        await expect(page.locator('#fiche')).toBeHidden();
    }
});

test('le camp et son bestiaire emploient le décor et les croquis de créatures', async ({ page }, info) => {
    await ouvrir(page, ecran('foret'));
    // Le décor du campement est employé dans la fiche Camp ; l'exploration pose le fond de forêt, sans héros peints.
    await ouvrirMenu(page, info, 'Camp');
    await preuve(page, info, 'campement', ['m02-fonds/sprite-fond-campement']);
    await activer(page, info, page.locator('#fiche summary').filter({ hasText: 'Croquis de créatures' }));
    const groupes = {
        'e03-personnages': ['florifeu', 'sanglieron', 'givreloup'],
        'e04-monstres': ['champignon', 'sanglier-epineux', 'plante-buisson', 'coffre-mimic', 'mage-sombre', 'loup-givre'],
        'm02-creatures': ['mossling-fleuri', 'champignon-mignon', 'champignon-mignon-evolue', 'lapin', 'sanglier-brun', 'sanglier-brun-evolue']
    };
    const cadres = Object.entries(groupes).flatMap(([atlas, noms]) => noms.map(nom => `${atlas}/sprite-${nom}`));
    await preuve(page, info, 'croquis', info.project.use.hasTouch ? cadres.slice(0, 3) : cadres);
});

test('[E307] à pied depuis la place, chaque compagnon rejoint le groupe et fait avancer la quête', async ({ page }, info) => {
    await demarrer(page, info, '/?graine=slice');
    const body = page.locator('body');
    async function aller(lieu: string): Promise<void> {
        await activer(page, info, page.locator(`#actions [data-go="${lieu}"]`));
        await expect(body).toHaveAttribute('data-node', lieu, { timeout: 15_000 });
        await expect(body).not.toHaveAttribute('data-marche', 'oui');
    }

    let precedente = 0;
    for (const [lieu, heros, membres, phrase] of [
        ['village.inn', 'lila', 2, "Lila : Ce sort-là m'obéit."],
        ['village.forge', 'borin', 3, 'Borin : Le feu ne prend plus.'],
        ['village.home', 'nox', 4, 'Nox : Sans elle, je ne sors pas.']
    ] as const) {
        await aller(lieu);
        await expect(page.locator('#journal')).toContainText(phrase);
        await expect(page.locator('#hud .membre')).toHaveCount(membres);
        await expect(page.locator(`#hud [data-membre=${heros}]`)).toBeVisible();
        await ouvrirMenu(page, info, 'Quêtes');
        const texte = await page.locator('#fiche p').first().innerText();
        const etapes = Number(/·\s*(\d+)\/\d+/u.exec(texte)?.[1]);
        expect(etapes).toBeGreaterThan(precedente);
        precedente = etapes;
        await page.keyboard.press('Escape');
        await aller('village.place');
    }
});
