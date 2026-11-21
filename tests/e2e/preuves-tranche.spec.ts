// Preuves des étapes de la tranche verticale, jouées une fois par projet (clavier, tactile) avec les commandes de
// l'interface, comme un joueur : le journal du bot est rejoué bouton par bouton, et chaque étape est relevée
// (lieu, mode, lignes du journal à l'écran, groupe, sorties proposées). Les tests lisent ces relevés.
import { readFileSync } from 'node:fs';
import { expect, test, type Page } from '@playwright/test';
import type { GameAction, ReplayLog } from '@pestouille/engine';
import { activer, demarrer, jouerCommande, ouvrirMenu } from './outils';

const { log } = JSON.parse(readFileSync('web/journal-slice.json', 'utf8')) as { log: ReplayLog };

interface Releve {
    index: number; action: GameAction; node: string; mode: string; lignes: string[];
    membres: number; bourse: string; sorties: string[]; quete?: string;
}
const releves: Releve[] = [];
let page: Page;

test.describe.configure({ mode: 'serial' });

test.beforeAll(async ({ browser }, info) => {
    test.setTimeout(420_000);
    const use = info.project.use;
    const context = await browser.newContext({
        viewport: use.viewport ?? null, hasTouch: use.hasTouch ?? false, isMobile: use.isMobile ?? false,
        locale: use.locale ?? 'fr-FR', baseURL: use.baseURL ?? 'http://127.0.0.1:4173', bypassCSP: false
    });
    page = await context.newPage();
    await demarrer(page, info, '/?graine=slice');
    // Chaque ligne ajoutée au journal à l'écran est gardée : le journal n'en affiche que les 40 dernières.
    await page.evaluate(() => {
        const w = window as unknown as { __lignesE2e: string[] };
        w.__lignesE2e = [];
        // Observé depuis le body : le journal peut être reconstruit d'un écran à l'autre.
        new MutationObserver(mutations => {
            for (const m of mutations) for (const n of m.addedNodes) {
                if (n instanceof HTMLParagraphElement && (m.target as Element).id === 'journal') w.__lignesE2e.push(n.textContent);
            }
        }).observe(document.body, { childList: true, subtree: true });
    });
    const body = page.locator('body');
    const vus = new Set<string>();
    for (const [index, action] of log.actions.entries()) {
        await jouerCommande(page, info, action);
        if (action.type === 'move') {
            // Le groupe marche case par case, et un ordre donné pendant une marche est ignoré : tant que le groupe
            // n'est pas arrivé, l'ordre est redonné dès qu'il est immobile.
            let precedente = '';
            await expect.poll(async () => {
                if (await body.getAttribute('data-node') === action.to) return true;
                const ici = `${await body.getAttribute('data-x')},${await body.getAttribute('data-y')}`;
                if (ici === precedente && await body.getAttribute('data-mode') === 'exploration') {
                    // Relance : Entrée envoyé au bouton lui-même (le panneau d'actions peut être reconstruit entre le
                    // focus et la touche, et le focus retombe alors sur « Haut »).
                    const sortie = page.locator(`#actions [data-go="${action.to}"]`);
                    if (info.project.use.hasTouch) await sortie.tap(); else await sortie.press('Enter');
                }
                precedente = ici;
                return false;
            }, { timeout: 30_000, intervals: [1_000] }).toBe(true);
        } else if (action.type === 'battle') {
            await expect.poll(async () => await body.getAttribute('data-mode') !== 'combat'
                || await page.locator('#actions [data-hero]').count() > 0, { timeout: 15_000 }).toBe(true);
        }
        // Le journal est stable : plus aucune ligne n'arrive pendant 300 ms.
        let compte = -1;
        await expect.poll(async () => {
            const n = await page.evaluate(() => (window as unknown as { __lignesE2e: string[] }).__lignesE2e.length);
            const stable = n === compte; compte = n; return stable;
        }, { timeout: 10_000, intervals: [300] }).toBe(true);
        const victoire = page.locator('#fiche[data-ecran="victoire"]');
        if (await victoire.isVisible()) {
            await activer(page, info, victoire.getByRole('button', { name: 'Fermer' }));
            await expect(victoire).toBeHidden();
        }
        const node = await body.getAttribute('data-node') ?? '';
        const releve: Releve = {
            index, action, node, mode: await body.getAttribute('data-mode') ?? '',
            lignes: await page.evaluate(() => (window as unknown as { __lignesE2e: string[] }).__lignesE2e.splice(0)),
            membres: await page.locator('#hud .membre').count(),
            bourse: await page.locator('#hud .bourse').innerText(),
            sorties: await page.locator('#actions [data-go]').evaluateAll(els => els.map(e => (e as HTMLElement).dataset.go ?? ''))
        };
        // Après chaque compagnon rencontré, la quête principale est lue dans la fiche « Quêtes » du jeu.
        if (action.type === 'move' && ['village.inn', 'village.forge', 'village.home'].includes(node) && !vus.has(node)) {
            vus.add(node);
            await ouvrirMenu(page, info, 'Quêtes');
            await expect(page.locator('#fiche[data-ecran="quetes"]')).toBeVisible();
            releve.quete = await page.locator('#fiche p').first().innerText();
            await page.keyboard.press('Escape');
            await expect(page.locator('#fiche')).toBeHidden();
        }
        releves.push(releve);
    }
});

test.afterAll(async () => { await page.context().close(); });

const apres = (predicat: (r: Releve) => boolean): Releve[] => releves.filter(predicat);
const lignes = (rs: readonly Releve[]): string => rs.flatMap(r => r.lignes).join('\n');
const premier = (node: string): Releve => {
    const r = releves.find(x => x.action.type === 'move' && x.node === node);
    if (!r) throw new Error(`lieu jamais atteint : ${node}`);
    return r;
};

test('[E307] Lila, Borin et Nox rejoignent le groupe par leur dialogue et l’étape de quête de chacun', () => {
    const lila = premier('village.inn'), borin = premier('village.forge'), nox = premier('village.home');
    expect(lila.lignes).toContain("Lila : Ce sort-là m'obéit. Je regarde la main qui a mal, je respire une fois et j'attends que ma main chauffe.");
    expect(borin.lignes).toContain("Borin : Le feu ne prend plus. Et tant que le métal reste froid, je n'arrive pas à redresser le bord du bouclier.");
    expect(nox.lignes).toContain("Nox : Sans elle, je ne sors pas. Les brumes ont caché les bornes, et on se perd vite en suivant les mauvais arbres.");
    expect([lila.membres, borin.membres, nox.membres]).toEqual([2, 3, 4]);
    expect(nox.lignes).toContain('Le groupe est au complet.');
    // Chaque rencontre fait avancer la quête principale (micro-quête) : le compteur de la fiche augmente à chaque fois.
    const etapes = [lila, borin, nox].map(r => Number(/·\s*(\d+)\/\d+/.exec(r.quete ?? '')?.[1] ?? NaN));
    expect(etapes.every(Number.isFinite), JSON.stringify([lila.quete, borin.quete, nox.quete])).toBe(true);
    expect(etapes[1]! > etapes[0]! && etapes[2]! > etapes[1]!, String(etapes)).toBe(true);
});

test('[E309] le premier Moussin est apaisé au premier essai, par le tutoriel de l’orée', () => {
    const entree = premier('forest.entry');
    expect(entree.mode).toBe('combat');
    expect(entree.lignes).toContain("Nox : Quand tu vois qu'il est prêt, choisis « Apaiser » et montre bien lequel tu appelles. La Flammèche est juste à côté.");
    const apaisements = apres(r => r.action.type === 'battle' && r.action.commands.some(c => c.type === 'soothe'));
    expect(apaisements).toHaveLength(1);
    const essai = apaisements[0]!;
    expect(essai.index).toBeGreaterThan(entree.index);
    expect(releves.slice(entree.index + 1, essai.index).every(r => r.node === 'forest.entry' && r.action.type === 'battle')).toBe(true);
    // Le moteur range la créature apaisée à la fin du combat : la victoire qui suit l'annonce, et la réserve l'affiche.
    const victoire = releves.slice(essai.index).find(r => r.lignes.includes('Victoire !'));
    expect(victoire, JSON.stringify(releves.slice(essai.index, essai.index + 4).map(r => [r.index, r.node, r.lignes]))).toBeDefined();
    expect(releves.slice(essai.index, victoire!.index + 1).every(r => r.node === 'forest.entry' && r.action.type === 'battle')).toBe(true);
    expect(victoire!.lignes).toContain('Moussin rejoint la réserve !');
    expect(victoire!.bourse).toContain('Réserve : Moussin');
    expect(releves.slice(0, victoire!.index).some(r => r.bourse.includes('Moussin'))).toBe(false);
});

test('[E387] forêt : trois rencontres jouées et gagnées, et le recrutement du Moussin', () => {
    for (const lieu of ['forest.entry', 'forest.glade', 'forest.spring']) {
        const arrivees = apres(r => r.action.type === 'move' && r.node === lieu && r.mode === 'combat');
        expect(arrivees.length, `combat à ${lieu}`).toBeGreaterThan(0);
        const derniere = arrivees.at(-1)!;
        const suite = releves.slice(derniere.index + 1);
        const fin = suite.findIndex(r => r.mode !== 'combat');
        expect(fin, `fin du combat de ${lieu}`).toBeGreaterThanOrEqual(0);
        expect(suite[fin]!.lignes, `victoire à ${lieu}`).toContain('Victoire !');
        expect(suite[fin]!.node).toBe(lieu);
    }
    expect(lignes(releves)).toContain('Moussin rejoint la réserve !');
    expect(releves.at(-1)!.bourse).toContain('Moussin');
});

test('temple : fresque résolue, bloc poussé, lanternes allumées, clé trouvée, puis seulement l’antichambre', () => {
    const hall = premier('temple.hall');
    const cle = premier('temple.key');
    const avantCle = releves.slice(hall.index, cle.index);
    expect(avantCle.every(r => !r.sorties.includes('temple.antechamber')), 'antichambre fermée avant la clé').toBe(true);
    expect(hall.sorties).not.toContain('temple.switches');
    const blocs = premier('temple.blocks');
    expect(blocs.mode).toBe('enigme');
    const resolues = apres(r => r.lignes.includes('Énigme résolue : un passage s\'ouvre.'));
    expect(resolues.map(r => r.node)).toEqual(['temple.hall', 'temple.blocks', 'temple.switches']);
    expect(resolues[1]!.sorties).toContain('temple.switches');
    expect(resolues[2]!.sorties).toContain('temple.key');
    expect(apres(r => r.node === 'temple.blocks' && r.action.type === 'push').length).toBeGreaterThan(0);
    expect(apres(r => r.node === 'temple.switches' && r.action.type === 'press').length).toBeGreaterThan(0);
    expect(cle.lignes).toContain('Au fond du coffre, une clé de racine repose entre deux feuilles sèches. Elle est tiède comme une graine au soleil.');
    expect(cle.sorties).toContain('temple.antechamber');
    expect(premier('temple.antechamber').index).toBeGreaterThan(cle.index);
});

test('[E311][E389] le Roncier passe ses trois phases, puis la victoire rend la première flamme et 180 XP', async () => {
    const arene = premier('temple.boss');
    expect(arene.mode).toBe('combat');
    const combat = releves.slice(arene.index);
    const journal = lignes(combat);
    expect(journal).toMatch(/change de forme \(phase B\)/);
    expect(journal).toMatch(/change de forme \(phase C\)/);
    expect(journal.indexOf('(phase B)')).toBeLessThan(journal.indexOf('(phase C)'));
    expect(journal).toMatch(/fait pousser un rejeton/);
    expect(journal).toMatch(/prépare/);
    const fin = releves.at(-1)!;
    expect(fin.mode).toBe('fin');
    expect(fin.lignes).toContain('Quête « first_flame » accomplie : 180 XP.');
    expect(fin.lignes).toContain('Objet obtenu : Première flamme.');
    await expect(page.locator('#hud [aria-label="première flamme"]')).toBeVisible();
});
