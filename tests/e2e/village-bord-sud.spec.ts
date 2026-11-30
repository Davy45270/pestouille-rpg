// Bord sud du village (28/11, capture 181611 du téléphone de David) : sous la dernière rangée d'arbres, une bande vide
// vert sombre (la lisière peinte sous la carte) restait visible autour de « Premiers pas » et du journal.
// Arbitrage du 28/11 : des rangées d'arbres existantes ferment le sud de la carte, ajoutées au rendu pour toute carte de
// 24 rangées (source, générée, éditée, partagée). Exigences au bord sud, à chaque format :
// - aucune bande vide : le bas du décor dessiné (carte et forêt) atteint le bas de l'écran, aussi pendant un dialogue
//   à l'auberge, au sud du village (« Parler » : Brioche et Lila) ;
// - la dernière rangée JOUABLE, où le meneur se tient, reste entièrement au-dessus de « Premiers pas » et des actions,
//   journal replié ;
// - arbitrage du 30/11 (HUD allégé #50) : le journal ouvert est une incrustation de 4 s qui peut couvrir la rangée du
//   bas, mais jamais Pestouille ni l'habitant à qui l'on vient de parler, et il se replie seul en 5 s au plus.
import { expect, test, type Page, type TestInfo } from '@playwright/test';
import { activer, allerA, demarrer, ouvrirMenu } from './outils';

const FORMATS = [[390, 844], [360, 740], [405, 720], [1280, 800], [360, 569]] as const;

/** Hauteur (px CSS) entre le bas du décor dessiné et le bas de l'écran. */
async function bandeVide(page: Page, rangees: number): Promise<number> {
    const bas = await page.evaluate(n => {
        const t = window.__PESTOUILLE_RPG_TEST__!, grille = t.grilleEcran();
        if (!grille) return null;
        return t.basDecorSud?.() ?? grille.haut + n * grille.hauteurCase;
    }, rangees);
    expect(bas, 'bas du décor relevé').not.toBeNull();
    return Math.max(0, Math.round(page.viewportSize()!.height - bas!));
}

/** Le journal ouvert (incrustation de 4 s) ne recouvre jamais ces personnages, et se replie seul en ≤ 5 s. */
async function journalOuvertSansRecouvrir(page: Page, info: TestInfo, ids: readonly string[]): Promise<void> {
    const journal = page.locator('#journal');
    await expect(journal).toHaveAttribute('data-replie', /.*/u, { timeout: 6_000 });
    await activer(page, info, page.locator('#ouvrir-journal'));
    await expect(journal).not.toHaveAttribute('data-replie', /.*/u);
    const ouvert = Date.now();
    await page.waitForTimeout(300);
    const j = (await journal.boundingBox())!;
    const personnages = await page.evaluate(() => window.__PESTOUILLE_RPG_TEST__!.pixelsVillage().filter(p => p.genre === 'personnage'));
    for (const id of ids) {
        const b = personnages.find(p => p.id.toLowerCase() === id);
        expect(b, `boîte de ${id} relevée`).toBeDefined();
        const croise = b!.x < j.x + j.width && j.x < b!.x + b!.width && b!.y < j.y + j.height && j.y < b!.y + b!.height;
        expect(croise, `journal ouvert ${JSON.stringify(j)} sur ${id} ${JSON.stringify(b)}`).toBe(false);
    }
    await expect(journal).toHaveAttribute('data-replie', /.*/u, { timeout: 5_000 });
    expect(Date.now() - ouvert, 'repli du journal (ms)').toBeLessThanOrEqual(5_000);
}

for (const [largeur, hauteur] of FORMATS) {
    test(`bord sud du village en ${largeur}×${hauteur} : aucune bande vide, la dernière rangée jouable au-dessus du HUD`, async ({ page }, info) => {
        await page.setViewportSize({ width: largeur, height: hauteur });
        await demarrer(page, info, '/?graine=slice');
        const body = page.locator('body');
        const terrain = (await page.evaluate(() => window.__PESTOUILLE_RPG_TEST__!.terrain()))!;
        const derniereJouable = terrain.reduce((d, ligne, y) => ligne.includes('.') ? y : d, -1);
        // Au clavier, par le plus court chemin, jusqu'à une case de la dernière rangée jouable.
        const depart = [Number(await body.getAttribute('data-x')), Number(await body.getAttribute('data-y'))] as const;
        const precedent = new Map<string, [number, number] | null>([[`${depart[0]},${depart[1]}`, null]]);
        const file: [number, number][] = [[...depart]];
        let but: [number, number] | undefined;
        while (file.length && !but) {
            const [x, y] = file.shift()!;
            if (y === derniereJouable) { but = [x, y]; break; }
            for (const [dx, dy] of [[0, 1], [1, 0], [-1, 0], [0, -1]] as const) {
                const nx = x + dx, ny = y + dy, cle = `${nx},${ny}`;
                if (terrain[ny]?.[nx] !== '.' || precedent.has(cle)) continue;
                precedent.set(cle, [x, y]);
                file.push([nx, ny]);
            }
        }
        expect(but, `une case de la rangée ${derniereJouable} accessible`).toBeDefined();
        const chemin: [number, number][] = [];
        for (let c: [number, number] | null | undefined = but; c; c = precedent.get(`${c[0]},${c[1]}`)) chemin.unshift(c);
        const FLECHES: Record<string, string> = { '0,1': 'ArrowDown', '1,0': 'ArrowRight', '-1,0': 'ArrowLeft', '0,-1': 'ArrowUp' };
        for (let i = 1; i < chemin.length; i++) {
            const [x, y] = chemin[i]!, [px, py] = chemin[i - 1]!;
            await page.keyboard.press(FLECHES[`${x - px},${y - py}`]!);
            await expect(body).toHaveAttribute('data-y', String(y));
            await expect(body).toHaveAttribute('data-x', String(x));
        }
        await page.waitForTimeout(1_500);
        // HUD allégé (#50) : le journal s'ouvre sur un message puis se replie seul après 4 s, et la caméra ne le compte
        // pas dans ses marges (sinon elle sauterait à chaque pliage, camera-stable). On mesure le bord sud replié.
        await expect(page.locator('#journal')).toHaveAttribute('data-replie', /.*/u, { timeout: 6_000 });
        const grille = (await page.evaluate(() => window.__PESTOUILLE_RPG_TEST__!.grilleEcran()))!;
        expect(grille, 'grille relevée').not.toBeNull();

        const vue = page.viewportSize()!;
        expect(await bandeVide(page, terrain.length), 'bande vide sous le décor (px)').toBe(0);

        const basRangee = grille.haut + (derniereJouable + 1) * grille.hauteurCase;
        const hauts = await page.evaluate(() => Array.from(document.querySelectorAll<HTMLElement>('#journal, #ouvrir-journal, [data-tutoriel], #actions:not(:empty)'))
            .filter(e => e.checkVisibility({ visibilityProperty: true }))
            .map(e => e.getBoundingClientRect()).filter(b => b.width > 0 && b.height > 0)
            // HUD allégé (#50) : le bouton Journal est posé en haut, sous le Menu ; seul le HUD du bas borne la rangée.
            .filter(b => b.top > innerHeight / 2).map(b => b.top));
        const plafond = Math.min(vue.height, ...hauts);
        expect(Math.round(basRangee), `bas de la rangée ${derniereJouable} sous le haut du HUD (${Math.round(plafond)})`).toBeLessThanOrEqual(Math.round(plafond));
        // Arbitrage du 30/11 : le journal ouvert peut couvrir la rangée du bas, jamais Pestouille.
        await journalOuvertSansRecouvrir(page, info, ['pestouille']);
    });
}

for (const [largeur, hauteur] of FORMATS) {
    test(`bord sud du village en ${largeur}×${hauteur} : aucune bande vide pendant le dialogue à l'auberge`, async ({ page }, info) => {
        await page.setViewportSize({ width: largeur, height: hauteur });
        await demarrer(page, info, '/?graine=slice');
        const terrain = (await page.evaluate(() => window.__PESTOUILLE_RPG_TEST__!.terrain()))!;
        await allerA(page, info, 'village.inn');
        // « Parler » est une commande directe sur les grands écrans et une entrée du menu sur les petits.
        const parler = page.getByRole('button', { name: 'Parler', exact: true });
        if (await parler.isVisible()) await activer(page, info, parler);
        else await ouvrirMenu(page, info, 'Parler');
        const dialogue = page.locator('#fiche[data-ecran="dialogue"]');
        await expect(dialogue).toBeVisible();
        // Un habitant du village parle : la caméra le cadre au-dessus du dialogue.
        await expect(dialogue).toHaveAttribute('data-interlocuteur', /^(brioche|lila)$/u);
        await page.waitForTimeout(1_500);
        expect(await bandeVide(page, terrain.length), 'bande vide sous le décor pendant le dialogue (px)').toBe(0);
        // Après le dialogue, l'interlocuteur reste près de Pestouille : le journal ouvert ne couvre ni l'un ni l'autre.
        const interlocuteur = (await dialogue.getAttribute('data-interlocuteur'))!;
        await activer(page, info, page.getByRole('button', { name: 'Fermer', exact: true }));
        await expect(dialogue).toBeHidden();
        await journalOuvertSansRecouvrir(page, info, ['pestouille', interlocuteur]);
    });
}
