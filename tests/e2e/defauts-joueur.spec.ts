import { expect, test, type Locator } from '@playwright/test';
import { ecran, ouvrir, type BoiteSprite } from './ecrans-outils';

const formats = [
    { width: 390, height: 844 },
    { width: 360, height: 640 },
    { width: 1280, height: 800 }
];

function intersection(a: BoiteSprite, b: BoiteSprite): number {
    return Math.max(0, Math.min(a.x + a.width, b.x + b.width) - Math.max(a.x, b.x))
        * Math.max(0, Math.min(a.y + a.height, b.y + b.height) - Math.max(a.y, b.y));
}

async function boite(element: Locator): Promise<BoiteSprite> {
    const mesure = await element.boundingBox();
    if (!mesure) throw new Error(`Boîte absente : ${element.toString()}`);
    return mesure;
}

test('[D1] les fonds de la forêt sont sans personnages et les sprites restent distincts', async ({ page }) => {
    for (const format of formats) {
        await page.setViewportSize(format);
        for (const rejeu of [
            'foret', 'pont', 'camp-inventaire', 'butin-camp', 'bestiaire', 'envol-village',
            'course-foret', 'sommeil-camp', 'marche-nord', 'marche-sud', 'marche-est', 'marche-ouest'
        ]) {
            await ouvrir(page, { id: rejeu, chemin: `/?rejeu=${rejeu}`, attendre: 'body[data-node^="forest."] #scene canvas' });
            if (rejeu === 'foret') await expect(page.locator('body')).toHaveAttribute('data-node', 'forest.camp');
            // Au-delà des bords nord et sud, le fond se prolonge en miroir (copies du même art) : on compte les arts.
            const fond = () => page.evaluate(() => [...new Set(window.__PESTOUILLE_RPG_TEST__?.sprites()
                .map(({ cle }) => cle.replace(/^sprite-/u, '')).filter(cle => cle.startsWith('fond-')))]);
            await expect.poll(fond).toHaveLength(1);
            const fonds = await fond();
            expect.soft(fonds, rejeu).toEqual([expect.stringMatching(/^fond-(village|foret|temple)$/u)]);
            if (rejeu === 'foret') expect.soft(fonds, 'fond au campement').toEqual(['fond-foret']);
            const rendu = await page.evaluate(() => window.__PESTOUILLE_RPG_TEST__?.boites());
            expect(rendu).toBeTruthy();
            if (!rendu) continue;
            const heros = rendu.units.filter(({ team }) => team === 'hero').map(sprite => sprite.affiche ?? sprite);
            expect(heros).toHaveLength(4);
            const canevas = { x: 0, y: 0, width: rendu.width, height: rendu.height };
            for (const sprite of [...heros, ...rendu.decor]) {
                expect(intersection(sprite, canevas) / (canevas.width * canevas.height), rejeu).toBeLessThanOrEqual(.25);
            }
            for (const [index, hero] of heros.entries()) {
                for (const autre of heros.slice(index + 1)) expect(intersection(hero, autre), rejeu).toBe(0);
            }
        }
    }
});

test('[D2] les commandes permises face au Roncier sont toutes visibles et atteignables sans défilement', async ({ page }) => {
    for (const format of formats) {
        await page.setViewportSize(format);
        await ouvrir(page, ecran('boss'));
        // Contre un boss vivant, la fuite est refusée sans tirage (docs/game-rules/combat.md) : aucun bouton Fuite.
        await expect(page.locator('#actions [data-cmd="flee"]')).toHaveCount(0);
        expect(await page.locator('#actions').evaluate(el => [window.scrollY, el.scrollTop])).toEqual([0, 0]);
        const commandes = page.locator('#actions .commandes-principales button');
        const mesures = await commandes.evaluateAll(boutons => boutons.map(bouton => {
            const { left, top, right, bottom, width, height } = bouton.getBoundingClientRect();
            const rognages: string[] = [];
            for (let parent = bouton.parentElement; parent; parent = parent.parentElement) {
                const style = getComputedStyle(parent);
                const cadre = parent.getBoundingClientRect();
                // clientLeft/clientWidth sont en px CSS de l'élément, getBoundingClientRect en px affichés : sous `zoom`
                // (--echelle-ui au bureau), on ramène tout en px affichés.
                const z = parent.currentCSSZoom;
                const x = cadre.left + parent.clientLeft * z;
                const y = cadre.top + parent.clientTop * z;
                if ((style.overflowX !== 'visible' && (left < x - .5 || right > x + parent.clientWidth * z + .5))
                    || (style.overflowY !== 'visible' && (top < y - .5 || bottom > y + parent.clientHeight * z + .5))) {
                    rognages.push(parent.id || parent.tagName);
                }
            }
            const cible = document.elementFromPoint(left + width / 2, top + height / 2);
            return { commande: bouton.textContent.trim(), left, top, right, bottom, width, height, rognages, atteint: bouton.contains(cible) };
        }));
        expect.soft(mesures.map(m => m.commande)).toEqual(['Attaque', 'Compétence', expect.stringMatching(/^Objet\b/u), 'Défense']);
        for (const { commande, left, top, right, bottom, width, height, rognages, atteint } of mesures) {
            const contexte = `${format.width}×${format.height}, ${commande}`;
            expect.soft(Math.min(left, top, format.width - right, format.height - bottom), contexte).toBeGreaterThanOrEqual(0);
            expect.soft(rognages, contexte).toEqual([]);
            expect.soft(atteint, contexte).toBe(true);
            expect.soft(Math.min(width, height), contexte).toBeGreaterThanOrEqual(44);
        }
    }
});

test('[D3] Oui et Non affichent uniquement le mot dessiné et gardent leur nom accessible', async ({ page }) => {
    for (const format of formats) {
        await page.setViewportSize(format);
        await ouvrir(page, ecran('recrutement'));
        for (const nom of ['Oui', 'Non']) {
            const bouton = page.getByRole('button', { name: nom, exact: true });
            await expect(bouton).toBeVisible();
            const libelles = await bouton.locator('span:not(.illustration):visible').evaluateAll(spans => spans
                .filter(span => span.textContent.trim()).map(span => {
                    const { width, height } = span.getBoundingClientRect();
                    return { texte: span.textContent, width, height };
                }));
            expect.soft(libelles, nom).toEqual([]);
            const sprite = bouton.locator(`[data-sprite="bouton-${nom.toLowerCase()}"]`);
            const { hauteur, opacite, atteint } = await sprite.evaluate(el => {
                const { x, y, width, height } = el.getBoundingClientRect();
                const cible = document.elementFromPoint(x + width / 2, y + height / 2);
                return { hauteur: height, opacite: getComputedStyle(el).opacity, atteint: cible === el || cible === el.closest('button') };
            });
            expect.soft(hauteur, nom).toBeGreaterThanOrEqual(40);
            expect.soft(opacite, nom).toBe('1');
            expect.soft(atteint, nom).toBe(true);
        }
    }
});

test('[D4] les panneaux laissent la place au contenu et la victoire affiche les gains effectifs', async ({ page }) => {
    for (const format of formats) {
        await page.setViewportSize(format);
        for (const rejeu of ['inventaire', 'victoire', 'recrutement', 'boss']) {
            await ouvrir(page, ecran(rejeu));
            await expect.soft(page.locator('[data-sprite="cadre-bois"]:visible'), rejeu).toHaveCount(0, { timeout: 500 });
            if (rejeu === 'boss') continue;
            const panneau = page.getByRole('dialog');
            const contenu = panneau.locator('.contenu-modale');
            expect.soft((await boite(contenu)).width / (await boite(panneau)).width, rejeu).toBeGreaterThanOrEqual(.90);
            if (rejeu === 'victoire') {
                const gains = await contenu.locator('.recompenses li').allTextContents();
                expect(gains.length).toBeGreaterThan(0);
                expect.soft(gains.filter(gain => /(?:^|\s)0\s+\S|[×x]\s*0(?:\s|$)/u.test(gain))).toEqual([]);
                const icones = await Promise.all((await contenu.locator('.recompenses .illustration').all()).map(boite));
                expect(icones).toHaveLength(gains.length);
                for (const [index, icone] of icones.entries()) {
                    for (const autre of icones.slice(index + 1)) expect(intersection(icone, autre)).toBe(0);
                }
            }
        }
    }
});

test('[D5] Jouer et Continuer mesurent au moins 44 par 44 pixels CSS', async ({ page }) => {
    for (const format of formats) {
        await page.setViewportSize(format);
        await ouvrir(page, ecran('titre'));
        const personnages = await boite(page.locator('#portraits'));
        for (const nom of ['Jouer', 'Continuer']) {
            const bouton = await boite(page.getByRole('button', { name: nom, exact: true }));
            const contexte = `${format.width}×${format.height}, ${nom}`;
            expect.soft(Math.min(bouton.width, bouton.height), contexte).toBeGreaterThanOrEqual(44);
            expect.soft(intersection(bouton, personnages), contexte).toBe(0);
        }
    }
});

test('[D6] les réponses épousent leur sprite et le portrait suit le titre', async ({ page }) => {
    for (const format of formats) {
        await page.setViewportSize(format);
        await ouvrir(page, ecran('recrutement'));
        const contexte = `${format.width}×${format.height}`;
        const titre = await boite(page.getByRole('heading', { name: 'Recrutement de créature', exact: true }));
        const portrait = await boite(page.locator('.portrait-creature'));
        expect.soft(portrait.y - titre.y - titre.height, contexte).toBeLessThanOrEqual(24);
        for (const nom of ['Oui', 'Non']) {
            const bouton = page.getByRole('button', { name: nom, exact: true });
            const mesure = await boite(bouton);
            const sprite = await boite(bouton.locator(`[data-sprite="bouton-${nom.toLowerCase()}"]`));
            const style = await bouton.evaluate(el => {
                const css = getComputedStyle(el);
                return {
                    fond: css.backgroundColor,
                    image: css.backgroundImage,
                    bordures: [css.borderTopWidth, css.borderRightWidth, css.borderBottomWidth, css.borderLeftWidth]
                };
            });
            const ecart = Math.max(
                Math.abs(mesure.x - sprite.x), Math.abs(mesure.y - sprite.y),
                Math.abs(mesure.x + mesure.width - sprite.x - sprite.width),
                Math.abs(mesure.y + mesure.height - sprite.y - sprite.height)
            );
            expect.soft(sprite.height, `${contexte}, ${nom}`).toBeGreaterThanOrEqual(40);
            const transparent = style.fond === 'rgba(0, 0, 0, 0)' && style.image === 'none'
                && style.bordures.every(largeur => largeur === '0px');
            expect.soft(transparent ? 0 : ecart, `${contexte}, ${nom} : ${JSON.stringify(style)}`).toBeLessThanOrEqual(2);
        }
    }
});

test('[D7] Fermer reste à la taille de son contenu sur la fin de quête', async ({ page }) => {
    for (const format of formats) {
        await page.setViewportSize(format);
        await ouvrir(page, ecran('victoire'));
        const bouton = page.getByRole('dialog').getByRole('button', { name: 'Fermer', exact: true });
        // Mesures ramenées en px CSS du bouton : au bureau, l'interface est agrandie par `zoom` (--echelle-ui).
        const { width, height, contenu } = await bouton.evaluate(el => {
            const texte = document.createRange();
            texte.selectNodeContents(el);
            const z = el.currentCSSZoom, b = el.getBoundingClientRect();
            return { width: b.width / z, height: b.height / z, contenu: texte.getBoundingClientRect().width / z };
        });
        const contexte = `${format.width}×${format.height}`;
        expect.soft(height, contexte).toBeGreaterThanOrEqual(44);
        expect.soft(height, contexte).toBeLessThanOrEqual(56);
        expect.soft(width, `${contexte}, contenu de ${contenu} px`).toBeLessThanOrEqual(contenu + 48);
    }
});

test('[D8] seules des lignes entières sont visibles dans le journal d’exploration', async ({ page }) => {
    await page.clock.install();
    for (const format of formats) {
        await page.setViewportSize(format);
        await ouvrir(page, ecran('foret'));
        const journal = page.locator('#journal');
        await expect(journal.locator('p').first()).toBeAttached();
        await page.clock.fastForward(4_100);
        await expect(journal).toBeHidden();
        await page.getByRole('button', { name: 'Journal', exact: true }).click();
        await expect(journal).toBeVisible();
        const lignes = await journal.evaluate(el => {
            const cadre = el.getBoundingClientRect();
            const z = el.currentCSSZoom;      // bordures en px CSS, cadres en px affichés (zoom --echelle-ui au bureau)
            const gauche = Math.max(0, cadre.left + el.clientLeft * z);
            const haut = Math.max(0, cadre.top + el.clientTop * z);
            const droite = Math.min(innerWidth, cadre.right - parseFloat(getComputedStyle(el).borderRightWidth) * z);
            const bas = Math.min(innerHeight, cadre.bottom - parseFloat(getComputedStyle(el).borderBottomWidth) * z);
            return [...el.querySelectorAll('p')].map(ligne => {
                const { left, top, right, bottom, height } = ligne.getBoundingClientRect();
                return {
                    texte: ligne.textContent, hauteur: height,
                    visible: Math.max(0, Math.min(bas, bottom) - Math.max(haut, top)),
                    entiere: left >= gauche && top >= haut && right <= droite && bottom <= bas
                };
            }).filter(ligne => ligne.visible > 0);
        });
        const contexte = `${format.width}×${format.height}`;
        expect.soft(lignes.length, contexte).toBeGreaterThan(0);
        expect.soft(lignes.filter(ligne => !ligne.entiere), contexte).toEqual([]);
    }
});
