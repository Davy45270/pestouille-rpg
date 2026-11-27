import { expect, test, type Page } from '@playwright/test';
import './ecrans-outils';

// [E348] Une partie lancée depuis l'éditeur (« Jouer » une carte éditée) ne touche jamais la sauvegarde de campagne.
// Le 25/11, la relecture adverse a montré deux chemins qui l'atteignaient : la première ouverture de « Carte »
// (geste du tutoriel, écrit dans l'entrée « auto ») et « Nouvelle partie » (qui l'effaçait).
const TEMOIN = '{"temoin":"campagne de David, à garder"}';

function campagne(page: Page, ecrire?: string): Promise<string | null> {
    return page.evaluate(valeur => new Promise<string | null>((resolve, reject) => {
        const r = indexedDB.open('pestouille-rpg', 1);
        r.onupgradeneeded = () => { r.result.createObjectStore('saves'); };
        r.onerror = () => { reject(r.error ?? new Error('IndexedDB')); };
        r.onsuccess = () => {
            const tx = r.result.transaction('saves', valeur === undefined ? 'readonly' : 'readwrite');
            const req = valeur === undefined ? tx.objectStore('saves').get('auto') : tx.objectStore('saves').put(valeur, 'auto');
            tx.oncomplete = () => { r.result.close(); resolve(valeur ?? (typeof req.result === 'string' ? req.result : null)); };
            tx.onerror = () => { reject(tx.error ?? new Error('transaction')); };
        };
    }), ecrire);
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
    await campagne(page, TEMOIN);
    await page.locator('#jouer-carte').click();
    await page.waitForURL(/[?&]carte=/u);
    await expect(page.locator('body')).toHaveAttribute('data-pret', 'oui');
    await expect.poll(() => page.evaluate(() => window.__PESTOUILLE_RPG_TEST__?.carte()?.pret ?? false), { timeout: 30_000 }).toBe(true);

    // Premier chemin : ouvrir « Carte » coche un geste du tutoriel, ce qui écrivait l'état d'essai dans « auto ».
    await ouvrirCarteEtAttendreSauvegarde(page);
    expect(await campagne(page), 'après « Carte »').toBe(TEMOIN);

    // Second chemin : « Nouvelle partie », confirmée, effaçait l'entrée « auto ».
    page.once('dialog', d => { void d.accept(); });
    await page.keyboard.press('Escape');
    await page.locator('#ouvrir-menus').click();
    await page.locator('#menus [data-cmd="reset"]').click();
    const introduction = page.locator('dialog[data-cinematique]');
    await expect(introduction).toBeVisible();
    await introduction.getByRole('button').click();
    await expect(introduction).toBeHidden();
    await expect(page.locator('#journal')).toContainText('Nouvelle partie.');
    await expect(page.locator('body')).not.toHaveAttribute('data-sauvegarde', 'ok');

    // Le nouveau geste « Carte » écrit après l’effacement dans la même file.
    await ouvrirCarteEtAttendreSauvegarde(page);
    expect(await campagne(page), 'après « Nouvelle partie »').toBe(TEMOIN);
});
