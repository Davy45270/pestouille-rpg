// Mesure de la cadence de rendu sur un PC courant, avec l'accélération matérielle : une scène de combat et une scène
// d'exploration (le groupe marche case par case pendant toute la mesure), 10 s chacune, durée de chaque image relevée par
// requestAnimationFrame. Seuils : médiane ≤ 16,7 ms (60 images/s) et cadence moyenne ≥ 57 images/s. Ils ne se baissent pas.
//
// Le navigateur garde sa cadence normale, calée sur 60 Hz : une image produite à temps dure 16,7 ms, une image en retard
// en dure au moins le double. Sans ce plafond (--disable-frame-rate-limit), requestAnimationFrame tourne à des milliers
// d'appels par seconde sans produire d'image : la mesure ne voudrait plus rien dire.
//
// La mesure exige un GPU réel. Elle ne tourne que si PESTOUILLE_FPS=gpu (poste équipé, /dev/dri passé au conteneur) ; elle
// échoue alors si le contexte WebGL du jeu est servi par un rendu logiciel (SwiftShader, llvmpipe, softpipe) ou si le jeu
// ne dessine pas en WebGL. Sans cette variable (CI sans GPU), elle est sautée en le disant : elle ne prouve rien là.
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';
import { expect, test, type Page } from '@playwright/test';
import { ecran, ouvrir } from './ecrans-outils';

const SEUIL_MS = 16.7;
// La médiane seule ne distingue pas un rendu tenu d'un rendu qui décroche : en rendu logiciel (llvmpipe, 19/11), le jeu
// tombe à 42 images/s en combat et 36 en exploration avec une médiane toujours de 16,7 ms, car plus de la moitié des
// images restent à l'heure. La cadence moyenne doit donc aussi tenir 60 images/s, à 5 % près (une image manquée sur
// vingt au plus) : le GPU mesuré tient 60,0.
const CADENCE_MIN = 57;
const DUREE_MS = 10_000;
const LOGICIEL = /swiftshader|llvmpipe|softpipe|software|lavapipe/i;
const SORTIE = process.env.PESTOUILLE_FPS_SORTIE ?? 'test-results/mesure-fps.json';

test.use({
    launchOptions: {
        args: ['--use-gl=angle', '--use-angle=gl-egl', '--ignore-gpu-blocklist', '--enable-gpu-rasterization']
    }
});

interface Scene { mediane_ms: number; p95_ms: number; fps: number; images: number; duree_ms: number }

/** Le renderer du contexte WebGL que le jeu a créé sur son propre canvas (null si le jeu ne dessine pas en WebGL). */
async function rendererDuJeu(page: Page): Promise<string | null> {
    return page.evaluate(() => {
        const canvas = document.querySelector<HTMLCanvasElement>('#scene canvas');
        if (!canvas) return null;
        // getContext rend le contexte déjà créé par Phaser s'il est du même type, et null sinon.
        const gl = canvas.getContext('webgl2') ?? canvas.getContext('webgl');
        if (!gl) return null;
        const info = gl.getExtension('WEBGL_debug_renderer_info');
        return String(info ? gl.getParameter(info.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER));
    });
}

async function demarrerMesure(page: Page): Promise<void> {
    await page.evaluate(duree => {
        const w = window as unknown as { __mesureFps: Promise<number[]> };
        w.__mesureFps = new Promise(resolve => {
            const durees: number[] = [];
            let debut = -1, avant = -1;
            const image = (t: number): void => {
                if (debut < 0) debut = t;
                else durees.push(t - avant);
                avant = t;
                if (t - debut < duree) requestAnimationFrame(image);
                else resolve(durees);
            };
            requestAnimationFrame(image);
        });
    }, DUREE_MS);
}

async function finirMesure(page: Page): Promise<Scene> {
    const durees = await page.evaluate(() => (window as unknown as { __mesureFps: Promise<number[]> }).__mesureFps);
    const tri = [...durees].sort((a, b) => a - b);
    const rang = (q: number): number => tri[Math.min(tri.length - 1, Math.ceil(q * tri.length) - 1)] ?? Infinity;
    const total = durees.reduce((s, d) => s + d, 0);
    const arrondi = (x: number): number => Math.round(x * 100) / 100;
    return { mediane_ms: arrondi(rang(0.5)), p95_ms: arrondi(rang(0.95)), fps: arrondi(1000 * durees.length / total),
        images: durees.length, duree_ms: Math.round(total) };
}

const position = async (page: Page): Promise<string> =>
    page.evaluate(() => `${document.body.dataset.x},${document.body.dataset.y},${document.body.dataset.mode}`);

/** Trouve un aller-retour d'une case qui reste en exploration (pas de rencontre, pas de lieu déclenché). */
async function allerRetour(page: Page): Promise<[string, string]> {
    const paires: [string, string][] = [['ArrowLeft', 'ArrowRight'], ['ArrowRight', 'ArrowLeft'], ['ArrowUp', 'ArrowDown'], ['ArrowDown', 'ArrowUp']];
    for (const [aller, retour] of paires) {
        const depart = await position(page);
        await page.keyboard.press(aller);
        await page.waitForTimeout(250);
        const arrivee = await position(page);
        if (arrivee === depart || !arrivee.endsWith(',exploration')) continue;
        await page.keyboard.press(retour);
        await page.waitForTimeout(250);
        if (await position(page) === depart) return [aller, retour];
    }
    throw new Error('aucune case libre autour du groupe pour marcher pendant la mesure');
}

test('[E876][E095] 60 images/s visées au rendu sur PC courant : médiane de la durée d\'image ≤ 16,7 ms, GPU matériel', async ({ page }, info) => {
    test.skip(info.project.name !== 'clavier', 'mesure faite une fois, sur la fenêtre de bureau (PC courant)');
    test.skip(process.env.PESTOUILLE_FPS !== 'gpu', 'mesure matérielle : PESTOUILLE_FPS=gpu sur un poste équipé d\'un GPU (/dev/dri)');
    test.setTimeout(240_000);

    const scenes: Record<string, Scene> = {};

    await ouvrir(page, ecran('combat'));
    await expect(page.locator('body[data-pret="oui"]')).toBeAttached({ timeout: 60_000 });
    const renderer = await rendererDuJeu(page) ?? '';
    expect(renderer, 'le jeu dessine en WebGL').not.toBe('');
    expect(renderer, `renderer matériel, pas logiciel : ${renderer}`).not.toMatch(LOGICIEL);
    await page.waitForTimeout(1000);
    await demarrerMesure(page);
    scenes.combat = await finirMesure(page);

    await ouvrir(page, ecran('foret'));
    await expect(page.locator('body[data-pret="oui"]')).toBeAttached({ timeout: 60_000 });
    expect(await rendererDuJeu(page), 'même renderer matériel en exploration').toBe(renderer);
    const [aller, retour] = await allerRetour(page);
    await page.waitForTimeout(500);
    await demarrerMesure(page);
    // Le groupe marche pendant toute la mesure : une case toutes les 150 ms, aller et retour.
    const fin = Date.now() + DUREE_MS + 500;
    for (let i = 0; Date.now() < fin; i++) {
        await page.keyboard.press(i % 2 === 0 ? aller : retour);
        await page.waitForTimeout(150);
    }
    scenes.exploration = await finirMesure(page);
    expect(await position(page), 'toujours en exploration après la marche').toMatch(/,exploration$/);

    const mesure = { renderer, scenes, seuil_ms: SEUIL_MS, cadence_min_fps: CADENCE_MIN, duree_par_scene_ms: DUREE_MS,
        navigateur: `${page.context().browser()?.browserType().name()} ${page.context().browser()?.version()}`,
        drapeaux: 'cadence normale (60 Hz), ANGLE sur EGL', date: new Date().toISOString() };
    mkdirSync(dirname(SORTIE), { recursive: true });
    writeFileSync(SORTIE, `${JSON.stringify(mesure, null, 2)}\n`);
    info.annotations.push({ type: 'fps', description: JSON.stringify(mesure) });
    console.log(`MESURE-FPS ${JSON.stringify(mesure)}`);

    for (const [nom, scene] of Object.entries(scenes)) {
        expect(scene.images, `${nom} : assez d'images relevées`).toBeGreaterThan(100);
        expect(scene.mediane_ms, `${nom} : médiane de la durée d'image ≤ ${SEUIL_MS} ms`).toBeLessThanOrEqual(SEUIL_MS);
        expect(scene.fps, `${nom} : cadence moyenne ≥ ${CADENCE_MIN} images/s`).toBeGreaterThanOrEqual(CADENCE_MIN);
    }
});
