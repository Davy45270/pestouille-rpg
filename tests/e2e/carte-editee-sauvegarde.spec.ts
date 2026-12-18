import { expect, test, type Page } from '@playwright/test';
import { deserialize, newGame, serialize, step, xpForLevel } from '@pestouille/engine';
import { data, playSlice } from '../unit/slice-bot';
import { activer, demarrer, emplacement, lancer, ouvrirMenu } from './outils';

const sauvegardeVillage = (x: number, y: number): string => serialize({
    ...newGame(data, 'village'), grid: { mapId: 'village_lucioles_overworld', at: { x, y } }
});

// [E348] Une partie lancée depuis l'éditeur (« Jouer » une carte éditée) ne touche jamais la sauvegarde de campagne.
// Le 25/11, la relecture adverse a montré deux chemins qui l'atteignaient : la première ouverture de « Carte »
// (geste du tutoriel, écrit dans l'entrée « auto ») et « Nouvelle partie » (qui l'effaçait).
const TEMOIN = '{"temoin":"campagne de David, à garder"}';

async function ouvrirCarteEtAttendreSauvegarde(page: Page): Promise<void> {
    await page.locator('#ouvrir-menus').click();
    await page.locator('#menus button', { hasText: 'Carte' }).click();
    await expect(page.locator('#fiche[data-ecran="carte"]')).toBeVisible();
    await expect.poll(() => page.locator('body').getAttribute('data-sauvegarde')).toBe('ok');
}

test('[E348] jouer une carte éditée laisse la sauvegarde de campagne intacte (Carte, puis Nouvelle partie)', async ({ page }) => {
    await page.goto('/pilote.html');
    await expect(page.locator('#carte option')).not.toHaveCount(0);
    await emplacement(page, TEMOIN);
    await page.locator('#jouer-carte').click();
    await page.waitForURL(/[?&]carte=/u);
    await expect(page.locator('body')).toHaveAttribute('data-pret', 'oui');
    await expect.poll(() => page.evaluate(() => window.__PESTOUILLE_RPG_TEST__?.carte()?.pret ?? false), { timeout: 30_000 }).toBe(true);

    // Premier chemin : ouvrir « Carte » coche un geste du tutoriel, ce qui écrivait l'état d'essai dans « auto ».
    await ouvrirCarteEtAttendreSauvegarde(page);
    expect(await emplacement(page), 'après « Carte »').toBe(TEMOIN);

    // Second chemin : « Nouvelle partie », confirmée, effaçait l'entrée « auto ».
    page.once('dialog', d => { void d.accept(); });
    await page.keyboard.press('Escape');
    await page.locator('#ouvrir-menus').click();
    await page.locator('#menus [data-cmd="reset"]').click();
    const introduction = page.locator('dialog[data-cinematique]');
    await expect(introduction).toBeVisible();
    await introduction.getByRole('button', { name: 'Passer', exact: true }).click();
    await expect(introduction).toBeHidden();
    await expect(page.locator('#journal')).toContainText('Nouvelle partie.');
    await expect(page.locator('body')).toHaveAttribute('data-sauvegarde', 'ok');
    const essai = async () => deserialize((await emplacement(page, undefined, 'essai-carte'))!);
    expect((await essai()).tutorial ?? []).not.toContain('map');
    expect(await emplacement(page), 'après l’écriture initiale de l’essai').toBe(TEMOIN);

    // La nouvelle ouverture de la carte déclenche une autre écriture dans la même file.
    await ouvrirCarteEtAttendreSauvegarde(page);
    expect((await essai()).tutorial).toContain('map');
    expect(await emplacement(page), 'après « Nouvelle partie »').toBe(TEMOIN);
});

test('Reprendre lit la progression sauvegardée depuis un autre onglet', async ({ page, context }, info) => {
    await page.goto('/pilote.html');
    await emplacement(page, sauvegardeVillage(16, 12));
    await page.goto('/');
    await expect(page.locator('body')).toHaveAttribute('data-pret', 'oui');
    await expect(page.locator('#continuer')).toBeEnabled();

    const autre = await context.newPage();
    await demarrer(autre, info);
    await autre.keyboard.press('ArrowRight');
    await expect(autre.locator('body')).toHaveAttribute('data-x', '17');
    await autre.locator('#ouvrir-menus').click();
    await autre.locator('#menus button', { hasText: 'Carte' }).click();
    await expect(autre.locator('body')).toHaveAttribute('data-sauvegarde', 'ok');
    expect(deserialize((await emplacement(autre))!).grid?.at).toEqual({ x: 17, y: 12 });
    const trajetVersPlace = (onglet: Page) =>
        onglet.evaluate(() => window.__PESTOUILLE_RPG_TEST__!.trajet('village.place'));
    const trajet = await trajetVersPlace(autre);
    expect(trajet).toHaveLength(2);

    await page.bringToFront();
    await lancer(page, info, true);
    await expect(page.locator('body')).toHaveAttribute('data-x', '17');
    await expect(page.locator('body')).toHaveAttribute('data-y', '12');
    expect(await trajetVersPlace(page)).toEqual(trajet);
});

test('Reprendre recale une sauvegarde dont la case est devenue un mur', async ({ page }, info) => {
    await page.goto('/pilote.html');
    await emplacement(page, sauvegardeVillage(16, 10));
    await page.goto('/');
    await expect(page.locator('body')).toHaveAttribute('data-pret', 'oui');
    await lancer(page, info, true);
    await expect(page.locator('body')).toHaveAttribute('data-x', '15');
    await expect(page.locator('body')).toHaveAttribute('data-y', '12');
    expect(await page.evaluate(() => window.__PESTOUILLE_RPG_TEST__!.terrain()?.[12]?.[15])).toBe('.');
});

test('Reprendre reste au titre si la sauvegarde a disparu depuis l’ouverture du titre', async ({ page }, info) => {
    await page.goto('/pilote.html');
    await emplacement(page, sauvegardeVillage(15, 12));
    await page.goto('/');
    await expect(page.locator('body')).toHaveAttribute('data-pret', 'oui');
    await expect(page.locator('#continuer')).toBeEnabled();
    await emplacement(page, null);

    await activer(page, info, page.locator('#continuer'));
    await expect(page.locator('#titre [role="alert"]')).toHaveText('Sauvegarde introuvable.');
    await expect(page.locator('#titre')).toBeVisible();
    await expect(page.locator('#continuer')).toBeFocused();
    await expect(page.locator('[data-lieu]')).toHaveCount(0);
    expect(await emplacement(page)).toBeNull();

    // Seule une demande explicite doit maintenant lancer le jeu.
    await activer(page, info, page.locator('#jouer'));
    await activer(page, info, page.locator('[data-cinematique]').getByRole('button', { name: 'Passer' }));
    await expect(page.locator('body')).toHaveAttribute('data-sauvegarde', 'ok');
    await expect(page.locator('#journal')).toContainText('Nouvelle partie.');
    await expect(page.locator('body')).toHaveAttribute('data-x', '16');
    await expect(page.locator('body')).toHaveAttribute('data-y', '12');
});

for (const cas of ['refus', 'lecture impossible', 'version future']) {
    test(`le titre reste ouvert sans introduction ni écriture après ${cas}`, async ({ page }) => {
        await page.goto('/pilote.html');
        const avant = cas === 'version future' ? JSON.stringify({ format: 'pestouille-rpg', version: 99 }) : sauvegardeVillage(16, 12);
        await emplacement(page, avant);
        await page.goto('/');
        await expect(page.locator('#continuer')).toBeEnabled();
        await page.evaluate(impossible => {
            const put = Object.getOwnPropertyDescriptor(IDBObjectStore.prototype, 'put')!.value as IDBObjectStore['put'];
            document.body.dataset.ecritures = '0';
            IDBObjectStore.prototype.put = function (...args) {
                document.body.dataset.ecritures = '1';
                return put.apply(this, args);
            };
            if (impossible) {
                const get = Object.getOwnPropertyDescriptor(IDBObjectStore.prototype, 'get')!.value as IDBObjectStore['get'];
                IDBObjectStore.prototype.get = function () {
                    IDBObjectStore.prototype.get = get;
                    throw new Error('Lecture interrompue');
                };
            }
        }, cas === 'lecture impossible');
        if (cas === 'refus') {
            page.once('dialog', d => { void d.dismiss(); });
            await page.locator('#jouer').click();
        } else await page.locator('#continuer').click();
        await expect(page.locator('#titre [role="alert"]')).toContainText(
            cas === 'refus' ? 'non démarrée' : cas === 'lecture impossible' ? 'Lecture impossible' : 'refusée');
        await expect(page.locator('#titre')).toBeVisible();
        await expect(page.locator('[data-cinematique]')).toBeHidden();
        await page.keyboard.press('ArrowRight');
        expect(await emplacement(page)).toBe(avant);
        await expect(page.locator('body')).toHaveAttribute('data-ecritures', '0');
    });
}

test('la victoire de campagne rallume la flamme du HUD et de la fiche Quêtes sans objet', async ({ page }, info) => {
    const { state } = playSlice('graine-1', data, 'v1.0');
    expect(state.inventory.first_flame).toBeUndefined();
    await page.goto('/pilote.html');
    await emplacement(page, serialize(state));
    await page.goto('/');
    await lancer(page, info, true);
    await expect(page.locator('#hud .bourse [data-sprite="flamme-orange"]')).toBeVisible();
    await ouvrirMenu(page, info, 'Quêtes');
    await expect(page.locator('#fiche [data-flamme="trouvee"]')).toHaveCount(1);
    await expect(page.getByRole('img', { name: 'Flamme 1 retrouvée' })).toBeVisible();
});

test('la région accessible décrit la reprise des blocs et la poussée suivante', async ({ page }, info) => {
    let s = newGame(data, 'graine-1');
    for (const action of playSlice('graine-1').actions) {
        s = step(s, data, action).state;
        if (s.puzzle?.kind === 'blocks') break;
    }
    s = step(s, data, { type: 'push', dir: 'down' }).state;
    await page.goto('/pilote.html');
    await emplacement(page, serialize(s));
    await page.goto('/');
    await lancer(page, info, true);
    const region = page.locator('#annonce-blocs[aria-live="polite"][aria-atomic="true"]');
    await expect(region).toContainText('Bloc colonne 2, ligne 2. Dalle colonne 3, ligne 3. Vous êtes colonne 1, ligne 2.');
    await page.keyboard.press('ArrowRight');
    await expect(region).toContainText('Bloc poussé à droite. Bloc colonne 3, ligne 2.');
});

test('au dispensaire, la vente et le rachat survivent à la reprise', async ({ page }, info) => {
    const s = step(newGame(data, 'commerce'), data, { type: 'move', to: 'village.clinic' }).state;
    await page.goto('/pilote.html');
    // Le déplacement direct du moteur saute le premier pas enregistré par l’interface.
    // Comme après une marche jusqu’au dispensaire, « Premiers pas » doit rester replié à chaque reprise.
    await emplacement(page, serialize({ ...s, tutorial: ['move'] }));
    await page.goto('/');
    await lancer(page, info, true);
    const ouvrir = async () => {
        await expect(page.locator('[data-tutoriel]:not([open]) summary')).toBeVisible();
        await activer(page, info, page.locator('[data-commerce]'));
    };
    await ouvrir();
    const achat = page.locator('[data-achat="healing_herb"]');
    const comptoir = page.locator('#fiche[data-ecran="inventaire"]');
    const stock = comptoir.locator('.comptoir strong').filter({ hasText: 'Herbe soignante' });
    await expect(stock).toHaveText('Herbe soignante × 3');
    await expect(comptoir).toContainText('Solde · 0 Cristaux de luciole');
    await expect(achat).toBeDisabled();
    await activer(page, info, page.locator('[data-vente="healing_herb"]'));
    await expect(stock).toHaveText('Herbe soignante × 2');
    await expect(page.locator('body')).toHaveAttribute('data-sauvegarde', 'ok');
    await page.reload();
    await lancer(page, info, true);
    await ouvrir();
    await expect(stock).toHaveText('Herbe soignante × 2');
    await expect(comptoir).toContainText('Solde · 15 Cristaux de luciole');
    await expect(achat).toBeEnabled();
    await activer(page, info, achat);
    await expect(stock).toHaveText('Herbe soignante × 3');
    await expect(comptoir).toContainText('Solde · 0 Cristaux de luciole');
    await expect(achat).toBeDisabled();
    await expect(page.locator('body')).toHaveAttribute('data-sauvegarde', 'ok');
    expect(deserialize((await emplacement(page))!)).toMatchObject({ gold: 0, inventory: { healing_herb: 3 } });
});

test('au camp, faire évoluer le Moussin de la réserve conserve son identité à la reprise', async ({ page }, info) => {
    let s = newGame(data, 'graine-1');
    for (const action of playSlice('graine-1').actions) {
        s = step(s, data, action).state;
        if (s.node === 'forest.camp' && !s.battle) break;
    }
    expect(s.node).toBe('forest.camp');
    const moussin = s.reserve.find(m => m.definitionId === 'mossling')!;
    const pret = { ...moussin, level: 13, xp: xpForLevel(13), affinity: 55 };
    await page.goto('/pilote.html');
    await emplacement(page, serialize({ ...s, reserve: [pret] }));
    await page.goto('/');
    await lancer(page, info, true);
    await ouvrirMenu(page, info, 'Camp');
    const reserve = page.locator('#fiche [data-reserve]');
    await expect(reserve).toContainText('Moussin');
    await activer(page, info, reserve.locator('[data-evolution="groveguard"]'));
    await expect(reserve).toContainText('Garde-bosquet');
    await expect(reserve.locator('[data-evolution="groveguard"]')).toHaveCount(0);
    await expect(page.locator('body')).toHaveAttribute('data-sauvegarde', 'ok');
    expect(deserialize((await emplacement(page))!, data).reserve).toMatchObject([{
        id: moussin.id, definitionId: 'groveguard', history: [{ from: 'mossling', to: 'groveguard', level: 13 }]
    }]);
    await page.reload();
    await lancer(page, info, true);
    await ouvrirMenu(page, info, 'Camp');
    await expect(reserve).toContainText('Garde-bosquet');
    await expect(reserve).not.toContainText('Moussin');
});
