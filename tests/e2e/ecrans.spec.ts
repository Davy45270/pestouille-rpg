// Chaque écran de contrôle est atteint par `?rejeu=<étape>`, avec l'attente du manifeste de contrôle, et le rejeu
// ne touche pas à la sauvegarde du joueur.
//
// CONTRAT DOM EXIGÉ (voir aussi ecrans-outils.ts)
// - `/` : bouton `#jouer` visible.
// - `/?rejeu=village|foret|temple` : conteneur `[data-lieu="<étape>"]` visible.
// - `/?rejeu=combat|boss` : `[data-ecran="combat"]` visible.
// - `/?rejeu=recrutement|dialogue|inventaire|carte|victoire` : `[data-ecran="<étape>"]` visible.
// - Aucune exception de page pendant le rejeu.
// - `?rejeu=` n'écrit rien dans IndexedDB ni dans localStorage ; `#jouer` lance une partie dont la première sortie
//   `#actions [data-go]` est sauvegardée (`body[data-sauvegarde="ok"]`, comme aujourd'hui).
import { expect, test, type Page } from '@playwright/test';
import { DELAI_REJEU, ECRANS, ecran, ouvrir } from './ecrans-outils';

for (const e of ECRANS) {
    test(`écran ${e.id} atteint par ${e.chemin}`, async ({ page }) => {
        await ouvrir(page, e);
    });
}

/** Contenu complet des bases IndexedDB et de localStorage de l'origine, sérialisé. */
async function stockage(page: Page): Promise<string> {
    return page.evaluate(async () => {
        const lire = (db: IDBDatabase, nom: string): Promise<unknown[]> => new Promise((ok, ko) => {
            const r = db.transaction(nom, 'readonly').objectStore(nom).getAll();
            r.onsuccess = () => { ok(r.result as unknown[]); };
            r.onerror = () => { ko(new Error(String(r.error))); };
        });
        const bases: Record<string, Record<string, unknown[]>> = {};
        for (const info of await indexedDB.databases()) {
            if (!info.name) continue;
            const db = await new Promise<IDBDatabase>((ok, ko) => {
                const r = indexedDB.open(info.name as string);
                r.onsuccess = () => { ok(r.result); };
                r.onerror = () => { ko(new Error(String(r.error))); };
            });
            const tables: Record<string, unknown[]> = {};
            for (const nom of Array.from(db.objectStoreNames)) tables[nom] = await lire(db, nom);
            db.close();
            bases[info.name] = tables;
        }
        const local: Record<string, string | null> = {};
        for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i) ?? ''; local[k] = localStorage.getItem(k); }
        return JSON.stringify({ bases, local });
    });
}

test('le rejeu ne modifie pas la sauvegarde du joueur', async ({ page }) => {
    // Une vraie partie d'abord, pour qu'une sauvegarde existe et qu'on voie aussi un écrasement.
    await ouvrir(page, ecran('titre'));
    await page.locator('#jouer').click();
    await page.locator('[data-cinematique] button').click();
    await page.locator('#actions [data-go]').first().click();
    await expect(page.locator('body')).toHaveAttribute('data-sauvegarde', 'ok');
    const avant = await stockage(page);
    expect(avant, 'une sauvegarde existe').not.toBe(JSON.stringify({ bases: {}, local: {} }));
    for (const id of ['foret', 'boss', 'victoire']) {
        await ouvrir(page, ecran(id));
        await page.waitForTimeout(500);
    }
    await page.goto('/');
    await expect(page.locator('#jouer')).toBeVisible({ timeout: DELAI_REJEU });
    expect(await stockage(page), 'IndexedDB et localStorage inchangés par ?rejeu=').toBe(avant);
});

for (const [width, height] of [[390, 844], [360, 740]] as const) {
    test(`scène et commandes dans le viewport de ${width} × ${height}`, async ({ page }, info) => {
        test.skip(info.project.name !== 'tactile');
        await page.setViewportSize({ width, height });
        for (const id of ['village', 'foret', 'temple', 'combat', 'boss']) {
            await ouvrir(page, ecran(id));
            const mesures = await page.evaluate(() => {
                const scene = document.querySelector('#scene')!.getBoundingClientRect();
                const canvas = document.querySelector('#scene canvas')!.getBoundingClientRect();
                const actions = document.querySelector('#actions')!.getBoundingClientRect();
                return { hauteur: scene.height, canevas: canvas.height, bas: actions.bottom,
                    page: document.documentElement.scrollHeight, viewport: innerHeight,
                    commandes: actions.height, contenu: document.querySelector('#actions')!.scrollHeight };
            });
            expect(mesures.hauteur, id).toBeGreaterThanOrEqual(height * .55);
            expect(mesures.canevas, id).toBeGreaterThanOrEqual(mesures.hauteur - 1);
            expect(mesures.bas, id).toBeLessThanOrEqual(mesures.viewport);
            expect(mesures.page, id).toBeLessThanOrEqual(mesures.viewport);
            expect(mesures.contenu, id).toBeLessThanOrEqual(Math.ceil(mesures.commandes));
        }
    });
}
