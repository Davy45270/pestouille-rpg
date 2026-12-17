// Joue les commandes par les contrôles du jeu : au doigt (projet tactile) en touchant la scène et les boutons, au clavier
// (projet clavier) par les flèches et les boutons focalisés. Aucune liste de lieux ni croix de directions (lot 1 de la v2).
import { expect, type Locator, type Page, type TestInfo } from '@playwright/test';
import type { Dir, GameAction } from '@pestouille/engine';
import { ouvrirIntroduction } from './ecrans-outils';

export async function activer(page: Page, info: TestInfo, el: Locator): Promise<void> {
    if (info.project.use.hasTouch) await el.tap();
    else {
        await expect(el).toBeVisible();
        await el.focus();
        await page.keyboard.press('Enter');
    }
}
export async function ouvrirMenu(page: Page, info: TestInfo, nom: string): Promise<void> {
    const bouton = page.getByRole('button', { name: 'Menu', exact: true });
    const navigation = page.getByRole('navigation', { name: 'Menu du jeu' });
    await expect(bouton).toHaveAttribute('aria-expanded', 'false');
    await activer(page, info, bouton);
    await expect(bouton).toHaveAttribute('aria-expanded', 'true');
    await activer(page, info, navigation.getByRole('button', { name: nom, exact: true }));
    await expect(bouton).toHaveAttribute('aria-expanded', 'false');
}

export const capture = async (page: Page, path: string): Promise<string> => {
    await page.screenshot({ path, fullPage: true });
    return path;
};

export async function lancer(page: Page, info: TestInfo, continuer = false): Promise<void> {
    const start = page.locator(continuer ? '#continuer' : '#jouer');
    await expect(start).toBeVisible();
    await expect(start).toBeEnabled();
    if (continuer) await activer(page, info, start);
    else {
        await ouvrirIntroduction(page, () => activer(page, info, start));
        await activer(page, info, page.locator('[data-cinematique]').getByRole('button', { name: 'Passer', exact: true }));
        await expect(page.locator('body')).toHaveAttribute('data-sauvegarde', 'ok');
    }
    await expect(page.locator('[data-lieu]')).toBeVisible();
}

/** Erreurs de la page, citées par allerA quand il échoue. */
const erreursPage = new WeakMap<Page, string[]>();

export async function demarrer(page: Page, info: TestInfo, chemin = '/'): Promise<void> {
    if (!erreursPage.has(page)) {
        const erreurs: string[] = [];
        erreursPage.set(page, erreurs);
        page.on('pageerror', e => { erreurs.push(String(e.stack ?? e).slice(0, 300)); });
    }
    await page.goto(chemin);
    await expect(page.locator('body')).toHaveAttribute('data-pret', 'oui');
    await lancer(page, info);
}

const DECALAGE: Record<Dir, readonly [number, number]> = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] };
const FLECHE: Record<Dir, string> = { up: 'ArrowUp', down: 'ArrowDown', left: 'ArrowLeft', right: 'ArrowRight' };

type Point = { x: number; y: number };

/** Touche un point de l'écran (px CSS client), au doigt. */
export async function toucher(page: Page, p: Point): Promise<void> {
    await page.touchscreen.tap(Math.round(p.x), Math.round(p.y));
}

/** Centre à l'écran d'une case de la carte courante ; null si elle n'est pas visible. */
export function caseEcran(page: Page, x: number, y: number): Promise<Point | null> {
    return page.evaluate(([x, y]) => window.__PESTOUILLE_RPG_TEST__?.caseEcran(x, y) ?? null, [x, y] as const);
}

/** Attend que la caméra ne bouge plus : la case de Pestouille reste au même endroit de l'écran sur 150 ms. */
async function attendreCameraPosee(page: Page): Promise<void> {
    const position = () => page.evaluate(() => {
        const b = document.body.dataset;
        return window.__PESTOUILLE_RPG_TEST__?.caseEcran(Number(b.x), Number(b.y)) ?? null;
    });
    await expect.poll(async () => {
        const avant = await position();
        await page.waitForTimeout(150);
        const apres = await position();
        return Boolean(avant && apres && Math.abs(avant.x - apres.x) < .5 && Math.abs(avant.y - apres.y) < .5);
    }, { timeout: 10_000 }).toBe(true);
}

/** Attend la fin de toute marche en cours (`body[data-marche]`). */
export async function attendreArret(page: Page): Promise<void> {
    await expect(page.locator('body[data-marche]')).toHaveCount(0, { timeout: 60_000 });
}

/**
 * Un pas dans une direction. Au clavier : la flèche. Au doigt : toucher la case voisine ; pendant l'énigme des blocs
 * (`body[data-poussee]`), toucher la scène à côté de Pestouille, dans la direction de la poussée.
 */
export async function pas(page: Page, info: TestInfo, dir: Dir): Promise<void> {
    if (!info.project.use.hasTouch) { await page.keyboard.press(FLECHE[dir]); return; }
    const body = page.locator('body');
    // Comme un joueur : on touche une fois la marche finie et la caméra posée.
    await attendreArret(page);
    await attendreCameraPosee(page);
    const [dx, dy] = DECALAGE[dir];
    let cible: Point | null;
    if (await body.getAttribute('data-poussee') !== null) {
        const meneur = await page.evaluate(() => window.__PESTOUILLE_RPG_TEST__?.meneurEcran() ?? null);
        cible = meneur && { x: meneur.x + dx * 56, y: meneur.y + dy * 56 };
    } else {
        cible = await caseEcran(page, Number(await body.getAttribute('data-x')) + dx, Number(await body.getAttribute('data-y')) + dy);
    }
    expect(cible, `pas vers ${dir} : point à toucher visible à l'écran`).not.toBeNull();
    await toucher(page, cible!);
}

/**
 * Va jusqu'à un lieu comme un joueur. Au doigt : touche la case la plus lointaine du trajet qui est visible à l'écran
 * (le lieu lui-même dès qu'il l'est, ou la sortie quand il faut changer de carte), puis recommence à l'arrêt. Au clavier :
 * une flèche par case, et le bouton contextuel `[data-exit]` sur une sortie. S'arrête si un combat commence en route.
 */
export async function allerA(page: Page, info: TestInfo, lieu: string): Promise<void> {
    const body = page.locator('body');
    const journal: string[] = [];
    let dernier: Point | null = null;
    for (let essai = 0; essai < 40; essai++) {
        await attendreArret(page);
        if (await body.getAttribute('data-mode') === 'combat') return;
        // Arrivé : sur la case du lieu (c'est en y posant le pied qu'un combat au contact s'engage).
        // La partie peut finir de s'installer (fin de cinématique) : on attend qu'un trajet existe.
        const lireTrajet = () => page.evaluate(l => window.__PESTOUILLE_RPG_TEST__?.trajet(l) ?? null, lieu);
        await expect.poll(async () => await lireTrajet() !== null || await body.getAttribute('data-node') === lieu,
            { timeout: 5_000 }).toBe(true);
        const trajet = await lireTrajet();
        if (await body.getAttribute('data-node') === lieu && (trajet === null || trajet.length === 0)) return;
        expect(trajet, `trajet vers ${lieu} depuis ${await body.getAttribute('data-node')}`).not.toBeNull();
        if (!info.project.use.hasTouch) await attendreArret(page);
        else await attendreCameraPosee(page);
        const sortie = trajet!.findIndex(e => e.type === 'use_exit');
        const troncon = sortie < 0 ? trajet! : trajet!.slice(0, sortie + 1);
        if (!info.project.use.hasTouch) {
            for (const etape of troncon) {
                if (etape.type === 'use_exit') { await activer(page, info, page.locator('#actions [data-exit]')); break; }
                const x = Number(await body.getAttribute('data-x')), y = Number(await body.getAttribute('data-y'));
                const dir = (Object.keys(DECALAGE) as Dir[]).find(d => DECALAGE[d][0] === etape.x - x && DECALAGE[d][1] === etape.y - y);
                expect(dir, `case suivante (${etape.x},${etape.y}) voisine de (${x},${y})`).toBeDefined();
                await page.keyboard.press(FLECHE[dir!]);
                await expect(body).toHaveAttribute('data-x', String(etape.x));
                await expect(body).toHaveAttribute('data-y', String(etape.y));
                if (await body.getAttribute('data-mode') === 'combat') return;
            }
            continue;
        }
        const cible = await page.evaluate(etapes => {
            const crochet = window.__PESTOUILLE_RPG_TEST__;
            // Comme un joueur : la case la plus lointaine qu'on voit vraiment, pas une case cachée par le journal ou le groupe.
            for (let i = etapes.length - 1; i >= 0; i--) {
                const p = crochet?.caseEcran(etapes[i]!.x, etapes[i]!.y);
                // …et pas collée au bord de l'écran, où un doigt ne la vise pas (24 px de marge).
                const dedans = p && p.x >= 24 && p.y >= 24 && p.x <= innerWidth - 24 && p.y <= innerHeight - 24;
                if (dedans && document.elementFromPoint(p.x, p.y)?.closest('#scene')) return { ...p, i };
            }
            return null;
        }, troncon);
        if (!cible) {
            // Pourquoi aucune case : position à l'écran et élément touché, case par case, et les gardes du HUD.
            const pourquoi = await page.evaluate(etapes => etapes.map(e => {
                const p = window.__PESTOUILLE_RPG_TEST__?.caseEcran(e.x, e.y);
                const sous = p && document.elementFromPoint(p.x, p.y);
                return `${e.x},${e.y}:${p ? `${Math.round(p.x)},${Math.round(p.y)} ${sous ? `${sous.tagName}#${sous.id}` : '-'}` : 'hors écran'}`;
            }).join(' ') + ` | ici ${document.body.dataset.x},${document.body.dataset.y} mode ${document.body.dataset.mode} | gardes ${Array.from(document.querySelectorAll('#gardes > div'))
                .map(g => { const r = g.getBoundingClientRect(); return `${Math.round(r.top)}-${Math.round(r.bottom)}`; }).join(' ')} | caméra ${JSON.stringify(window.__PESTOUILLE_RPG_TEST__?.etatCamera())} | meneur ${JSON.stringify(window.__PESTOUILLE_RPG_TEST__?.meneurEcran())}`, troncon);
            expect(cible, `une case du trajet vers ${lieu} est visible à l'écran : ${pourquoi}`).not.toBeNull();
        }
        dernier = cible;
        await page.evaluate(() => { delete document.body.dataset.cible; });
        await toucher(page, cible!);
        const apres = await page.evaluate(() => { const b = document.body.dataset; return [b.cible, b.x, b.y, b.geste ?? '-', b.marche ?? '-', document.querySelector('#fiche:not([hidden])')?.getAttribute('data-ecran') ?? '-', ...(window.__PESTOUILLE_RPG_TEST__?.bloqueurs() ?? [])].join(','); });
        journal.push(`(${troncon.length} étapes, case ${cible!.i} = ${JSON.stringify(troncon[cible!.i])} -> ${apres})`);
    }
    await page.screenshot({ path: info.outputPath('allerA-echec.png') });
    const pile = await page.evaluate(p => p && document.elementsFromPoint(p.x, p.y).slice(0, 5).map(e => `${e.tagName}#${e.id}.${e.className}`), dernier);
    const etat = await page.evaluate(() => Object.fromEntries(Object.entries(document.body.dataset)));
    throw new Error(`${lieu} non atteint au bout de 40 touchers ; état : ${JSON.stringify(etat)} ; derniers touchers : ${journal.slice(-3).join(' ')} ; erreurs : ${(erreursPage.get(page) ?? []).slice(-2).join(' | ')} ; sous le doigt : ${JSON.stringify(pile)} en ${JSON.stringify(dernier)}`);
}

/** Choisit une cible de combat : au doigt, on touche l'ennemi sur la scène ; sinon, son bouton `[data-target]`. */
export async function viser(page: Page, info: TestInfo, cible: string): Promise<void> {
    if (info.project.use.hasTouch) {
        // Pendant le vol du souffle (`#panneau[data-souffle]`), la scène montre encore la formation d'avant le tour ; à
        // l'impact, la formation se recentre (un ennemi vaincu en moins) et l'ennemi visé change de place. Comme un joueur,
        // on vise l'ennemi là où il se tient une fois la scène à jour (sous charge, 1 passage sur 10 touchait le vide).
        await expect(page.locator('#panneau[data-souffle]')).toHaveCount(0, { timeout: 15_000 });
        const boite = await page.evaluate(id => window.__PESTOUILLE_RPG_TEST__?.ennemisEcran().find(e => e.id === id) ?? null, cible);
        if (boite) { await toucher(page, { x: boite.x + boite.width / 2, y: boite.y + boite.height / 2 }); return; }
    }
    await activer(page, info, page.locator(`#actions [data-target="${cible}"]`));
}

export async function jouerCommande(page: Page, info: TestInfo, action: GameAction): Promise<void> {
    const click = (selector: string): Promise<void> => activer(page, info, page.locator(selector));
    switch (action.type) {
        case 'move': await allerA(page, info, action.to); return;
        case 'push': await pas(page, info, action.dir); return;
        case 'press': await click(`#actions [data-lanterne="${action.index}"]`); return;
        case 'battle':
            for (const command of action.commands) {
                await expect(page.locator('#actions [data-hero]')).toHaveAttribute('data-hero', command.actorId);
                if (command.type === 'attack' || command.type === 'soothe' || command.type === 'defend' || command.type === 'flee') {
                    await click(`#actions [data-cmd="${command.type}"]`);
                } else if (command.type === 'skill') {
                    await click('#actions [data-cmd="skills"]');
                    await click(`#actions [data-skill="${command.skillId}"]`);
                } else if (command.type === 'item') {
                    await click('#actions [data-cmd="items"]');
                    await click(`#actions [data-item="${command.itemId}"]`);
                } else throw new Error(`Commande de combat absente de l’interface : ${command.type}`);
                if ('targetId' in command) await viser(page, info, command.targetId);
                if (command.type === 'soothe') await click('[data-recruter="oui"]');
            }
            return;
        case 'interact': await click('#actions [data-interagir]'); return;
        case 'choose_dialogue': await click(`[data-choix="${action.choiceId}"]`); return;
        default: throw new Error(`Action de rejeu sans bouton : ${action.type}`);
    }
}

export function emplacement(page: Page, ecrire?: string | null, cle = 'auto'): Promise<string | null> {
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
