import { expect, test, type Page } from '@playwright/test';
import { deserialize, newGame, serialize } from '@pestouille/engine';
import { data } from '../unit/slice-bot';
import { activer, demarrer, lancer } from './outils';

const sauvegardeVillage = (x: number, y: number): string => serialize({
    ...newGame(data, 'village'), grid: { mapId: 'village_lucioles_overworld', at: { x, y } }
});

// [E348] Une partie lancée depuis l'éditeur (« Jouer » une carte éditée) ne touche jamais la sauvegarde de campagne.
// Le 25/11, la relecture adverse a montré deux chemins qui l'atteignaient : la première ouverture de « Carte »
// (geste du tutoriel, écrit dans l'entrée « auto ») et « Nouvelle partie » (qui l'effaçait).
const TEMOIN = '{"temoin":"campagne de David, à garder"}';

function emplacement(page: Page, ecrire?: string | null, cle = 'auto'): Promise<string | null> {
    return page.evaluate(({ valeur, cle }) => new Promise<string | null>((resolve, reject) => {
        const r = indexedDB.open('pestouille-rpg', 1);
        r.onupgradeneeded = () => { r.result.createObjectStore('saves'); };
        r.onerror = () => { reject(r.error ?? new Error('IndexedDB')); };
        r.onsuccess = () => {
            const tx = r.result.transaction('saves', valeur === undefined ? 'readonly' : 'readwrite');
            const sauvegardes = tx.objectStore('saves');
            const req = valeur === undefined ? sauvegardes.get(cle)
                : valeur === null ? sauvegardes.delete(cle) : sauvegardes.put(valeur, cle);
            tx.oncomplete = () => { r.result.close(); resolve(valeur ?? (typeof req.result === 'string' ? req.result : null)); };
            tx.onerror = () => { reject(tx.error ?? new Error('transaction')); };
        };
    }), { valeur: ecrire, cle });
}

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
