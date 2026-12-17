// Manette : la spec d'accessibilité demande « Clavier, manette, tactile ». Une manette au mappage standard
// (Gamepad API) est simulée par `page.addInitScript` ; on navigue et on valide avec elle seule.
//
// CONTRAT EXIGÉ
// - Le jeu lit `navigator.getGamepads()` (mappage « standard ») à chaque image ou à l'événement
//   `gamepadconnected`, et détecte les fronts d'appui (un appui = une action).
// - Croix directionnelle (boutons 12 haut, 13 bas, 14 gauche, 15 droite) : déplace le focus entre les commandes
//   HTML visibles ; le premier appui, sans focus, le pose sur une commande.
// - Bouton A (0) : active la commande focalisée, comme Entrée.
// - Sur `/` : A sur `#jouer` lance la partie (`#jouer` disparaît, un lieu `[data-lieu]` s'affiche).
// - Sur `/?rejeu=village` : le stick gauche (axes 0 et 1) fait un pas dans sa direction (il n'y a plus de liste de lieux
//   à parcourir à la croix depuis le lot 1 de la v2).
import { expect, test, type Page } from '@playwright/test';
import { deserialize } from '@pestouille/engine';
import { emplacement } from './outils';
import { DELAI_REJEU, ecran, ouvrir } from './ecrans-outils';

declare global { interface Window { __manette?: { appuyer(i: number, bas: boolean): void; incliner(x: number, y: number): void; brancher(): void } } }

const HAUT = 12, BAS = 13, DROITE = 15, A = 0;

async function brancherManette(page: Page): Promise<void> {
    await page.addInitScript(() => {
        const boutons = Array.from({ length: 17 }, () => ({ pressed: false, touched: false, value: 0 }));
        const manette = { id: 'Manette simulée (STANDARD GAMEPAD)', index: 0, connected: true, mapping: 'standard', axes: [0, 0, 0, 0],
            buttons: boutons, timestamp: 0, vibrationActuator: null, hapticActuators: [] };
        Object.defineProperty(Navigator.prototype, 'getGamepads', { configurable: true,
            value(): unknown[] { manette.timestamp = performance.now(); return [manette, null, null, null]; } });
        window.__manette = {
            appuyer(i: number, bas: boolean): void { boutons[i] = { pressed: bas, touched: bas, value: bas ? 1 : 0 }; },
            incliner(x: number, y: number): void { manette.axes[0] = x; manette.axes[1] = y; },
            brancher(): void {
                const ev = new Event('gamepadconnected');
                Object.defineProperty(ev, 'gamepad', { value: manette });
                window.dispatchEvent(ev);
            }
        };
    });
}

async function appui(page: Page, bouton: number): Promise<void> {
    await page.evaluate(b => { window.__manette?.appuyer(b, true); }, bouton);
    await page.waitForTimeout(150);
    await page.evaluate(b => { window.__manette?.appuyer(b, false); }, bouton);
    await page.waitForTimeout(150);
}

const focalise = (page: Page): Promise<{ id: string; go: string | null; bouton: boolean }> => page.evaluate(() => {
    const a = document.activeElement as HTMLElement | null;
    return { id: a?.id ?? '', go: a?.getAttribute('data-go') ?? null, bouton: !!a && a !== document.body && a.matches('button, [role="button"], a[href]') };
});

/** Appuie sur la croix jusqu'à ce que `ok` soit vrai pour l'élément focalisé ; rend vrai si atteint. */
async function naviguerJusqua(page: Page, ok: (f: { id: string; go: string | null; bouton: boolean }) => boolean, max = 30): Promise<boolean> {
    for (let k = 0; k < max; k++) {
        if (ok(await focalise(page))) return true;
        await appui(page, k < max / 2 ? BAS : DROITE);
    }
    for (let k = 0; k < max; k++) {
        if (ok(await focalise(page))) return true;
        await appui(page, HAUT);
    }
    return ok(await focalise(page));
}

test('[E528][E086][E525][E230] manette : la croix déplace le focus et A lance la partie puis passe l’introduction', async ({ page }) => {
    await brancherManette(page);
    await ouvrir(page, ecran('titre'));
    await page.evaluate(() => { (document.activeElement as HTMLElement | null)?.blur(); window.__manette?.brancher(); });
    await appui(page, BAS);
    expect((await focalise(page)).bouton, 'un appui sur la croix pose le focus sur une commande').toBe(true);
    expect(await naviguerJusqua(page, f => f.id === 'jouer'), 'la croix atteint « Jouer »').toBe(true);
    await appui(page, A);
    await expect(page.locator('#jouer')).toBeHidden({ timeout: DELAI_REJEU });
    const passer = page.locator('[data-cinematique]').getByRole('button', { name: 'Passer' });
    await expect(passer).toBeFocused();
    await appui(page, HAUT);
    const choix = page.locator('select[name="difficulte"]');
    await expect(choix).toBeFocused();
    await appui(page, A);
    await expect(choix).toHaveValue('tactical');
    await appui(page, BAS);
    await expect(passer).toBeFocused();
    await appui(page, A);
    await expect(passer).toBeHidden();
    await expect(page.locator('body')).toHaveAttribute('data-sauvegarde', 'ok');
    expect(deserialize((await emplacement(page))!).difficulty).toBe('tactical');
    await expect(page.locator('[data-lieu]').first()).toBeVisible({ timeout: DELAI_REJEU });
});

test('[E528][E086][E525] manette : dans un lieu, le stick fait marcher le groupe', async ({ page }) => {
    await brancherManette(page);
    await ouvrir(page, ecran('village'));
    const body = page.locator('body');
    const x = Number(await body.getAttribute('data-x'));
    await page.evaluate(() => { (document.activeElement as HTMLElement | null)?.blur(); window.__manette?.brancher(); });
    await page.evaluate(() => { window.__manette?.incliner(1, 0); });
    await page.waitForTimeout(200);
    await page.evaluate(() => { window.__manette?.incliner(0, 0); });
    await expect(body).toHaveAttribute('data-x', String(x + 1));
});
