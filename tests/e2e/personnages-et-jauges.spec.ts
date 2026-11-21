// Règles de marque visibles à l'écran : la princesse Églantine n'apparaît que sous ses images redessinées, et les PV
// sont des jauges, jamais des cœurs.
//
// CONTRAT EXIGÉ
// Dialogue (`/?rejeu=dialogue`, le panneau de dialogue de la planche Elements 03, où parle Églantine) :
// - `[data-ecran="dialogue"]` porte `data-interlocuteur="eglantine"` ;
// - le portrait de l'interlocuteur est un élément HTML `[data-sprite="eglantine-portrait"]` visible dans l'écran ;
// - dans le panneau de dialogue, toute image (`<img>`, fond CSS `url(...)`) porte `data-sprite`, et la seule
//   image de princesse est `eglantine-portrait` ;
// - dans la scène Phaser (crochet `sprites()`), une image de princesse ne peut être que `eglantine-portrait` ou
//   `eglantine-terrain` (le sprite de terrain des lieux) ; aucun fichier ni cadre « princesse » n'est chargé à l'écran.
// Combat (`/?rejeu=combat`, `/?rejeu=boss`) :
// - chaque héros a une jauge de PV : `[role="progressbar"][data-jauge="pv"][data-heros="<id>"]`, visible, avec
//   `aria-valuemin="0"`, `aria-valuemax` > 0, 0 ≤ `aria-valuenow` ≤ max, et un nom accessible qui contient « PV » ;
// - chaque mini-portrait d'équipe `[data-sprite="mini-<id>"]` a sa jauge `data-heros="<id>"` ;
// - aucun cœur : ni caractère ♥ ❤ ♡ 💖 💗 💓 dans le texte, ni `data-sprite`, classe, `<img>`, fond CSS ou image de
//   scène dont le nom contient « coeur », « cœur » ou « heart » ;
// - contre le boss : une jauge `[role="progressbar"][data-jauge="pv"][data-boss]` dont le nom accessible contient
//   « Roncier », dans la moitié haute de l'écran de combat.
import { expect, test, type Page } from '@playwright/test';
import { ecran, normaliser, ouvrir, spritesDom, spritesScene } from './ecrans-outils';

const PRINCESSE = /princ|eglantine|églantine/i;
const COEUR = /c(?:oe|œ)ur|heart/i;

/** Sources d'images HTML visibles sous `racine` : `<img>` et fonds CSS `url(...)`, avec leur `data-sprite`. */
const imagesHtml = (page: Page, racine: string): Promise<{ src: string; sprite: string | null; classe: string }[]> =>
    page.locator(`${racine}, ${racine} *`).evaluateAll(els => els
        .filter(el => (el as HTMLElement).checkVisibility({ opacityProperty: true, visibilityProperty: true }))
        .flatMap(el => {
            const bg = getComputedStyle(el).backgroundImage;
            const urls = [...bg.matchAll(/url\(["']?([^"')]+)["']?\)/g)].map(m => m[1] ?? '');
            if (el instanceof HTMLImageElement) urls.push(el.currentSrc || el.src);
            return urls.map(src => ({ src, sprite: (el as HTMLElement).dataset.sprite ?? null, classe: el.getAttribute('class') ?? '' }));
        }));

test('[E217] dialogue avec Églantine : la seule image de princesse est son portrait redessiné', async ({ page }) => {
    await ouvrir(page, ecran('dialogue'));
    const dialogue = page.locator('[data-ecran="dialogue"]');
    await expect(dialogue).toHaveAttribute('data-interlocuteur', 'eglantine');
    await expect(dialogue.locator('[data-sprite="eglantine-portrait"]')).toBeVisible();
    const replique = dialogue.locator('.paroles p');
    for (let i = 0; i < 2; i++) await dialogue.getByRole('button', { name: 'Réplique suivante' }).click();
    await expect(replique).toHaveText(/^Le Seigneur des Brumes.*me retient loin du village\./u);
    await expect(dialogue.locator('.nom-interlocuteur')).toContainText('Églantine');

    const images = await imagesHtml(page, '[data-ecran="dialogue"]');
    expect(images.filter(i => i.sprite === null), 'toute image du panneau porte data-sprite').toEqual([]);
    const princesses = images.map(i => i.sprite ?? '').filter(s => PRINCESSE.test(s));
    expect(princesses, 'une seule image de princesse dans le panneau').toEqual(['eglantine-portrait']);

    const toutes = await imagesHtml(page, 'body');
    expect(toutes.filter(i => PRINCESSE.test(i.src) && !/eglantine-(portrait|terrain)/.test(i.src)), 'aucun fichier de princesse non redessiné').toEqual([]);
    expect((await spritesDom(page)).filter(s => PRINCESSE.test(s) && s !== 'eglantine-portrait' && s !== 'eglantine-terrain')).toEqual([]);
    const scene = await spritesScene(page);
    expect(scene.filter(s => PRINCESSE.test(s) && s !== 'eglantine-portrait' && s !== 'eglantine-terrain'), 'scène : aucune autre princesse').toEqual([]);
});

async function sansCoeur(page: Page): Promise<void> {
    const texte = await page.locator('body').innerText();
    expect(texte.match(/[♥❤♡💖💗💓]/gu) ?? [], 'aucun cœur dans le texte').toEqual([]);
    const images = await imagesHtml(page, 'body');
    expect(images.filter(i => COEUR.test(i.src) || COEUR.test(i.sprite ?? '') || COEUR.test(i.classe)), 'aucune image de cœur').toEqual([]);
    const marques = await page.locator('[data-sprite], [class]').evaluateAll(els => els
        .filter(el => (el as HTMLElement).checkVisibility({ opacityProperty: true, visibilityProperty: true }))
        .map(el => `${(el as HTMLElement).dataset.sprite ?? ''} ${el.getAttribute('class') ?? ''}`));
    expect(marques.filter(m => COEUR.test(m)), 'aucun élément marqué cœur').toEqual([]);
    expect((await spritesScene(page)).map(normaliser).filter(s => COEUR.test(s)), 'scène : aucun cœur').toEqual([]);
}

async function jaugesHeros(page: Page): Promise<void> {
    const combat = page.locator('[data-ecran="combat"]');
    const jauges = combat.locator('[role="progressbar"][data-jauge="pv"][data-heros]');
    expect(await jauges.count(), 'au moins une jauge de PV de héros').toBeGreaterThan(0);
    const lues = await jauges.evaluateAll(els => els.map(el => {
        const h = el as HTMLElement;
        const nomPar = (h.getAttribute('aria-labelledby') ?? '').split(/\s+/).filter(Boolean).map(id => document.getElementById(id)?.textContent ?? '').join(' ');
        return { heros: h.dataset.heros ?? '', min: h.getAttribute('aria-valuemin'), max: Number(h.getAttribute('aria-valuemax')),
            now: Number(h.getAttribute('aria-valuenow')), nom: `${h.getAttribute('aria-label') ?? ''} ${nomPar}`,
            visible: h.checkVisibility({ opacityProperty: true, visibilityProperty: true }) };
    }));
    for (const j of lues) {
        expect(j.visible, `jauge ${j.heros} visible`).toBe(true);
        expect(j.min, `jauge ${j.heros} : aria-valuemin`).toBe('0');
        expect(Number.isInteger(j.max) && j.max > 0, `jauge ${j.heros} : aria-valuemax > 0`).toBe(true);
        expect(Number.isFinite(j.now) && j.now >= 0 && j.now <= j.max, `jauge ${j.heros} : 0 ≤ valeur ≤ max`).toBe(true);
        expect(j.nom, `jauge ${j.heros} : nom accessible`).toMatch(/PV/);
    }
    const heros = lues.map(j => j.heros);
    expect(new Set(heros).size, 'une jauge par héros').toBe(heros.length);
    const minis = (await spritesDom(page, '[data-ecran="combat"]')).filter(s => s.startsWith('mini-')).map(s => s.slice('mini-'.length));
    expect(minis.length, 'barres d\'équipe avec mini-portraits').toBeGreaterThan(0);
    expect(minis.filter(m => !heros.includes(m)), 'chaque mini-portrait a sa jauge de PV').toEqual([]);
}

test('combat : les PV des héros sont des jauges, jamais des cœurs', async ({ page }) => {
    await ouvrir(page, ecran('combat'));
    await jaugesHeros(page);
    await sansCoeur(page);
});

test('boss : jauges de PV des héros et barre de PV du Roncier en haut, sans cœur', async ({ page }) => {
    await ouvrir(page, ecran('boss'));
    await jaugesHeros(page);
    await sansCoeur(page);
    const combat = page.locator('[data-ecran="combat"]');
    const boss = combat.locator('[role="progressbar"][data-jauge="pv"][data-boss]');
    await expect(boss).toHaveCount(1);
    await expect(boss).toBeVisible();
    const nom = await boss.evaluate(el => `${el.getAttribute('aria-label') ?? ''} ${(el.getAttribute('aria-labelledby') ?? '').split(/\s+/).filter(Boolean).map(id => document.getElementById(id)?.textContent ?? '').join(' ')}`);
    expect(nom).toMatch(/Roncier/);
    const b = await boss.boundingBox();
    const c = await combat.boundingBox();
    expect(b && c, 'boîtes mesurables').toBeTruthy();
    if (b && c) expect(b.y + b.height / 2, 'barre du boss dans la moitié haute de l\'écran de combat').toBeLessThanOrEqual(c.y + c.height / 2);
});
