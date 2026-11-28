// Lot 1 de la v2 : le jeu se pilote au doigt et remplit l'écran du téléphone.
// Critères du plan d'action (D2 à D7, E3, E4) mesurés au format du téléphone de David, Chrome ouvert : 412×488.
// - D3 toucher une case : Pestouille y va par le plus court chemin ; une case inaccessible est signalée, sans un pas.
// - D4 glisser : joystick invisible né sous le pouce, marche continue tant que le doigt reste posé.
// - D5 toucher un ennemi : on s'en approche et le combat s'engage ; toucher un PNJ où l'on se tient : on lui parle.
// - D6 le premier pas part en 100 ms au plus après le toucher.
// - D2 et E3 : ni croix ni liste de lieux ; aucun texte coupé, aucun défilement, cibles ≥ 44 px, sur 7 formats.
import { expect, test, type CDPSession, type Page } from '@playwright/test';
import { DELAI_REJEU, ouvrir, ecran } from './ecrans-outils';
import { activer, allerA, attendreArret, caseEcran, demarrer, toucher, viser } from './outils';

const TELEPHONE = { width: 412, height: 488 };

test.describe('au doigt, en 412×488', () => {
    test.skip(({ isMobile }) => !isMobile, 'gestes tactiles : projet tactile seulement');
    test.use({ viewport: TELEPHONE });

    test('[D3][D6] toucher une case accessible : Pestouille y arrive par le plus court chemin, premier pas en ≤ 100 ms', async ({ page }, info) => {
        await demarrer(page, info, '/?graine=slice');
        const body = page.locator('body');
        await expect(body).toHaveAttribute('data-x', '16');
        await expect(body).toHaveAttribute('data-y', '12');
        // Case libre à 4 pas (3 à droite, 1 en bas), hors de tout lieu et de toute sortie du village.
        const cible = await caseEcran(page, 19, 13);
        expect(cible, 'case (19,13) visible à l’écran').not.toBeNull();
        const pasFaits = await page.evaluateHandle(() => {
            const r = { toucher: 0, premierPas: 0, cases: [] as string[] };
            addEventListener('touchend', () => { r.toucher = performance.now(); }, { capture: true, once: true });
            new MutationObserver(() => {
                const c = `${document.body.dataset.x},${document.body.dataset.y}`;
                if (r.cases.at(-1) !== c) r.cases.push(c);
                if (!r.premierPas) r.premierPas = performance.now();
            }).observe(document.body, { attributeFilter: ['data-x', 'data-y'] });
            return r;
        });
        await toucher(page, cible!);
        await expect(body).toHaveAttribute('data-cible', 'ok');
        await expect(body).toHaveAttribute('data-x', '19', { timeout: 10_000 });
        await expect(body).toHaveAttribute('data-y', '13');
        await attendreArret(page);
        const r = await pasFaits.evaluate(x => ({ ...x }));
        expect(r.cases, 'plus court chemin : 4 pas').toHaveLength(4);
        expect(r.premierPas - r.toucher, 'délai entre le toucher et le premier pas (ms)').toBeLessThanOrEqual(100);
        await expect(page.locator('[data-dir], [data-go], .destinations')).toHaveCount(0);
    });

    test('[D3] toucher un mur : repère « inaccessible », aucun pas', async ({ page }, info) => {
        await demarrer(page, info, '/?graine=slice');
        const body = page.locator('body');
        await expect(body).toHaveAttribute('data-x', '16');
        // Le mur visible le plus proche de Pestouille.
        const mur = await page.evaluate(() => {
            const t = window.__PESTOUILLE_RPG_TEST__;
            const relief = t?.terrain() ?? [];
            const x0 = Number(document.body.dataset.x), y0 = Number(document.body.dataset.y);
            const murs = relief.flatMap((ligne, y) => Array.from(ligne).flatMap((c, x) => c === '#' ? [{ x, y }] : []))
                .sort((a, b) => Math.abs(a.x - x0) + Math.abs(a.y - y0) - Math.abs(b.x - x0) - Math.abs(b.y - y0));
            for (const m of murs) {
                const p = t?.caseEcran(m.x, m.y);
                if (p) return p;
            }
            return null;
        });
        expect(mur, 'un mur visible à l’écran').not.toBeNull();
        await toucher(page, mur!);
        await expect(body).toHaveAttribute('data-cible', 'bloquee');
        await page.waitForTimeout(400);
        await expect(body).toHaveAttribute('data-x', '16');
        await expect(body).toHaveAttribute('data-y', '12');
    });

    test('[D4] glisser : marche continue tant que le doigt reste posé, arrêt au lever', async ({ page }, info) => {
        await demarrer(page, info, '/?graine=slice');
        const body = page.locator('body');
        await expect(body).toHaveAttribute('data-x', '16');
        const scene = (await page.locator('#scene').boundingBox())!;
        // Le pouce se pose n'importe où sur la scène (ici au centre) : le joystick naît sous lui.
        const depart = { x: Math.round(scene.x + scene.width / 2), y: Math.round(scene.y + scene.height / 2) };
        const cdp: CDPSession = await page.context().newCDPSession(page);
        const doigt = (type: 'touchStart' | 'touchMove' | 'touchEnd', x: number, y: number) => cdp.send('Input.dispatchTouchEvent', {
            type, touchPoints: type === 'touchEnd' ? [] : [{ x, y, id: 1 }]
        });
        await doigt('touchStart', depart.x, depart.y);
        for (let i = 1; i <= 6; i++) await doigt('touchMove', depart.x + i * 10, depart.y);
        await page.waitForTimeout(1_000);
        const pendant = Number(await body.getAttribute('data-x'));
        expect(pendant - 16, 'pas faits vers la droite, doigt posé pendant 1 s').toBeGreaterThanOrEqual(2);
        await page.waitForTimeout(400);
        expect(Number(await body.getAttribute('data-x')), 'la marche continue sans bouger le doigt').toBeGreaterThan(pendant);
        await doigt('touchEnd', depart.x + 60, depart.y);
        await attendreArret(page);
        const leve = await body.getAttribute('data-x');
        await page.waitForTimeout(600);
        await expect(body, 'arrêt au lever du doigt').toHaveAttribute('data-x', leve ?? '');
        await expect(body, 'un glisser n’est pas un toucher de case').not.toHaveAttribute('data-cible', 'bloquee');
    });

    test('[D5] toucher un ennemi sur la scène : Pestouille s’en approche et le combat s’engage', async ({ page }, info) => {
        await demarrer(page, info, '/?graine=slice');
        const body = page.locator('body');
        await allerA(page, info, 'village.forest_gate');
        await expect(body).toHaveAttribute('data-node', 'village.forest_gate');
        // La sortie de la lisière : on la touche (elle est sous Pestouille) pour passer en forêt.
        const ici = await caseEcran(page, Number(await body.getAttribute('data-x')), Number(await body.getAttribute('data-y')));
        expect(ici).not.toBeNull();
        await toucher(page, ici!);
        await expect(page.locator('[data-lieu="foret"]')).toBeVisible();
        await attendreArret(page);
        // Le Moussin de l'orée est dessiné sur la case de forest.entry : on le touche.
        const repere = await page.evaluate(() => window.__PESTOUILLE_RPG_TEST__?.repere('forest.entry') ?? null);
        expect(repere).not.toBeNull();
        const moussin = await caseEcran(page, repere!.x, repere!.y);
        expect(moussin, 'le Moussin est visible à l’écran').not.toBeNull();
        await toucher(page, moussin!);
        await expect(body).toHaveAttribute('data-mode', 'combat', { timeout: 10_000 });
        await expect(body).toHaveAttribute('data-node', 'forest.entry');
    });

    test('[D5] en combat, toucher l’ennemi choisit la cible de l’attaque', async ({ page }, info) => {
        await page.goto('/?rejeu=combat');
        await expect(page.locator('#panneau[data-ecran="combat"]')).toBeVisible({ timeout: DELAI_REJEU });
        const ennemis = await page.evaluate(() => window.__PESTOUILLE_RPG_TEST__?.ennemisEcran() ?? []);
        expect(ennemis.length).toBeGreaterThan(0);
        await expect(page.locator('#actions [data-hero]')).toHaveAttribute('data-hero', 'pestouille');
        await page.locator('#actions [data-cmd="attack"]').tap();
        await viser(page, info, ennemis[0]!.id);
        // Le tour de Pestouille est donné : le héros suivant choisit.
        await expect(page.locator('#actions [data-hero]')).toHaveAttribute('data-hero', 'lila');
    });

    test('[D5] toucher le PNJ du lieu où l’on se tient ouvre le dialogue', async ({ page }, info) => {
        await demarrer(page, info, '/?graine=slice');
        const body = page.locator('body');
        await allerA(page, info, 'village.place');
        await expect(body).toHaveAttribute('data-node', 'village.place');
        const repere = await page.evaluate(() => window.__PESTOUILLE_RPG_TEST__?.repere('village.place') ?? null);
        const pnj = await caseEcran(page, repere!.x, repere!.y);
        expect(pnj).not.toBeNull();
        await toucher(page, pnj!);
        await expect(page.locator('#fiche[data-ecran="dialogue"]')).toBeVisible();
    });

    test('[C2][E4] Pestouille mesure 40 px CSS au village et un ennemi ordinaire couvre au moins 22 % de la scène', async ({ page }) => {
        await ouvrir(page, ecran('village'));
        await expect(page.locator('body')).toHaveAttribute('data-pret', 'oui');
        const hauteurPestouille = await page.evaluate(() => window.__PESTOUILLE_RPG_TEST__!.pixelsVillage()
            .find(s => s.id === 'pestouille')?.height);
        expect(hauteurPestouille).toBe(40);
        await ouvrir(page, ecran('combat'));
        const hauteurScene = (await page.locator('#scene').boundingBox())!.height;
        await expect.poll(() => page.evaluate(() => Math.max(0, ...(window.__PESTOUILLE_RPG_TEST__?.boites()?.units
            .filter(u => u.team === 'enemy').map(u => u.height) ?? [])))).toBeGreaterThanOrEqual(0.22 * hauteurScene);
    });
});

// E3, D2, D7 et la scène plein écran, sur les 6 formats de P18 plus le plein écran du téléphone (412×915).
const FORMATS = [[390, 844], [360, 740], [844, 390], [1280, 800], [412, 488], [390, 664], [412, 915]] as const;
const ECRANS_MESURES = ['titre', 'village', 'foret', 'temple', 'combat', 'dialogue', 'recrutement'] as const;

async function relever(page: Page) {
    return page.evaluate(() => {
        const visible = (e: Element) => (e as HTMLElement).checkVisibility({ opacityProperty: true, visibilityProperty: true })
            && e.getBoundingClientRect().width > 0;
        const nom = (e: Element) => `${e.tagName.toLowerCase()}${e.id ? `#${e.id}` : ''}[${e.textContent.trim().slice(0, 30)}]`;
        const boutons = Array.from(document.querySelectorAll('button, select, summary, [role="button"]')).filter(visible);
        const textes = Array.from(document.querySelectorAll('button, [data-bandeau-lieu], #fiche p, #fiche h2, #fiche li, label')).filter(visible);
        const scene = document.querySelector('#scene')!.getBoundingClientRect();
        return {
            defilement: Math.max(document.scrollingElement!.scrollHeight - innerHeight, document.scrollingElement!.scrollWidth - innerWidth),
            coupes: textes.filter(e => e.scrollWidth > e.clientWidth + 1 || e.scrollHeight > e.clientHeight + 1).map(nom),
            horsEcran: boutons.filter(e => { const r = e.getBoundingClientRect(); return r.left < -1 || r.top < -1 || r.right > innerWidth + 1 || r.bottom > innerHeight + 1; }).map(nom),
            petites: boutons.filter(e => { const r = e.getBoundingClientRect(); return Math.min(r.width, r.height) < 44; }).map(nom),
            croix: Array.from(document.querySelectorAll('[data-dir], [data-go], .destinations')).filter(visible).length,
            // Un mot coupé en deux lignes (« Compétenc / e ») : chaque mot d'un bouton tient sur une seule ligne.
            motsCoupes: boutons.flatMap(b => Array.from(b.querySelectorAll('*')).concat(b).flatMap(e => Array.from(e.childNodes))
                .filter(n => n.nodeType === Node.TEXT_NODE).flatMap(n => {
                    const t = n.textContent ?? '';
                    return Array.from(t.matchAll(/\S+/g)).filter(m => {
                        const r = document.createRange();
                        r.setStart(n, m.index); r.setEnd(n, m.index + m[0].length);
                        return new Set(Array.from(r.getClientRects()).map(q => Math.round(q.top))).size > 1;
                    }).map(m => `${nom(b)} « ${m[0]} »`);
                })),
            scene: { largeur: scene.width / innerWidth, hauteur: scene.height / innerHeight },
            commandesCombat: Array.from(document.querySelectorAll('#actions [data-cmd]')).filter(visible).map(e => {
                const r = e.getBoundingClientRect();
                return { nom: nom(e), haut: r.top / innerHeight, min: Math.min(r.width, r.height) };
            })
        };
    });
}

test.describe('plein écran et lisibilité, 7 formats', () => {
    test.skip(({ isMobile }) => !isMobile, 'mesures de téléphone : projet tactile (le bureau 1280×800 y est inclus)');
    for (const [largeur, hauteur] of FORMATS) {
        for (const id of ECRANS_MESURES) {
            test(`[E3][D2][D7] ${id} en ${largeur}×${hauteur} : ni croix ni liste, aucun texte coupé, aucun défilement, cibles ≥ 44 px`, async ({ page }) => {
                await page.setViewportSize({ width: largeur, height: hauteur });
                await ouvrir(page, ecran(id));
                await page.evaluate(() => new Promise<void>(r => { requestAnimationFrame(() => requestAnimationFrame(() => r())); }));
                const m = await relever(page);
                expect(m.defilement, 'défilement de la page (px)').toBeLessThanOrEqual(1);
                expect(m.coupes, 'textes coupés').toEqual([]);
                expect(m.horsEcran, 'commandes hors de l’écran').toEqual([]);
                expect(m.petites, 'cibles < 44 px').toEqual([]);
                expect(m.croix, 'croix de directions ou liste de lieux visibles').toBe(0);
                expect(m.motsCoupes, 'mots coupés en deux lignes dans un bouton').toEqual([]);
                if (id !== 'titre') {
                    expect(m.scene.largeur, 'la scène occupe toute la largeur').toBeGreaterThanOrEqual(0.98);
                    expect(m.scene.hauteur, 'la scène occupe toute la hauteur').toBeGreaterThanOrEqual(0.98);
                }
                if (id === 'combat' && hauteur > largeur) {
                    for (const c of m.commandesCombat) {
                        expect(c.haut, `${c.nom} dans le tiers bas (portrait)`).toBeGreaterThanOrEqual(0.62);
                        expect(c.min, `${c.nom} ≥ 48 px`).toBeGreaterThanOrEqual(48);
                    }
                }
            });
        }
    }
});

// Le HUD ne fait jamais écran au pouce : ses bandeaux sont pleins (aucune case touchable dans un interstice) et la case
// jouable la plus proche de chaque bouton répond au doigt, visée en son centre exact, sur les 6 formats et le plein écran.
const MARGE_SOUS_BOUTON = 32;
// Tout ce qui se touche par-dessus la scène : boutons du HUD et volet « Premiers pas » (son résumé est un bouton,
// et Chromium y attire un toucher voisin).
const COMMANDES = '#entete button, #hud button, #actions button, [data-tutoriel] summary';
for (const [largeur, hauteur] of FORMATS) {
    // « depart » : une partie neuve, volet « Premiers pas » ouvert, comme au premier lancement.
    for (const id of ['depart', 'village', 'foret', 'temple'] as const) {
        test(`[D3][E4] ${id} en ${largeur}×${hauteur} : bandeaux du HUD pleins, la case la plus proche de chaque bouton répond au doigt`, async ({ page, isMobile }, info) => {
            test.skip(!isMobile, 'gestes tactiles : projet tactile seulement');
            await page.setViewportSize({ width: largeur, height: hauteur });
            if (id === 'depart') {
                await demarrer(page, info, '/?graine=slice');
                await expect(page.locator('[data-tutoriel] summary'), 'volet « Premiers pas » au départ').toBeVisible();
                const petits = await page.locator('[data-tutoriel] :is(summary, label)').evaluateAll(es => es
                    .filter(e => Number.parseFloat(getComputedStyle(e).fontSize) < 16).map(e => e.textContent.trim().slice(0, 20)));
                expect(petits, 'textes du volet « Premiers pas » sous 16 px').toEqual([]);
            } else await ouvrir(page, ecran(id));
            const body = page.locator('body');
            await expect(body).toHaveAttribute('data-mode', /^(exploration|enigme)$/);
            await attendreArret(page);
            await page.evaluate(() => new Promise<void>(r => { requestAnimationFrame(() => requestAnimationFrame(() => r())); }));
            const bandeaux = await page.evaluate(() => {
                const boites = (sel: string) => Array.from(document.querySelectorAll(sel))
                    .filter(e => (e as HTMLElement).checkVisibility() && e.getBoundingClientRect().width > 0)
                    .map(e => e.getBoundingClientRect());
                const union = (r: DOMRect[]) => r.length ? {
                    left: Math.min(...r.map(b => b.left)), right: Math.max(...r.map(b => b.right)),
                    top: Math.min(...r.map(b => b.top)), bottom: Math.max(...r.map(b => b.bottom))
                } : null;
                // Bandes à boucher : l'en-tête, les cartes du groupe prolongées jusqu'à l'en-tête, le bandeau du bas.
                const entete = union(boites('#entete')), hud = union(boites('#hud')), bas = union(boites('#actions:not(:empty), #journal, [data-tutoriel]'));
                const bandes = [entete, hud && { ...hud, top: Math.min(hud.top, entete?.bottom ?? hud.top) }, bas && { ...bas, bottom: innerHeight }];
                const trous: string[] = [];
                for (const b of bandes) {
                    if (!b) continue;
                    for (let x = Math.ceil(b.left); x < b.right; x += 3)
                        for (let y = Math.ceil(b.top); y < b.bottom; y += 3)
                            if (document.elementFromPoint(x, y)?.closest('#scene')) trous.push(`${x},${y}`);
                }
                return { trous: trous.length, exemples: trous.slice(0, 4) };
            });
            expect(bandeaux.exemples, `interstices des bandeaux où une case reste touchable (${bandeaux.trous})`).toEqual([]);
            // Les gardes restent dans l'écran : une garde qui déborde agrandit la page (bande vide, capture pleine page).
            const debords = await page.evaluate(() => Array.from(document.querySelectorAll('#gardes > div')).map(g => g.getBoundingClientRect())
                .filter(r => r.left < -1 || r.top < -1 || r.right > innerWidth + 1 || r.bottom > innerHeight + 1)
                .map(r => `${Math.round(r.left)},${Math.round(r.top)}→${Math.round(r.right)},${Math.round(r.bottom)}`)
                .concat(document.documentElement.scrollWidth > innerWidth + 1 || document.documentElement.scrollHeight > innerHeight + 1
                    ? [`document ${document.documentElement.scrollWidth}×${document.documentElement.scrollHeight}`] : []));
            expect(debords, 'gardes ou document hors de l’écran').toEqual([]);
            // La caméra dégage les abords de Pestouille : chaque case voisine qui existe se touche, hors des gardes.
            const voisines = await page.evaluate(() => {
                const x = Number(document.body.dataset.x), y = Number(document.body.dataset.y);
                return [[0, -1], [0, 1], [-1, 0], [1, 0]].map(([dx, dy]) => {
                    const p = window.__PESTOUILLE_RPG_TEST__!.caseEcran(x + dx!, y + dy!);
                    const sous = p && document.elementFromPoint(p.x, p.y);
                    return { c: `${x + dx!},${y + dy!}`, p, ok: !p || Boolean(sous?.closest('#scene')), sous: sous ? `${sous.tagName}#${sous.id}` : '-' };
                }).filter(v => !v.ok).map(v => `${v.c} sous ${v.sous} en ${Math.round(v.p!.y)}`);
            });
            expect(voisines, 'cases voisines de Pestouille cachées sous un bandeau').toEqual([]);
            // En énigme, toucher une case pousse un bloc : la visée près des boutons se mesure en exploration.
            if (await body.getAttribute('data-mode') !== 'exploration') return;
            // Les boutons relevés une fois : un pas peut changer les commandes (« Se reposer », « Parler »…).
            const libelles = await page.locator(COMMANDES).filter({ visible: true })
                .evaluateAll(es => es.map(e => e.textContent.trim() || (e.getAttribute('aria-label') ?? '')));
            expect(libelles.length, 'boutons du HUD en exploration').toBeGreaterThan(0);
            for (const libelle of libelles) {
                const visee = await page.evaluate(([libelle, commandes]) => {
                    const bouton = Array.from(document.querySelectorAll(commandes))
                        .find(e => (e as HTMLElement).checkVisibility() && e.getBoundingClientRect().width > 0 && (e.textContent.trim() || (e.getAttribute('aria-label') ?? '')) === libelle);
                    if (!bouton) return null;
                    const r = bouton.getBoundingClientRect();
                    const crochet = window.__PESTOUILLE_RPG_TEST__!;
                    const ici = `${document.body.dataset.x},${document.body.dataset.y}`;
                    let meilleure: { x: number; y: number; cx: number; cy: number; d: number } | null = null;
                    for (let cx = 0; cx < 80; cx++) for (let cy = 0; cy < 80; cy++) {
                        if (`${cx},${cy}` === ici) continue;
                        const p = crochet.caseEcran(cx, cy);
                        if (!p || p.x < 24 || p.y < 24 || p.x > innerWidth - 24 || p.y > innerHeight - 24) continue;
                        if (!document.elementFromPoint(p.x, p.y)?.closest('#scene')) continue;
                        const d = Math.hypot(Math.max(r.left - p.x, 0, p.x - r.right), Math.max(r.top - p.y, 0, p.y - r.bottom));
                        if (!meilleure || d < meilleure.d) meilleure = { ...p, cx, cy, d };
                    }
                    return { bouton: libelle.slice(0, 20), case: meilleure };
                }, [libelle, COMMANDES] as const);
                if (!visee) continue;
                expect(visee.case, `une case jouable visible près du bouton « ${visee.bouton} »`).not.toBeNull();
                expect(visee.case!.d, `la case (${visee.case!.cx},${visee.case!.cy}) garde ${MARGE_SOUS_BOUTON} px du bouton « ${visee.bouton} »`)
                    .toBeGreaterThanOrEqual(MARGE_SOUS_BOUTON);
                await page.evaluate(() => { delete document.body.dataset.cible; });
                await toucher(page, visee.case!);
                await expect(body, `le toucher de la case (${visee.case!.cx},${visee.case!.cy}) près de « ${visee.bouton} » est reçu`)
                    .toHaveAttribute('data-cible', /^(ok|bloquee)$/);
                await attendreArret(page);
                if (await body.getAttribute('data-mode') !== 'exploration') break;
            }
        });
    }
}

// Le dernier message du journal se lit toujours : le journal reste calé sur sa dernière ligne, même quand sa hauteur
// change après l'ajout (affichage, polices, bandeaux).
for (const [largeur, hauteur] of FORMATS) {
    for (const id of ['village', 'foret'] as const) {
        test(`[E3] ${id} en ${largeur}×${hauteur} : la dernière ligne du journal est entièrement visible`, async ({ page, isMobile }, info) => {
            test.skip(!isMobile, 'mesures de téléphone : projet tactile');
            await page.setViewportSize({ width: largeur, height: hauteur });
            await page.clock.install();
            if (id === 'village') await demarrer(page, info);
            else await ouvrir(page, ecran(id));
            const journal = page.locator('#journal');
            await expect(journal.locator('p').first()).toBeAttached();
            await page.clock.fastForward(4_100);
            await expect(journal).toBeHidden();
            await activer(page, info, page.getByRole('button', { name: 'Journal', exact: true }));
            await expect(journal).toBeVisible();
            await page.evaluate(() => new Promise<void>(r => { requestAnimationFrame(() => requestAnimationFrame(() => r())); }));
            const derniere = await page.evaluate(() => {
                const journal = document.querySelector('#journal');
                const p = journal?.lastElementChild;
                if (!journal || !p || !(journal as HTMLElement).checkVisibility()) return null;
                const j = journal.getBoundingClientRect(), r = p.getBoundingClientRect();
                return { texte: p.textContent.slice(0, 40), cachee: Math.max(0, Math.round(r.bottom - Math.min(j.bottom, innerHeight))) };
            });
            expect(derniere).not.toBeNull();
            expect(derniere!.cachee, `« ${derniere!.texte} » cachée de ${derniere!.cachee} px sous le bas du journal`).toBeLessThanOrEqual(1);
        });
    }
}

// La scène ne bouge pas toute seule : les lignes du journal arrivent une à une après le démarrage, la caméra garde
// ses marges (sinon la case visée glisse d'une rangée entre le regard et le doigt).
test('[D3] au démarrage, l’arrivée des lignes du journal ne déplace pas la caméra', async ({ page, isMobile }, info) => {
    test.skip(!isMobile, 'gestes tactiles : projet tactile seulement');
    await page.setViewportSize(TELEPHONE);
    await demarrer(page, info, '/?graine=slice');
    const avant = await page.evaluate(() => window.__PESTOUILLE_RPG_TEST__!.etatCamera());
    await page.waitForTimeout(2500);
    const apres = await page.evaluate(() => window.__PESTOUILLE_RPG_TEST__!.etatCamera());
    expect(apres.marges, 'marges de la caméra').toEqual(avant.marges);
    expect(Math.abs(apres.scrollY - avant.scrollY), 'déplacement vertical de la caméra (px)').toBeLessThan(1);
});
