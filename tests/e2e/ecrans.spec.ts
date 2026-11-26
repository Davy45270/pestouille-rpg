// Chaque écran de contrôle est atteint par `?rejeu=<étape>`, avec l'attente du manifeste de contrôle, et le rejeu
// ne touche pas à la sauvegarde du joueur.
//
// CONTRAT DOM EXIGÉ (voir aussi ecrans-outils.ts)
// - `/` : bouton `#jouer` visible.
// - `/?rejeu=village|foret|temple` : conteneur `[data-lieu="<étape>"]` visible.
// - `/?rejeu=combat|boss` : `[data-ecran="combat"]` visible.
// - `/?rejeu=recrutement|dialogue|inventaire|carte|victoire` : `[data-ecran="<étape>"]` visible.
// - Aucune exception de page pendant le rejeu.
// - `?rejeu=` n'écrit rien dans IndexedDB ni dans localStorage ; `#jouer` lance une partie dont le premier lieu
//   atteint (l'auberge) est sauvegardé (`body[data-sauvegarde="ok"]`, comme aujourd'hui).
import { expect, test, type Page } from '@playwright/test';
import { DELAI_REJEU, ECRANS, ecran, ouvrir } from './ecrans-outils';
import { allerA } from './outils';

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

test('le rejeu ne modifie pas la sauvegarde du joueur', async ({ page }, info) => {
    // Une vraie partie d'abord, pour qu'une sauvegarde existe et qu'on voie aussi un écrasement.
    await ouvrir(page, ecran('titre'));
    await page.locator('#jouer').click();
    await page.locator('[data-cinematique] button').click();
    await allerA(page, info, 'village.inn');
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
            // Lot 1 de la v2 : la scène remplit l'écran, les commandes et le groupe sont posés dessus.
            const mesures = await page.evaluate(() => {
                const scene = document.querySelector('#scene')!.getBoundingClientRect();
                const canvas = document.querySelector('#scene canvas')!.getBoundingClientRect();
                const actions = document.querySelector('#actions')!.getBoundingClientRect();
                const hud = document.querySelector('#hud')!.getBoundingClientRect();
                return { hauteur: scene.height, largeur: scene.width, canevas: canvas.height, bas: actions.bottom,
                    page: document.documentElement.scrollHeight, viewport: innerHeight,
                    hudDansScene: hud.top >= scene.top - 1 && hud.bottom <= scene.bottom + 1,
                    commandes: actions.height, contenu: document.querySelector('#actions')!.scrollHeight };
            });
            expect(mesures.hauteur, id).toBeGreaterThanOrEqual(height * .98);
            expect(mesures.largeur, id).toBeGreaterThanOrEqual(width * .98);
            expect(mesures.canevas, id).toBeGreaterThanOrEqual(mesures.hauteur - 1);
            expect(mesures.bas, id).toBeLessThanOrEqual(mesures.viewport);
            expect(mesures.hudDansScene, id).toBe(true);
            expect(mesures.page, id).toBeLessThanOrEqual(mesures.viewport);
            expect(mesures.contenu, id).toBeLessThanOrEqual(Math.ceil(mesures.commandes));
        }
    });
}

for (const [width, height] of [[390, 844], [360, 740], [1280, 800]] as const) {
    test(`placement du dialogue et des modales à ${width} × ${height}`, async ({ page }) => {
        await page.setViewportSize({ width, height });
        await ouvrir(page, ecran('dialogue'));
        const portrait = await page.locator('.dialogue [data-sprite="eglantine-portrait"]').boundingBox();
        const parchemin = await page.locator('.dialogue .paroles').boundingBox();
        const scene = await page.locator('#scene').boundingBox();
        const dialogue = await page.locator('#fiche').boundingBox();
        expect(portrait!.x + portrait!.width).toBeLessThan(parchemin!.x);
        expect(Math.abs(dialogue!.y + dialogue!.height - scene!.y - scene!.height)).toBeLessThanOrEqual(8);
        await expect(page.locator('.nom-interlocuteur')).toContainText('Églantine');
        for (const id of ['inventaire', 'recrutement', 'victoire']) {
            await ouvrir(page, ecran(id));
            const modale = await page.getByRole('dialog').boundingBox();
            expect(modale!.width, id).toBeGreaterThanOrEqual(width * (width < 800 ? .70 : .50));
            expect(Math.abs(modale!.x + modale!.width / 2 - width / 2), id).toBeLessThan(1);
            expect(Math.abs(modale!.y + modale!.height / 2 - height / 2), id).toBeLessThan(1);
            const cadre = page.getByRole('dialog').and(page.locator('.panneau-bois'));
            await expect(cadre).toBeVisible();
            // Le recrutement (Elements 04) et l'inventaire (Elements 03) suivent la planche (25/11) : panneau bleu nuit, bordé
            // d'or pour l'un, d'argent pour l'autre ; les autres, bois.
            const bordure = { recrutement: '3px solid rgb(235, 168, 76)', inventaire: '3px solid rgb(139, 152, 173)' } as Partial<Record<string, string>>;
            // Sur grand écran, l'interface est agrandie par un zoom CSS (1,5) : le navigateur aligne la bordure sur le pixel
            // de l'écran (3 px × 1,5 → 4 px affichés) et la rend à l'échelle du zoom. On compare la bordure AFFICHÉE.
            const [largeur, style] = (bordure[id] ?? '4px solid rgb(154, 89, 37)').split(/ (.*)/u) as [string, string];
            const mesure = await cadre.evaluate(el => {
                const s = getComputedStyle(el);
                return { zoom: (el as HTMLElement).currentCSSZoom, largeur: parseFloat(s.borderTopWidth), style: `${s.borderTopStyle} ${s.borderTopColor}` };
            });
            expect(mesure.style, id).toBe(style);
            expect(Math.abs(mesure.largeur * mesure.zoom - parseFloat(largeur) * mesure.zoom), id).toBeLessThanOrEqual(1);
        }
    });
}
