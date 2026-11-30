import { expect, test, type Locator, type Page, type TestInfo } from '@playwright/test';
import { ecran, ouvrir } from './ecrans-outils';
import { mesurerOpacite, releverSprites } from './opacite-sprites';
import { activer } from './outils';

interface Boite { x: number; y: number; width: number; height: number }
const droite = (box: Boite): number => box.x + box.width;
const bas = (box: Boite): number => box.y + box.height;

async function boite(locator: Locator): Promise<Boite> {
    const box = await locator.boundingBox();
    if (!box) throw new Error(`Boîte absente : ${locator.toString()}`);
    return box;
}

// Lot 1 de la v2 : la scène remplit l'écran ; le lieu, le menu, le groupe (bandeau fin) et les commandes sont posés
// dessus. On ne mesure plus un empilement « scène, fiches, commandes » mais ce qui reste du décor (E2).
async function mesurerScene(page: Page, hauteur: number) {
    const scene = await boite(page.locator('#scene'));
    const actions = await boite(page.locator('#actions'));
    const largeur = page.viewportSize()!.width;
    expect(scene.height).toBeGreaterThanOrEqual(hauteur * .98);
    expect(scene.width).toBeGreaterThanOrEqual(largeur * .98);
    expect(bas(actions)).toBeLessThanOrEqual(hauteur);
    return { scene, actions };
}

/** Part de la scène couverte par les éléments posés dessus (lieu et menu, groupe, commandes), en surface. */
async function couverture(page: Page, scene: Boite): Promise<number> {
    const boites = await page.locator('#entete:visible, #hud:visible, #actions:visible').evaluateAll(els => els.map(el => {
        const r = el.getBoundingClientRect();
        return { x: r.x, y: r.y, width: r.width, height: r.height };
    }));
    // Somme des intersections avec la scène : un majorant de l'union (les éléments ne se recouvrent pas).
    const aire = boites.reduce((somme, b) => {
        const l = Math.max(0, Math.min(droite(b), droite(scene)) - Math.max(b.x, scene.x));
        const h = Math.max(0, Math.min(bas(b), bas(scene)) - Math.max(b.y, scene.y));
        return somme + l * h;
    }, 0);
    return aire / (scene.width * scene.height);
}

async function mesurerHud(page: Page, scene: Boite) {
    const hud = await boite(page.locator('#hud'));
    expect(hud.y).toBeGreaterThanOrEqual(scene.y - 1);
    expect(bas(hud)).toBeLessThanOrEqual(bas(scene) + 1);
    const cartes = page.locator('#hud .membre');
    await expect(cartes).toHaveCount(4);
    const fiches = await Promise.all((await cartes.all()).map(boite));
    for (const fiche of fiches) {
        expect(fiche.y).toBeGreaterThanOrEqual(hud.y - 1);
        expect(bas(fiche)).toBeLessThanOrEqual(bas(hud) + 1);
    }
    return { hud, fiches };
}

async function mesurerSprites(page: Page, nombre: number) {
    const canvas = page.locator('#scene canvas');
    await expect(canvas).toBeVisible();
    await expect.poll(() => page.evaluate(() => window.__PESTOUILLE_RPG_TEST__?.boites()?.units.length)).toBe(nombre);
    await page.evaluate(() => new Promise<number>(resolve => requestAnimationFrame(resolve)));
    const releve = await page.evaluate(releverSprites, false);
    if (!releve) throw new Error('Caméra Phaser indisponible');
    const { rendu, canevas: dom } = releve;
    const scene = await boite(page.locator('#scene'));
    expect(Math.abs(dom.height - scene.height)).toBeLessThanOrEqual(1);
    expect(Math.abs(dom.width - scene.width)).toBeLessThanOrEqual(1);
    const projeter = ({ x, y, width, height }: Boite): Boite => ({
        x: dom.x + x * dom.width / rendu.width, y: dom.y + y * dom.height / rendu.height,
        width: width * dom.width / rendu.width, height: height * dom.height / rendu.height
    });
    const sprites = rendu.units.map(sprite => ({ team: sprite.team, ...projeter(sprite) }));
    for (const sprite of sprites) {
        expect(sprite.width).toBeGreaterThan(0);
        expect(sprite.height).toBeGreaterThan(0);
        expect(sprite.x).toBeGreaterThanOrEqual(dom.x - 1);
        expect(sprite.y).toBeGreaterThanOrEqual(dom.y - 1);
        expect(droite(sprite)).toBeLessThanOrEqual(droite(dom) + 1);
        expect(bas(sprite)).toBeLessThanOrEqual(bas(dom) + 1);
    }
    const reperes = rendu.landmarks.map(projeter);
    const peints = await mesurerOpacite(page, releve);
    const pestouille = peints.find(sprite => sprite.id === 'pestouille')!;
    expect(pestouille.x).toBeGreaterThanOrEqual(dom.x - 1);
    expect(pestouille.y).toBeGreaterThanOrEqual(dom.y - 1);
    expect(droite(pestouille)).toBeLessThanOrEqual(droite(dom) + 1);
    expect(bas(pestouille)).toBeLessThanOrEqual(bas(dom) + 1);
    for (const autre of [...peints.filter(sprite => sprite !== pestouille), ...reperes]) {
        expect(ecart(pestouille, autre)).toBeGreaterThanOrEqual(4);
    }
    return {
        pestouille,
        heros: sprites.filter(s => s.team === 'hero'),
        ennemis: sprites.filter(s => s.team === 'enemy'),
        reperes
    };
}

function ecart(a: Boite, b: Boite): number {
    return Math.max(b.x - droite(a), a.x - droite(b), b.y - bas(a), a.y - bas(b));
}

async function mesurerPortrait(page: Page, scene: Boite, largeur: number) {
    const dialogue = page.locator('#fiche[data-ecran="dialogue"]');
    const portrait = dialogue.locator('img.portrait-dialogue');
    const papier = dialogue.locator('.parchemin-dialogue');
    await expect(portrait).toBeVisible();
    await expect.poll(() => portrait.evaluate((img: HTMLImageElement) => img.naturalWidth)).toBeGreaterThan(0);
    expect(await portrait.evaluate(img => getComputedStyle(img).opacity)).toBe('1');
    const panneau = await boite(dialogue), image = await boite(portrait), parchemin = await boite(papier);
    expect(panneau.width).toBeGreaterThanOrEqual(largeur * .95);
    // La taille du portrait (30 % de la hauteur ou 35 % de la largeur, panneau sous la moitié) est vérifiée pour chaque
    // interlocuteur et sur les 6 formats par dialogue-hauteur.spec.ts (arbitrage du 25/11) ; ici, seulement qu'il est dessiné.
    expect(Math.min(image.width, image.height)).toBeGreaterThan(40);
    expect(droite(image)).toBeLessThan(parchemin.x);
    expect(Math.abs(panneau.x - scene.x)).toBeLessThanOrEqual(1);
    expect(Math.abs(bas(panneau) - bas(scene))).toBeLessThanOrEqual(1);
    expect(image.y).toBeGreaterThanOrEqual(panneau.y);
    expect(bas(image)).toBeLessThanOrEqual(bas(panneau));
    await expect(dialogue.locator('.nom-interlocuteur')).toBeVisible();
    return { panneau, image, parchemin };
}

async function mesurerDialogue(page: Page, scene: Boite, largeur: number) {
    const portrait = await mesurerPortrait(page, scene, largeur);
    const dialogue = page.locator('#fiche[data-ecran="dialogue"]');
    const replique = dialogue.locator('.paroles p:visible');
    const fleche = dialogue.locator('[data-replique="suivante"]');
    await expect(replique).toHaveCount(1);
    await expect(fleche).toBeVisible();
    await expect(fleche).toHaveText('▼');

    const tailleTexte = await replique.evaluate(el => parseFloat(getComputedStyle(el).fontSize));
    expect(tailleTexte).toBeGreaterThanOrEqual(16);
    const motsParLigne = await replique.evaluate(el => {
        const texte = el.firstChild;
        if (!texte || texte.nodeType !== Node.TEXT_NODE) throw new Error('Texte de réplique absent');
        const mots = new Map<number, number>();
        const range = document.createRange();
        for (const mot of (texte.textContent ?? '').matchAll(/[\p{L}\p{N}]+(?:['’][\p{L}\p{N}]+)*/gu)) {
            range.setStart(texte, mot.index);
            range.setEnd(texte, mot.index + mot[0].length);
            const ligne = range.getBoundingClientRect().top;
            mots.set(ligne, (mots.get(ligne) ?? 0) + 1);
        }
        return [...mots.values()];
    });
    expect(Math.max(...motsParLigne)).toBeGreaterThanOrEqual(6);
    const texte = await boite(replique);
    expect(bas(texte)).toBeLessThanOrEqual(bas(portrait.panneau));
    expect(await dialogue.evaluate(el => el.scrollHeight - el.clientHeight)).toBeLessThanOrEqual(1);
    return { ...portrait, motsParLigne, tailleTexte };
}

const noter = (info: TestInfo, nom: string, mesures: object): Promise<void> =>
    info.attach(nom, { body: JSON.stringify(mesures, null, 2), contentType: 'application/json' });

const formats = [[390, 844, 'tactile'], [360, 740, 'tactile'], [1280, 800, 'clavier']] as const;
for (const [width, height, projet] of formats) {
    test.describe(`habillage réel en ${width} × ${height}`, () => {
        test.beforeEach(async ({ page }, info) => {
            test.skip(info.project.name !== projet);
            await page.setViewportSize({ width, height });
        });

        test('village : la scène remplit l’écran, le décor reste visible à 70 % et la file de quatre héros reste lisible', async ({ page }, info) => {
            await ouvrir(page, ecran('village'));
            const { scene, actions } = await mesurerScene(page, height);
            const { hud, fiches } = await mesurerHud(page, scene);
            const { heros, reperes, pestouille } = await mesurerSprites(page, 4);
            // E2 : le décor non couvert par le lieu, le menu, le groupe et les commandes.
            const couvert = await couverture(page, scene);
            expect(couvert, 'part de la scène couverte').toBeLessThanOrEqual(.30);
            expect(new Set(fiches.map(fiche => fiche.y)).size, 'les quatre portraits sur une rangée').toBe(1);
            const jauges = page.getByRole('progressbar', { name: / — (PV|PM)$/ });
            await expect(jauges).toHaveCount(8);
            for (const jauge of await jauges.all()) {
                await expect(jauge).toBeVisible();
                await expect(jauge).toHaveAttribute('aria-valuenow', /^\d+$/);
                await expect(jauge).toHaveAttribute('aria-valuemax', /^[1-9]\d*$/);
            }
            const details = page.getByRole('button', { name: 'Détails du groupe' });
            await expect(details).toHaveAttribute('aria-expanded', 'false');
            await details.click();
            await expect(details).toHaveAttribute('aria-expanded', 'true');
            const textes = await page.locator('#hud .membre :is(strong, .niveau, .jauge > span:first-child, .jauge-max):visible')
                .evaluateAll(els => els.map(el => parseFloat(getComputedStyle(el).fontSize)));
            expect(textes.length).toBeGreaterThanOrEqual(12);
            expect(Math.min(...textes)).toBeGreaterThanOrEqual(16);
            await details.click();
            await expect(details).toHaveAttribute('aria-expanded', 'false');
            const cibles = await Promise.all((await page.locator('#actions button:visible, #entete button:visible').all()).map(boite));
            expect(Math.min(...cibles.flatMap(cible => [cible.width, cible.height]))).toBeGreaterThanOrEqual(44);
            expect(heros).toHaveLength(4);
            const groupe = await page.evaluate(() => window.__PESTOUILLE_RPG_TEST__!.boites()!.groupe);
            expect(groupe).toHaveLength(4);
            expect(groupe!.every(membre => !membre.muree)).toBe(true);
            expect(Math.abs(bas(pestouille) - bas(heros[0]!))).toBeLessThanOrEqual(4);
            expect(reperes.length).toBeGreaterThan(0);
            // Les héros ne passent pas sous le groupe ni sous les commandes.
            for (const hero of heros) {
                for (const recouvrant of [hud, ...cibles]) expect(ecart(hero, recouvrant)).toBeGreaterThanOrEqual(0);
            }
            const ecarts = heros.flatMap((hero, i) => [...heros.slice(i + 1), ...reperes].map(autre => ecart(hero, autre)));
            const ecartMinimal = Math.min(...ecarts);
            expect(ecartMinimal).toBeGreaterThanOrEqual(4);
            await noter(info, 'mesures du village', { scene, couvert, hud, fiches, textes, actions, cibles, heros, pestouille, reperes, ecartMinimal });
        });

        test('combat : quatre héros alignés, camps disjoints, ennemis grands et six actions au pouce', async ({ page }, info) => {
            await ouvrir(page, ecran('combat'));
            const { scene, actions } = await mesurerScene(page, height);
            const { hud } = await mesurerHud(page, scene);
            const { heros, ennemis, pestouille } = await mesurerSprites(page, 6);
            expect(heros).toHaveLength(4);
            expect(ennemis).toHaveLength(2);
            const sprites = [...heros, ...ennemis];
            for (const [index, sprite] of sprites.entries()) {
                for (const autre of sprites.slice(index + 1)) expect(ecart(sprite, autre)).toBeGreaterThanOrEqual(4);
            }
            const bases = heros.map(bas);
            expect(Math.max(...bases) - Math.min(...bases)).toBeLessThanOrEqual(4);
            expect(Math.abs(bas(pestouille) - bases[0]!)).toBeLessThanOrEqual(4);
            expect(pestouille.y).toBeGreaterThanOrEqual(Math.max(...ennemis.map(bas)) + 4);
            // E4 (amendé par David le 24/11) : un ennemi ordinaire fait au moins 22 % de la hauteur de la scène, pour
            // laisser grandir l'équipe (equipe-combat.spec.ts).
            expect(Math.max(...ennemis.map(e => e.height))).toBeGreaterThanOrEqual(.22 * scene.height);
            const commandes = page.locator('.commandes-principales button');
            await expect(commandes).toHaveCount(6);
            const cases = await Promise.all((await commandes.all()).map(boite));
            // D7 : cibles ≥ 48 px, dans le tiers bas en portrait, sur le côté droit en paysage et sur le bureau.
            expect(Math.min(...cases.flatMap(cible => [cible.width, cible.height]))).toBeGreaterThanOrEqual(48);
            for (const c of cases) {
                if (height > width) expect(c.y).toBeGreaterThanOrEqual(height * .62);
                else expect(c.x).toBeGreaterThanOrEqual(width * .55);
                expect(bas(c)).toBeLessThanOrEqual(height);
                for (const sprite of sprites) expect(ecart(c, sprite), 'les commandes ne cachent aucun combattant').toBeGreaterThanOrEqual(0);
            }
            for (const sprite of sprites) expect(ecart(sprite, hud), 'le groupe ne cache aucun combattant').toBeGreaterThanOrEqual(0);
            const textes = await page.locator('#hud .membre :is(strong, .niveau, .jauge > span:first-child, .jauge-max):visible, #actions button:visible')
                .evaluateAll(els => els.map(el => parseFloat(getComputedStyle(el).fontSize)));
            expect(Math.min(...textes)).toBeGreaterThanOrEqual(16);
            const couleur = await page.locator('[data-cmd="attack"]').evaluate(el => getComputedStyle(el).backgroundColor);
            expect(couleur).toBe('rgb(29, 80, 145)');
            await noter(info, 'mesures du combat', { scene, hud, actions, cases, textes, heros, pestouille, ennemis, bases });
        });

        test('dialogue : portrait chargé, pleine largeur et passage à la réplique suivante', async ({ page }, info) => {
            await ouvrir(page, ecran('dialogue'));
            const { scene, actions } = await mesurerScene(page, height);
            await expect(page.locator('.nom-interlocuteur')).toHaveText('Princesse Églantine');
            const eglantine = await mesurerDialogue(page, scene, width);
            const replique = page.locator('.paroles p:visible');
            await expect(replique).toContainText('Les Sept Flammes');
            await activer(page, info, page.locator('[data-replique="suivante"]'));
            await expect(replique).toHaveCount(1);
            await expect(replique).toContainText('Une luciole');
            const tailleSuivante = await replique.evaluate(el => parseFloat(getComputedStyle(el).fontSize));
            expect(tailleSuivante).toBeGreaterThanOrEqual(16);

            await ouvrir(page, ecran('village'));
            await activer(page, info, page.locator('#actions [data-interagir="parler"]'));
            const autreScene = await boite(page.locator('#scene'));
            await expect(page.locator('img[data-sprite="aubepin-portrait"]')).toBeVisible();
            const aubepin = await mesurerPortrait(page, autreScene, width);
            await noter(info, 'mesures des dialogues', { scene, actions, eglantine, tailleSuivante, aubepin });
        });
    });
}
