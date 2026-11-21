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

async function mesurerScene(page: Page, hauteur: number) {
    const scene = await boite(page.locator('#scene'));
    const actions = await boite(page.locator('#actions'));
    expect(scene.height).toBeGreaterThanOrEqual(hauteur * .60);
    expect(actions.y - bas(scene)).toBeGreaterThanOrEqual(-1);
    expect(actions.y - bas(scene)).toBeLessThanOrEqual(16);
    expect(bas(actions)).toBeLessThanOrEqual(hauteur);
    return { scene, actions };
}

async function mesurerHud(page: Page, scene: Boite, actions: Boite) {
    const hud = await boite(page.locator('#hud'));
    expect(hud.y).toBeGreaterThanOrEqual(scene.y);
    expect(bas(hud)).toBeLessThanOrEqual(bas(scene) + 1);
    expect(bas(scene) - bas(hud)).toBeLessThanOrEqual(16);
    expect(actions.y - bas(hud)).toBeLessThanOrEqual(16);
    const cartes = page.locator('#hud .membre');
    await expect(cartes).toHaveCount(4);
    const fiches = await Promise.all((await cartes.all()).map(boite));
    for (const fiche of fiches) {
        expect(fiche.y).toBeGreaterThanOrEqual(hud.y);
        expect(bas(fiche)).toBeLessThanOrEqual(bas(hud));
    }
    expect(actions.y - Math.max(...fiches.map(bas))).toBeLessThanOrEqual(16);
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

function mesurerRangee(boites: Boite[]): void {
    const [premier, ...suite] = boites;
    expect(boites).toHaveLength(4);
    for (const [index, box] of suite.entries()) {
        expect(box.x - droite(boites[index]!)).toBeGreaterThanOrEqual(4);
        expect(Math.abs(bas(box) - bas(premier!))).toBeLessThanOrEqual(1);
    }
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
    expect(image.width).toBeGreaterThanOrEqual(largeur * .35);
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

        test('village : au moins 60 % de jeu visible et quatre héros côte à côte', async ({ page }, info) => {
            await ouvrir(page, ecran('village'));
            const { scene, actions } = await mesurerScene(page, height);
            const { hud, fiches } = await mesurerHud(page, scene, actions);
            const { heros, reperes, pestouille } = await mesurerSprites(page, 4);
            if (width < 800) {
                const [a, b, c, d] = fiches;
                expect([b!.y, d!.y]).toEqual([a!.y, c!.y]);
                expect(c!.y).toBeGreaterThanOrEqual(bas(a!));
                expect([c!.x, d!.x]).toEqual([a!.x, b!.x]);
                expect(b!.x).toBeGreaterThanOrEqual(droite(a!));
            }
            const canvas = await boite(page.locator('#scene canvas'));
            // La bande de jeu s’arrête au début des fiches, même si le canevas continue derrière.
            const hauteurVisible = Math.min(bas(canvas), hud.y, actions.y, height) - Math.max(canvas.y, 0);
            const partVisible = hauteurVisible / height;
            expect(partVisible).toBeGreaterThanOrEqual(.60);
            const textes = await page.locator('#hud .membre :is(strong, .niveau, .jauge > span:first-child, .jauge-max):visible')
                .evaluateAll(els => els.map(el => parseFloat(getComputedStyle(el).fontSize)));
            expect(Math.min(...textes)).toBeGreaterThanOrEqual(16);
            const cibles = await Promise.all((await page.locator('#actions button:visible, #entete button:visible').all()).map(boite));
            expect(Math.min(...cibles.flatMap(cible => [cible.width, cible.height]))).toBeGreaterThanOrEqual(44);
            mesurerRangee(heros);
            expect(Math.abs(bas(pestouille) - bas(heros[0]!))).toBeLessThanOrEqual(4);
            expect(pestouille.y).toBeGreaterThanOrEqual(scene.y + scene.height / 2);
            expect(bas(pestouille)).toBeLessThanOrEqual(hud.y);
            expect(reperes.length).toBeGreaterThan(0);
            const bourse = await boite(page.locator('#hud .bourse'));
            expect(ecart(pestouille, bourse)).toBeGreaterThanOrEqual(0);
            const ecarts = heros.flatMap((hero, i) => {
                expect(hero.y).toBeGreaterThanOrEqual(scene.y + scene.height / 2);
                expect(bas(hero)).toBeLessThanOrEqual(hud.y);
                expect(ecart(hero, bourse)).toBeGreaterThanOrEqual(0);
                return [...heros.slice(i + 1), ...reperes].map(autre => ecart(hero, autre));
            });
            const ecartMinimal = Math.min(...ecarts);
            expect(ecartMinimal).toBeGreaterThanOrEqual(4);
            const directions = await boite(page.locator('#actions .directions'));
            expect(directions.y - Math.max(...fiches.map(bas))).toBeLessThanOrEqual(16);
            await noter(info, 'mesures du village', { scene, canvas, hauteurVisible, partVisible, hud, fiches, textes, actions, cibles, directions, heros, pestouille, reperes, ecartMinimal });
        });

        test('combat : quatre héros alignés, camps disjoints et six actions encadrées contre les fiches', async ({ page }, info) => {
            await ouvrir(page, ecran('combat'));
            const { scene, actions } = await mesurerScene(page, height);
            const { hud, fiches } = await mesurerHud(page, scene, actions);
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
            expect(bas(pestouille)).toBeLessThanOrEqual(hud.y);
            const hauteurs = heros.map(hero => hero.height);
            const videAvant = width === 390 ? 194.16 : width === 360 ? 112.71 : 8;
            const vide = Math.min(...heros.map(hero => hero.y)) - Math.max(...ennemis.map(bas));
            await noter(info, 'vide du combat', { videAvant, vide });
            expect(vide).toBeLessThanOrEqual(videAvant * .75);
            const hauteurAvant = width === 390 ? 87.5 : width === 360 ? 80 : 150;
            // En mobile, quatre cadres et trois intervalles de 8 px se partagent la largeur disponible.
            const hauteurCible = Math.min(1.2 * hauteurAvant, (scene.width - 3 * 8) / 4);
            for (const [i, hero] of heros.entries()) {
                expect(hauteurs[i]).toBeCloseTo(hauteurCible, 0);
                expect(hero.y).toBeGreaterThanOrEqual(Math.max(...ennemis.map(bas)) + 4);
                expect(bas(hero)).toBeLessThanOrEqual(hud.y);
            }
            const titre = await boite(page.locator('#actions [data-hero]'));
            expect(titre.y - Math.max(...fiches.map(bas))).toBeLessThanOrEqual(16);
            const cadre = page.locator('#actions > [data-sprite="cadre-bois"]');
            await expect(cadre).toBeVisible();
            expect(await cadre.evaluate(el => getComputedStyle(el).backgroundImage)).toContain('m02-bois.webp');
            const commandes = page.locator('.commandes-principales');
            const grille = await commandes.evaluate(el => {
                const style = getComputedStyle(el);
                return { display: style.display, columns: style.gridTemplateColumns, rows: style.gridTemplateRows };
            });
            expect(grille.display).toBe('grid');
            expect(grille.columns.split(' ')).toHaveLength(3);
            expect(grille.rows.split(' ')).toHaveLength(2);
            const boutons = commandes.locator('button');
            await expect(boutons).toHaveCount(6);
            const cases = await Promise.all((await boutons.all()).map(boite));
            expect(Math.min(...cases.flatMap(cible => [cible.width, cible.height]))).toBeGreaterThanOrEqual(44);
            const textes = await page.locator('#hud .membre :is(strong, .niveau, .jauge > span:first-child, .jauge-max):visible, #actions button:visible')
                .evaluateAll(els => els.map(el => parseFloat(getComputedStyle(el).fontSize)));
            expect(Math.min(...textes)).toBeGreaterThanOrEqual(16);
            for (const [i, box] of cases.entries()) {
                expect(box.y).toBe(cases[i < 3 ? 0 : 3]!.y);
                expect(box.x).toBe(cases[i % 3]!.x);
                expect(bas(box)).toBeLessThanOrEqual(bas(actions));
            }
            expect(cases[3]!.y).toBeGreaterThanOrEqual(bas(cases[0]!));
            const couleur = await page.locator('[data-cmd="attack"]').evaluate(el => getComputedStyle(el).backgroundColor);
            expect(couleur).toBe('rgb(29, 80, 145)');
            await noter(info, 'mesures du combat', { scene, hud, fiches, actions, titre, grille, cases, textes, heros, pestouille, ennemis, bases, hauteurs, hauteurCible });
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
