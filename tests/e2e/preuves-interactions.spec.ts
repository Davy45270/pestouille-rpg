// Chaque interaction que l'interface propose, exercée au clavier (projet clavier) et au doigt (projet tactile), avec
// l'effet attendu dans le jeu. Le catalogue des interactions est vérifié par tests/unit/preuves-outillage.test.ts.
import { readFileSync } from 'node:fs';
import { expect, test, type Locator, type Page, type TestInfo } from '@playwright/test';
import type { GameAction, ReplayLog } from '@pestouille/engine';
import { DELAI_REJEU } from './ecrans-outils';
import { activer, allerA, demarrer, jouerCommande, ouvrirMenu } from './outils';

const { log } = JSON.parse(readFileSync('web/journal-slice.json', 'utf8')) as { log: ReplayLog };

async function ouvrirRejeu(page: Page, etape: string, attendre: string): Promise<void> {
    await page.goto(`/?rejeu=${etape}`);
    await expect(page.locator(attendre).first()).toBeVisible({ timeout: DELAI_REJEU });
}
const bouton = (page: Page, selecteur: string): Locator => page.locator(`#actions ${selecteur}`);
const appuyer = (page: Page, info: TestInfo, selecteur: string): Promise<void> => activer(page, info, bouton(page, selecteur));
const heros = (page: Page): Locator => page.locator('#actions [data-hero]');
const menu = (page: Page, info: TestInfo, nom: string): Promise<void> => activer(page, info, page.getByRole('button', { name: nom, exact: true }));

test('[E038] combat : compétence puis retour, attaque, objet, défense et choix des cibles', async ({ page }, info) => {
    await ouvrirRejeu(page, 'combat', '[data-ecran="combat"]');
    await expect(heros(page)).toHaveAttribute('data-hero', 'pestouille');
    await appuyer(page, info, '[data-cmd="skills"]');
    await appuyer(page, info, '[data-skill="fire_breath"]');
    await expect(bouton(page, '[data-target="flameling-2"]')).toBeVisible();
    await appuyer(page, info, '[data-cmd="back"]');
    await expect(bouton(page, '[data-cmd="attack"]')).toBeVisible();
    await expect(heros(page)).toHaveAttribute('data-hero', 'pestouille');
    await appuyer(page, info, '[data-cmd="attack"]');
    await appuyer(page, info, '[data-target="flameling-2"]');
    await expect(heros(page)).toHaveAttribute('data-hero', 'lila');
    await expect(bouton(page, '[data-cmd="items"]')).toContainText('(3)');
    await appuyer(page, info, '[data-cmd="items"]');
    await appuyer(page, info, '[data-item="healing_herb"]');
    await appuyer(page, info, '[data-target="lila"]');
    await expect(heros(page)).toHaveAttribute('data-hero', 'borin');
    await appuyer(page, info, '[data-cmd="defend"]');
    await expect(heros(page)).toHaveAttribute('data-hero', 'nox');
    await appuyer(page, info, '[data-cmd="attack"]');
    await appuyer(page, info, '[data-target="flameling-2"]');
    // Le tour est résolu par le moteur : des coups sont portés et l'herbe est consommée.
    await expect(page.locator('#journal')).toContainText('inflige');
    await expect(bouton(page, '[data-cmd="items"]')).toContainText('(2)');
});

test('[E038] combat : apaiser puis renoncer, apaiser et accepter, et tenter la fuite', async ({ page }, info) => {
    await ouvrirRejeu(page, 'combat', '[data-ecran="combat"]');
    await appuyer(page, info, '[data-cmd="soothe"]');
    await appuyer(page, info, '[data-target="mossling-1"]');
    await expect(page.locator('#fiche[data-ecran="recrutement"]')).toBeVisible();
    await activer(page, info, page.locator('[data-recruter="non"]'));
    await expect(page.locator('#fiche')).toBeHidden();
    await expect(heros(page)).toHaveAttribute('data-hero', 'pestouille');
    await expect(page.locator('#hud .bourse')).not.toContainText('Moussin');
    await appuyer(page, info, '[data-cmd="back"]');
    await expect(bouton(page, '[data-cmd="flee"]')).toBeVisible();
    // Cette fois, Pestouille apaise : « Oui » enregistre la commande et passe la main au héros suivant.
    await appuyer(page, info, '[data-cmd="soothe"]');
    await appuyer(page, info, '[data-target="mossling-1"]');
    await activer(page, info, page.locator('[data-recruter="oui"]'));
    await expect(page.locator('#fiche')).toBeHidden();
    for (const id of ['lila', 'borin', 'nox']) {
        await expect(heros(page)).toHaveAttribute('data-hero', id);
        await appuyer(page, info, '[data-cmd="flee"]');
    }
    // La fuite est tirée par le moteur : soit le groupe quitte le combat, soit le journal dit qu'elle échoue.
    await expect.poll(async () => await page.locator('body').getAttribute('data-mode') !== 'combat'
        || (await page.locator('#journal').innerText()).includes('La fuite échoue')).toBe(true);
});

test('[E038] énigmes : un mauvais pas, recommencer, puis la solution ; lanternes allumées puis remises', async ({ page }, info) => {
    await ouvrirRejeu(page, 'temple', '[data-lieu="temple"]');
    const body = page.locator('body');
    await allerA(page, info, 'temple.blocks');
    await expect(body).toHaveAttribute('data-mode', 'enigme');
    await jouerCommande(page, info, { type: 'push', dir: 'right' });
    await appuyer(page, info, '[data-cmd="reset_puzzle"]');
    // Sans « Recommencer », la solution jouée depuis la case d'après ne résout pas l'énigme.
    const debut = log.actions.findIndex(a => a.type === 'move' && a.to === 'temple.blocks');
    const fin = log.actions.findIndex(a => a.type === 'move' && a.to === 'temple.switches');
    for (const action of log.actions.slice(debut + 1, fin)) await jouerCommande(page, info, action);
    await expect(page.locator('#journal')).toContainText('Énigme résolue');
    await allerA(page, info, 'temple.switches');
    await expect(body).toHaveAttribute('data-node', 'temple.switches');
    await appuyer(page, info, '[data-lanterne="0"]');
    await expect(bouton(page, '[data-lanterne="0"]')).toContainText('allumée');
    await appuyer(page, info, '[data-cmd="reset_puzzle"]');
    await expect(bouton(page, '[data-lanterne]').filter({ hasText: 'allumée' })).toHaveCount(0);
    const presses = log.actions.slice(fin + 1).filter((a): a is Extract<GameAction, { type: 'press' }> => a.type === 'press');
    for (const action of presses) await appuyer(page, info, `[data-lanterne="${action.index}"]`);
    // La porte de la clé s'ouvre : le temple y donne désormais un trajet.
    await expect.poll(() => page.evaluate(() => window.__PESTOUILLE_RPG_TEST__?.trajet('temple.key') ?? null)).not.toBeNull();
});

test('[E038] menus : objets, compétences, carte, dialogue, fermeture par Échap et par « Fermer »', async ({ page }, info) => {
    await ouvrirRejeu(page, 'village', '[data-lieu="village"]');
    const fiche = page.locator('#fiche');
    await ouvrirMenu(page, info, 'Objets');
    await expect(page.locator('#fiche[data-ecran="inventaire"]')).toContainText('× 3');
    await page.keyboard.press('Escape');
    await expect(fiche).toBeHidden();
    await ouvrirMenu(page, info, 'Compétences');
    await expect(page.locator('#fiche[data-ecran="competences"] p')).not.toHaveCount(0);
    await expect(page.locator('#fiche[data-ecran="competences"]')).toContainText('PM');
    await menu(page, info, 'Fermer');
    await expect(fiche).toBeHidden();
    await ouvrirMenu(page, info, 'Carte');
    await expect(page.locator('#fiche[data-ecran="carte"]')).toContainText('Lieu actuel : Place du village');
    await menu(page, info, 'Fermer');
    await menu(page, info, 'Parler');
    const dialogue = page.locator('#fiche[data-ecran="dialogue"]');
    await expect(dialogue).toHaveAttribute('data-interlocuteur', 'aubépin');
    await expect(dialogue.locator('[data-sprite="aubepin-portrait"]')).toBeVisible();
    await expect(dialogue.locator('.nom-interlocuteur')).toContainText('Aubépin');
    await page.keyboard.press('Escape');
    await expect(fiche).toBeHidden();
});

test('[E038] sortie de carte : « Passer vers » mène du village à la forêt', async ({ page }, info) => {
    await ouvrirRejeu(page, 'village', '[data-lieu="village"]');
    const body = page.locator('body');
    await allerA(page, info, 'village.forest_gate');
    await expect(body).toHaveAttribute('data-node', 'village.forest_gate');
    await expect(bouton(page, '[data-exit]')).toBeEnabled();
    await appuyer(page, info, '[data-exit]');
    await expect(body).toHaveAttribute('data-node', 'forest.entry');
});

test('[E038] « Nouvelle partie » demande confirmation puis repart du début', async ({ page }, info) => {
    await ouvrirRejeu(page, 'village', '[data-lieu="village"]');
    await expect(page.locator('#hud .membre')).toHaveCount(4);
    page.once('dialog', dialogue => { void dialogue.accept(); });
    // « Nouvelle partie » est rangée dans le menu (elle n'encombre plus les actions de l'exploration).
    await ouvrirMenu(page, info, 'Nouvelle partie');
    await expect(page.locator('#journal')).toContainText('Nouvelle partie.');
    await expect(page.locator('#hud .membre')).toHaveCount(1);
});

test('[E038] options : taille du texte, animations, contraste, vitesse des messages et touches remappées', async ({ page }, info) => {
    await demarrer(page, info);
    const racine = page.locator('html');
    await ouvrirMenu(page, info, 'Options');
    await page.locator('#taille-texte').selectOption('22');
    await expect.poll(() => page.evaluate(() => document.documentElement.style.getPropertyValue('--taille-texte'))).toBe('22px');
    await page.getByLabel('Réduire les animations').check();
    await expect(racine).toHaveAttribute('data-mouvement-reduit', 'true');
    await page.getByLabel('Contraste renforcé').check();
    await expect(racine).toHaveAttribute('data-contraste', 'true');
    await page.locator('#vitesse-messages').selectOption('750');
    await expect.poll(() => page.evaluate(() => JSON.parse(localStorage.getItem('pestouille-options') ?? '{}') as { messages?: number }))
        .toMatchObject({ messages: 750, taille: 22, contraste: true, mouvementReduit: true });
    const haut = page.locator('#fiche fieldset input').first();
    await expect(page.locator('#fiche fieldset legend')).toHaveText('Touches de déplacement');
    await haut.focus();
    await page.keyboard.press('z');
    await expect(haut).toHaveValue('z');
    await menu(page, info, 'Fermer');
    const body = page.locator('body');
    const y = Number(await body.getAttribute('data-y'));
    await page.keyboard.press('z');
    await expect(body).toHaveAttribute('data-y', String(y - 1));
});
