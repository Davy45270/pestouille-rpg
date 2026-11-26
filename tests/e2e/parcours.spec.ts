// Joue le journal du bot avec les commandes de l’interface et vérifie le retour au repos après une défaite.
import { readFileSync } from 'node:fs';
import { expect, test, type Page, type TestInfo } from '@playwright/test';
import type { ReplayLog } from '@pestouille/engine';
import { activer, capture, demarrer, jouerCommande, lancer, ouvrirMenu, pas } from './outils';

const { log } = JSON.parse(readFileSync('web/journal-slice.json', 'utf8')) as { log: ReplayLog };
const { checkpoints } = JSON.parse(readFileSync('content/world/world_graph.json', 'utf8')) as { checkpoints: string[] };

/**
 * Déplacement déterministe : attend la fin de toute marche en cours (body[data-marche]), donne l'ordre, attend la fin de
 * la marche qu'il déclenche, et le redonne s'il a été ignoré (au plus 3 fois). Un combat qui interrompt la marche arrête là.
 */
async function aller(page: Page, info: TestInfo, to: string): Promise<void> {
    const body = page.locator('body');
    const marche = page.locator('body[data-marche]');
    for (let essai = 0; essai < 3; essai++) {
        await expect(marche).toHaveCount(0, { timeout: 60_000 });
        if (await body.getAttribute('data-node') === to || await body.getAttribute('data-mode') === 'combat') return;
        await jouerCommande(page, info, { type: 'move', to });
        await expect(marche).toHaveCount(0, { timeout: 60_000 });
    }
}

// D1 (lot 1 de la v2) : au projet tactile, tout le parcours se joue au doigt sur le format du téléphone de David
// (412×488, Chrome ouvert) — touchers et glisser seulement, aucune touche du clavier.
test('[D1][E094][E871][E374][E010][E305][E311][E392][E524][E086][E525][E351][E527][E529][E873] de la place du village au Roncier, clavier et tactile avec reprise après défaite', async ({ page }, info) => {
    const tactile = Boolean(info.project.use.hasTouch);
    if (tactile) {
        await page.setViewportSize({ width: 412, height: 488 });
        await page.addInitScript(() => {
            // Compteur gardé à travers les rechargements du parcours.
            addEventListener('keydown', () => { sessionStorage.setItem('touches', String(Number(sessionStorage.getItem('touches') ?? 0) + 1)); }, { capture: true });
        });
    }
    await demarrer(page, info, '/?graine=slice');
    const body = page.locator('body');
    await expect(body).toHaveAttribute('data-x', '16');
    await pas(page, info, 'right');
    await expect(body).toHaveAttribute('data-x', '17');
    await pas(page, info, 'left');
    await expect(body).toHaveAttribute('data-x', '16');

    let defeats = 0;
    let repos = await body.getAttribute('data-node');
    for (const action of log.actions) {
        const depart = await body.getAttribute('data-node');
        if (action.type === 'move') await aller(page, info, action.to);
        else await jouerCommande(page, info, action);
        if (action.type === 'battle') {
            const arrivee = await body.getAttribute('data-node');
            if (arrivee !== depart) {
                defeats++;
                expect(arrivee).toBe(repos);
                await expect(page.locator('#journal')).toContainText('Le groupe est vaincu');
                await expect(body).toHaveAttribute('data-mode', 'exploration');
            }
        }
        if (action.type !== 'move') continue;
        await expect(body).toHaveAttribute('data-node', action.to);
        if (checkpoints.includes(action.to)) repos = action.to;
        if (action.to === 'forest.camp') {
            await expect(body).toHaveAttribute('data-sauvegarde', 'ok');
            await page.reload();
            await expect(body).toHaveAttribute('data-pret', 'oui');
            await lancer(page, info, true);
            await expect(body).toHaveAttribute('data-node', 'forest.camp');
            await expect(page.locator('#hud .membre')).toHaveCount(4);
        }
        if (action.to === 'temple.boss') {
            await info.attach('combat-roncier', { path: await capture(page, info.outputPath('combat-roncier.png')), contentType: 'image/png' });
        }
    }
    expect(defeats).toBeGreaterThan(0);
    await expect(body).toHaveAttribute('data-mode', 'fin');
    await expect(page.locator('#journal')).toContainText('Objet obtenu : Première flamme');
    await expect(page.locator('#hud [aria-label="première flamme"]')).toBeVisible();
    await info.attach('fin-premiere-flamme', { path: await capture(page, info.outputPath('fin-premiere-flamme.png')), contentType: 'image/png' });
    await activer(page, info, page.getByRole('button', { name: 'Fermer', exact: true }));
    for (const to of ['temple.antechamber', 'temple.key', 'temple.switches', 'temple.blocks', 'temple.hall',
        'temple.parvis', 'forest.temple_gate', 'forest.entry', 'village.forest_gate', 'village.place']) {
        await aller(page, info, to);
        await expect(body).toHaveAttribute('data-node', to);
    }
    await expect(body).toHaveAttribute('data-sauvegarde', 'ok');
    await page.reload();
    await lancer(page, info, true);
    await expect(body).toHaveAttribute('data-node', 'village.place');
    await expect(page.locator('#hud [aria-label="première flamme"]')).toBeVisible();
    if (tactile) expect(await page.evaluate(() => Number(sessionStorage.getItem('touches') ?? 0)), 'touches du clavier pendant le parcours au doigt').toBe(0);
});

test('les commandes de quête, de collecte et de métier sont jouables dans la campagne', async ({ page }, info) => {
    await demarrer(page, info);
    const body = page.locator('body');
    const press = (selector: string): Promise<void> => activer(page, info, page.locator(selector));
    const quests = (): Promise<void> => ouvrirMenu(page, info, 'Quêtes');
    const close = (): Promise<void> => activer(page, info, page.getByRole('button', { name: 'Fermer', exact: true }));

    await quests();
    await expect(page.locator('#fiche')).toContainText('La vigie des Lucioles · 1/2');
    await expect(page.locator('[data-claim="quest_vigie"]')).toHaveCount(0);
    await close();

    await press('#actions [data-interagir="parler"]');
    await press('[data-choix="doyen_choix_a"]');
    const dialogue = page.locator('#fiche[data-ecran="dialogue"]');
    // La branche écrite alterne Pestouille, Aubépin et Pestouille avant le choix de Mirabelle.
    for (const personnage of ['pestouille', 'aubépin', 'pestouille']) {
        await expect(dialogue).toHaveAttribute('data-interlocuteur', personnage);
        await press('[data-replique="suivante"]');
    }
    await expect(dialogue).toHaveAttribute('data-interlocuteur', 'mirabelle');
    await press('[data-choix="vigie_choix_a"]');
    await close();

    await quests();
    await press('[data-claim="quest_vigie"]');
    await expect(page.locator('#fiche')).toContainText('La vigie des Lucioles · Terminée');
    await close();

    await aller(page, info, 'village.clinic');
    await expect(body).toHaveAttribute('data-node', 'village.clinic');
    await press('[data-collect="healing_herb"]');
    await expect(page.locator('[data-collect="healing_herb"]')).toHaveCount(0);
    await quests();
    await press('[data-claim="quest_provisions"]');
    await expect(page.locator('#fiche')).toContainText('Le panier du dispensaire · Terminée');
    await close();

    await aller(page, info, 'village.place');
    await expect(body).toHaveAttribute('data-node', 'village.place');
    await aller(page, info, 'village.inn');
    await expect(body).toHaveAttribute('data-node', 'village.inn');
    await press('[data-starting-job="healer"]');
    await ouvrirMenu(page, info, 'Métiers');
    await expect(page.locator('#fiche')).toContainText('Lila — Guérisseur');
});

test('[E047] le butin de la forêt améliore l’équipement avant l’entrée au temple', async ({ page }, info) => {
    await demarrer(page, info, '/?graine=slice');
    let butinAnnonce = false;
    for (const action of log.actions) {
        if (action.type === 'move') {
            await aller(page, info, action.to);
            await expect(page.locator('body')).toHaveAttribute('data-node', action.to);
            if (action.to === 'forest.camp') break;
        } else {
            await jouerCommande(page, info, action);
            if (action.type === 'battle' && !butinAnnonce
                && await page.locator('body').getAttribute('data-node') === 'forest.entry'
                && await page.locator('body').getAttribute('data-mode') === 'exploration') {
                await expect(page.locator('#journal')).toContainText('Talisman d’écorce');
                butinAnnonce = true;
            }
        }
    }
    expect(butinAnnonce).toBe(true);
    await ouvrirMenu(page, info, 'Équipement');
    const fiche = page.locator('#fiche[data-ecran="equipement"]');
    const premier = fiche.locator('fieldset').first();
    const avant = await premier.locator('p').innerText();
    const defense = Number(/Défense (\d+)/.exec(avant)?.[1]);
    expect(defense).toBeGreaterThan(0);
    await activer(page, info, premier.locator('[data-equiper="bark_charm"]'));
    await expect(premier.locator('p')).toContainText(`Défense ${defense + 3} ·`);
    await activer(page, info, fiche.getByRole('button', { name: 'Fermer' }));
    await aller(page, info, 'forest.temple_gate');
    await aller(page, info, 'temple.parvis');      // la façade, écran d'entrée (décision David 26/11, bouton)
    await aller(page, info, 'temple.hall');
    await expect(page.locator('body')).toHaveAttribute('data-node', 'temple.hall');
});
