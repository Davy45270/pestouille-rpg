import { expect, test, type Page, type TestInfo } from '@playwright/test';
import village from '../../content/tiled/village.json' with { type: 'json' };
import { ecran, ouvrir } from './ecrans-outils';
import { allerA, attendreArret, demarrer } from './outils';

const reperes = village.layers.find(couche => couche.name === 'reperes')!.objects!;
const portes = new Set(reperes.filter(objet => objet.type === 'lieu' || objet.type === 'sortie')
    .map(objet => `${objet.x / 16},${objet.y / 16}`));
const occupees = new Set(village.layers.find(couche => couche.name === 'objets')!.objects!.flatMap(objet =>
    Array.from({ length: objet.height / 16 }, (_, y) => Array.from({ length: objet.width / 16 }, (_, x) =>
        `${x + objet.x / 16},${y + objet.y / 16}`)).flat()));
const passageFerme = 'Passage fermé.';

async function partieNeuve(page: Page, info: TestInfo): Promise<void> {
    await demarrer(page, info, '/?graine=slice');
    await expect(page.locator('#scene canvas')).toBeVisible();
}

async function glisserContreUnObstacle(page: Page, prolonger = false): Promise<void> {
    const body = page.locator('body');
    const x = Number(await body.getAttribute('data-x'));
    const y = Number(await body.getAttribute('data-y'));
    const terrain = await page.evaluate(() => window.__PESTOUILLE_RPG_TEST__!.terrain()!);
    const bloque = (x: number, y: number) => terrain[y]?.[x] === '#' ||
        (occupees.has(`${x},${y}`) && !portes.has(`${x},${y}`));

    let meilleur: { dx: number; dy: number; distance: number } | undefined;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) {
        let distance = 1;
        while (distance < 32 && !bloque(x + dx * distance, y + dy * distance)) distance++;
        if (occupees.has(`${x + dx * distance},${y + dy * distance}`) && (!meilleur || distance < meilleur.distance)) {
            meilleur = { dx, dy, distance };
        }
    }
    expect(meilleur, 'bâtiment en ligne droite depuis le départ').toBeDefined();
    const { dx, dy, distance } = meilleur!;
    const scene = (await page.locator('#scene').boundingBox())!;
    const depart = { x: Math.round(scene.x + scene.width / 2), y: Math.round(scene.y + scene.height / 2) };
    const cdp = await page.context().newCDPSession(page);
    const doigt = (type: 'touchStart' | 'touchMove' | 'touchEnd', decalage = 0) =>
        cdp.send('Input.dispatchTouchEvent', {
            type, touchPoints: type === 'touchEnd' ? [] : [{ x: depart.x + dx * decalage, y: depart.y + dy * decalage, id: 1 }]
        });

    try {
        await doigt('touchStart');
        for (let i = 1; i <= 6; i++) await doigt('touchMove', i * 10);
        await page.waitForTimeout(3000);
        if (prolonger) {
            for (const decalage of [65, 70, 75]) {
                await doigt('touchMove', decalage);
                await page.waitForTimeout(150);
            }
        }
        await doigt('touchEnd');
    } finally {
        await cdp.detach();
    }
    await attendreArret(page);
    await expect(body, 'arrêt au bord de l’obstacle').toHaveAttribute('data-x', String(x + dx * (distance - 1)));
    await expect(body, 'arrêt au bord de l’obstacle').toHaveAttribute('data-y', String(y + dy * (distance - 1)));
}

function suivreLeJournal(page: Page) {
    return page.evaluateHandle(texte => {
        const journal = document.querySelector('#journal')!;
        const bilan = { nombre: 0, dernier: 0 };
        new MutationObserver(mutations => {
            for (const mutation of mutations) {
                for (const ajout of mutation.addedNodes) {
                    if (ajout instanceof HTMLParagraphElement) {
                        if (ajout.textContent === texte) bilan.nombre++;
                        bilan.dernier = performance.now();
                    }
                }
            }
        }).observe(journal, { childList: true });
        return bilan;
    }, passageFerme);
}

async function mesurerBande(page: Page): Promise<number> {
    await expect(page.locator('#scene canvas')).toBeVisible();
    await page.evaluate(() => new Promise<void>(resolve => requestAnimationFrame(() => requestAnimationFrame(() => resolve()))));
    const png = (await page.screenshot({ scale: 'css' })).toString('base64');
    return page.evaluate(async png => {
        const boitesVisibles = (selecteur: string) => [...document.querySelectorAll(selecteur)]
            .filter(element => element.checkVisibility({ visibilityProperty: true, opacityProperty: true }))
            .map(element => element.getBoundingClientRect())
            .filter(boite => boite.width > 0 && boite.height > 0);
        const haut = Math.ceil(Math.max(0, ...boitesVisibles('#entete, #hud, #hud .bourse').map(boite => boite.bottom)));
        const bas = Math.floor(Math.min(innerHeight, ...boitesVisibles('#fiche, #journal, #actions').map(boite => boite.top)));
        if (bas <= haut) throw new Error(`Aucune ligne à mesurer entre ${haut} et ${bas}`);

        const image = new Image();
        image.src = `data:image/png;base64,${png}`;
        await image.decode();
        const lecture = document.createElement('canvas');
        lecture.width = image.width;
        lecture.height = image.height;
        const contexte = lecture.getContext('2d')!;
        contexte.drawImage(image, 0, 0);
        const largeur = Math.floor(innerWidth / 3);
        const pixels = contexte.getImageData(largeur, haut, largeur, bas - haut).data;
        let maximum = 0;
        let suite = 0;
        for (let y = 0; y < bas - haut; y++) {
            let vide = true;
            for (let x = 0; x < largeur; x++) {
                const i = (y * largeur + x) * 4;
                if (pixels[i] !== 19 || pixels[i + 1] !== 31 || pixels[i + 2] !== 51) {
                    vide = false;
                    break;
                }
            }
            suite = vide ? suite + 1 : 0;
            maximum = Math.max(maximum, suite);
        }
        return maximum;
    }, png);
}

for (const [width, height] of [[405, 720], [390, 844]] as const) {
    test.describe(`téléphone ${width}×${height}`, () => {
        test.skip(({ isMobile }) => !isMobile, 'gestes et cadrage du projet tactile');
        test.use({ viewport: { width, height }, reducedMotion: 'reduce' });

        for (const etat of ['dialogue', 'carte', 'journal'] as const) {
            // La carte occupe l’espace découvert entre les interfaces visibles dans chacun des trois états.
            test(`village avec ${etat} ouvert, aucune bande vide de plus de 8 px`, async ({ page }, info) => {
                if (etat === 'journal') {
                    await partieNeuve(page, info);
                    await glisserContreUnObstacle(page);
                    await expect(page.locator('#journal')).toBeVisible();
                } else {
                    await ouvrir(page, ecran(etat));
                }
                expect(await mesurerBande(page), 'plus longue bande de la couleur d’effacement').toBeLessThanOrEqual(8);
            });
        }

        // Un glisser maintenu trois secondes bloque au bord, produit un seul refus et libère ensuite la carte.
        test('un seul refus par glisser et disparition du journal après 8 s', async ({ page }, info) => {
            await partieNeuve(page, info);
            const bilan = await suivreLeJournal(page);
            await glisserContreUnObstacle(page);
            await page.waitForFunction(etat => etat.dernier > 0 && performance.now() - etat.dernier >= 8000, bilan);
            expect.soft((await bilan.jsonValue()).nombre, 'nouveaux messages de passage fermé').toBe(1);
            const masqueCarte = await page.evaluate(() => {
                const journal = document.querySelector('#journal');
                return Boolean(journal?.checkVisibility({ visibilityProperty: true, opacityProperty: true })
                    && journal.getBoundingClientRect().height > 0);
            });
            expect(masqueCarte, 'journal encore affiché 8 s après le dernier message').toBe(false);
        });

        // De nouveaux déplacements du doigt dans la même direction ne répètent pas le refus du geste en cours.
        test('un seul refus quand le doigt continue de bouger contre le bâtiment', async ({ page }, info) => {
            await partieNeuve(page, info);
            const bilan = await suivreLeJournal(page);
            await glisserContreUnObstacle(page, true);
            expect((await bilan.jsonValue()).nombre, 'nouveaux messages de passage fermé').toBe(1);
        });

        // Le résumé replié de Premiers pas reste dégagé quand le journal affiche un message.
        test('Premiers pas et le journal occupent des surfaces distinctes', async ({ page }, info) => {
            // Partie neuve : le volet peut partir ouvert ; le premier pas du glisser le replie, comme chez le joueur.
            await partieNeuve(page, info);
            await expect(page.locator('[data-tutoriel] summary')).toHaveText('Premiers pas');
            await glisserContreUnObstacle(page);
            const resume = page.locator('[data-tutoriel]:not([open]) summary');
            await expect(resume, 'volet replié après le premier pas').toHaveText('Premiers pas');
            const journal = page.locator('#journal');
            await expect(journal.getByText(passageFerme, { exact: true }).first()).toBeVisible();
            await expect(resume).toBeVisible();
            const a = (await resume.boundingBox())!;
            const b = (await journal.boundingBox())!;
            const largeur = Math.max(0, Math.min(a.x + a.width, b.x + b.width) - Math.max(a.x, b.x));
            const hauteur = Math.max(0, Math.min(a.y + a.height, b.y + b.height) - Math.max(a.y, b.y));
            expect(largeur * hauteur, `intersection de ${largeur} × ${hauteur} px`).toBe(0);
        });

        // Après les longues répliques de la porte, les deux extrémités du journal affichent des messages entiers.
        test('le journal à la porte du temple affiche des messages entiers', async ({ page }, info) => {
            await ouvrir(page, ecran('foret'));
            await expect(page.locator('body')).toHaveAttribute('data-pret', 'oui');
            await allerA(page, info, 'forest.temple_gate');
            const journal = page.locator('#journal');
            await expect(journal.getByText(/les racines s'écartent assez pour laisser passer le groupe/)).toBeAttached();
            await expect(journal).toBeVisible();
            const mesures = await journal.evaluate(element => {
                const boite = element.getBoundingClientRect();
                const paragraphes = [...element.querySelectorAll('p')].map(p => p.getBoundingClientRect());
                const hautVisible = boite.top + element.clientTop;
                const basVisible = hautVisible + element.clientHeight;
                const premier = paragraphes.find(p => p.bottom > hautVisible && p.top < basVisible);
                const dernier = paragraphes.at(-1);
                if (!premier || !dernier) throw new Error('Aucun message visible dans le journal');
                return {
                    premierHaut: premier.top - boite.top,
                    dernierHaut: dernier.top - hautVisible,
                    dernierBas: basVisible - dernier.bottom
                };
            });
            expect.soft(mesures.premierHaut, 'haut du premier paragraphe visible').toBeGreaterThanOrEqual(-1);
            expect.soft(mesures.dernierHaut, 'haut du dernier paragraphe').toBeGreaterThanOrEqual(-1);
            expect(mesures.dernierBas, 'bas du dernier paragraphe').toBeGreaterThanOrEqual(-1);
        });
    });
}
