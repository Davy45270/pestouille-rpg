// Accessibilité de chaque écran de contrôle, dans les deux projets (clavier 1280×900, tactile 390×844) :
// axe-core, contraste ≥ 4,5:1, cibles ≥ 44 px, navigation complète au clavier avec focus visible, et texte ≥ 16 px
// en 390×844.
//
// CONTRAT EXIGÉ
// - axe-core (règles WCAG 2.0/2.1/2.2 A et AA) : aucune violation d'impact « serious » ou « critical ».
// - Contraste : tout texte HTML visible et actif (hors `:disabled` / `aria-disabled="true"`) a un contraste
//   ≥ 4,5:1 avec ce qui est réellement peint dessous, quelle que soit sa taille. Mesure sur l'image rendue :
//   capture avec le texte rendu transparent, puis ratio entre la couleur du texte et les 5e et 95e centiles de
//   luminance du fond sous le texte (le pire des deux). Un texte posé sur une image ou sur la scène doit donc
//   avoir un fond assez uni et contrasté sous lui.
// - Cibles : tout élément interactif HTML visible et actif mesure au moins 44 × 44 px CSS. Les commandes sont des
//   éléments HTML (pas des zones cliquables du canevas).
// - Clavier : Tab atteint tous les éléments interactifs visibles et actifs, ne s'arrête jamais sur un élément
//   invisible, et l'élément focalisé change d'aspect (contour non nul et non transparent, ou ombre, bordure ou
//   fond différents de l'état sans focus).
// - Texte ≥ 16 px en 390×844 : tout texte HTML visible (taille calculée et taille rendue après transformations),
//   et tout texte de la scène Phaser rendu : `taille` du crochet `textes()` × largeur CSS du canevas
//   ÷ `largeurLogique` (voir ecrans-outils.ts).
import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { ECRANS, feuilleE2e, ouvrir } from './ecrans-outils';

const INTERACTIFS = 'button, a[href], input:not([type="hidden"]), select, textarea, summary, [role="button"], [role="link"], '
    + '[role="menuitem"], [role="tab"], [role="checkbox"], [role="radio"], [role="switch"], [role="option"], [tabindex]:not([tabindex="-1"])';

interface Texte { i: number; texte: string; fg: [number, number, number, number]; x: number; y: number; w: number; h: number; fixe: boolean }

/** Marque les textes HTML visibles et actifs (`data-e2e-texte`), rend leur couleur et leur boîte visible (coordonnées document). */
async function textesVisibles(page: Page): Promise<Texte[]> {
    return page.evaluate(() => {
        const cv = document.createElement('canvas');
        cv.width = cv.height = 1;
        const ctx = cv.getContext('2d', { willReadFrequently: true }) as CanvasRenderingContext2D;
        const rgba = (c: string): [number, number, number, number] => {
            ctx.clearRect(0, 0, 1, 1); ctx.fillStyle = '#000'; ctx.fillStyle = c; ctx.fillRect(0, 0, 1, 1);
            const d = ctx.getImageData(0, 0, 1, 1).data;
            return [d[0] ?? 0, d[1] ?? 0, d[2] ?? 0, (d[3] ?? 255) / 255];
        };
        const out: Texte[] = [];
        let i = 0;
        for (const el of Array.from(document.querySelectorAll<HTMLElement>('body *'))) {
            if (['SCRIPT', 'STYLE', 'NOSCRIPT', 'TEMPLATE', 'CANVAS'].includes(el.tagName)) continue;
            const noeuds = Array.from(el.childNodes).filter(n => n.nodeType === Node.TEXT_NODE && (n.textContent ?? '').trim() !== '');
            if (noeuds.length === 0) continue;
            if (!el.checkVisibility({ opacityProperty: true, visibilityProperty: true })) continue;
            if (el.closest(':disabled, [aria-disabled="true"]')) continue;
            let g = Infinity, h = Infinity, d = -Infinity, b = -Infinity;
            for (const n of noeuds) {
                const r = document.createRange(); r.selectNodeContents(n);
                for (const q of Array.from(r.getClientRects())) { g = Math.min(g, q.left); h = Math.min(h, q.top); d = Math.max(d, q.right); b = Math.max(b, q.bottom); }
            }
            let fixe = false;
            for (let a: HTMLElement | null = el; a; a = a.parentElement) {
                const cs = getComputedStyle(a);
                if (cs.position === 'fixed') fixe = true;
                if (a !== el && (cs.overflowX !== 'visible' || cs.overflowY !== 'visible')) {
                    const c = a.getBoundingClientRect();
                    g = Math.max(g, c.left); h = Math.max(h, c.top); d = Math.min(d, c.right); b = Math.min(b, c.bottom);
                }
            }
            if (d - g < 2 || b - h < 2) continue; // masqué par un ancêtre qui découpe, ou texte pour lecteur d'écran seul
            el.dataset.e2eTexte = String(i);
            out.push({ i: i++, texte: el.textContent.trim().slice(0, 60), fg: rgba(getComputedStyle(el).color),
                x: g + (fixe ? 0 : scrollX), y: h + (fixe ? 0 : scrollY), w: d - g, h: b - h, fixe });
        }
        return out;
    });
}

/** Ratios de contraste mesurés sur une capture (texte transparent) pour des boîtes en coordonnées viewport. */
async function mesurer(page: Page, png: Buffer, boites: { i: number; x: number; y: number; w: number; h: number; fg: [number, number, number, number] }[]): Promise<Record<number, number>> {
    return page.evaluate(async ({ b64, boites: bs }) => {
        const img = new Image();
        img.src = `data:image/png;base64,${b64}`;
        await img.decode();
        const cv = document.createElement('canvas');
        cv.width = img.naturalWidth; cv.height = img.naturalHeight;
        const ctx = cv.getContext('2d', { willReadFrequently: true }) as CanvasRenderingContext2D;
        ctx.drawImage(img, 0, 0);
        const lin = (c: number): number => { const s = c / 255; return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4; };
        const lum = (r: number, g: number, b: number): number => 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
        const res: Record<number, number> = {};
        for (const q of bs) {
            const x = Math.max(0, Math.floor(q.x)), y = Math.max(0, Math.floor(q.y));
            const w = Math.min(cv.width - x, Math.ceil(q.w)), h = Math.min(cv.height - y, Math.ceil(q.h));
            if (w <= 0 || h <= 0) continue;
            const d = ctx.getImageData(x, y, w, h).data;
            const px: { l: number; r: number; g: number; b: number }[] = [];
            for (let k = 0; k < d.length; k += 4) px.push({ l: lum(d[k] ?? 0, d[k + 1] ?? 0, d[k + 2] ?? 0), r: d[k] ?? 0, g: d[k + 1] ?? 0, b: d[k + 2] ?? 0 });
            px.sort((a, c) => a.l - c.l);
            const pick = (p: number): { l: number; r: number; g: number; b: number } => px[Math.min(px.length - 1, Math.floor(p * px.length))] ?? { l: 0, r: 0, g: 0, b: 0 };
            const mediane = pick(0.5);
            const [fr, fg, fb, fa] = q.fg;
            // Couleur du texte composée sur le fond médian (texte semi-transparent).
            const lf = lum(fr * fa + mediane.r * (1 - fa), fg * fa + mediane.g * (1 - fa), fb * fa + mediane.b * (1 - fa));
            const ratio = (a: number, c: number): number => (Math.max(a, c) + 0.05) / (Math.min(a, c) + 0.05);
            res[q.i] = Math.min(ratio(lf, pick(0.05).l), ratio(lf, pick(0.95).l));
        }
        return res;
    }, { b64: png.toString('base64'), boites });
}

async function contrastes(page: Page): Promise<{ texte: string; ratio: number }[]> {
    await page.evaluate(() => { scrollTo(0, 0); });
    const tous = await textesVisibles(page);
    const retirer = await feuilleE2e(page, '[data-e2e-texte],[data-e2e-texte] *{color:transparent !important;text-shadow:none !important;'
        + '-webkit-text-stroke:0 !important;text-decoration-color:transparent !important;caret-color:transparent !important}');
    const vue = page.viewportSize() ?? { width: 0, height: 0 };
    const resultats: Record<number, number> = {};
    let restants = tous.filter(t => !t.fixe || t.y + t.h <= vue.height);
    for (let tour = 0; restants.length > 0 && tour < 50; tour++) {
        const defilables = restants.filter(t => !t.fixe).map(t => t.y);
        const cible = tour === 0 || defilables.length === 0 ? 0 : Math.max(0, Math.min(...defilables) - 8);
        const defile = await page.evaluate(y => { scrollTo(0, y); return scrollY; }, cible);
        const png = await page.screenshot({ scale: 'css', animations: 'disabled' });
        const dedans = restants.filter(t => {
            const y = t.fixe ? t.y : t.y - defile;
            return y >= 0 && y + t.h <= vue.height;
        });
        const boites = (dedans.length > 0 ? dedans : restants.slice(0, 1)).map(t => ({ ...t, y: t.fixe ? t.y : t.y - defile }));
        Object.assign(resultats, await mesurer(page, png, boites));
        const faits = new Set(boites.map(b => b.i));
        restants = restants.filter(t => !faits.has(t.i));
    }
    await retirer();
    await page.evaluate(() => { scrollTo(0, 0); });
    return tous.filter(t => t.i in resultats).map(t => ({ texte: t.texte, ratio: Math.round((resultats[t.i] ?? 0) * 100) / 100 }));
}

for (const e of ECRANS) {
    test.describe(`accessibilité — ${e.id}`, () => {
        test(`[E876] axe-core : aucune violation sérieuse ou critique (${e.id})`, async ({ page }) => {
            await ouvrir(page, e);
            const r = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']).analyze();
            const graves = r.violations.filter(v => v.impact === 'serious' || v.impact === 'critical')
                .map(v => `${v.id} (${v.impact}) : ${v.nodes.map(n => n.target.join(' ')).slice(0, 5).join(' | ')}`);
            expect(graves).toEqual([]);
        });

        test(`contraste du texte ≥ 4,5:1 (${e.id})`, async ({ page }) => {
            await ouvrir(page, e);
            const mesures = await contrastes(page);
            expect(mesures.length, 'au moins un texte HTML mesuré').toBeGreaterThan(0);
            expect(mesures.filter(m => m.ratio < 4.5)).toEqual([]);
        });

        test(`cibles interactives ≥ 44 px (${e.id})`, async ({ page }) => {
            await ouvrir(page, e);
            const petites = await page.locator(INTERACTIFS).evaluateAll(els => els
                .filter(el => (el as HTMLElement).checkVisibility({ opacityProperty: true, visibilityProperty: true }) && !el.matches(':disabled, [aria-disabled="true"]'))
                .map(el => { const r = el.getBoundingClientRect(); return { cible: `${el.tagName} « ${el.textContent.trim().slice(0, 30)} »`, w: Math.round(r.width), h: Math.round(r.height) }; })
                .filter(c => c.w < 44 || c.h < 44));
            expect(petites).toEqual([]);
        });

        test(`[E526] navigation complète au clavier, focus visible (${e.id})`, async ({ page }) => {
            await ouvrir(page, e);
            const attendus = await page.locator(INTERACTIFS).evaluateAll(els => {
                const vis = els.filter(el => (el as HTMLElement).checkVisibility({ opacityProperty: true, visibilityProperty: true }) && !el.matches(':disabled, [aria-disabled="true"]'));
                vis.forEach((el, i) => { (el as HTMLElement).dataset.e2eFocus = String(i); });
                return vis.length;
            });
            expect(attendus, 'au moins une commande au clavier sur l\'écran').toBeGreaterThan(0);
            const atteints = new Map<string, Record<string, string>>();
            const invisibles: string[] = [];
            await page.evaluate(() => { (document.activeElement as HTMLElement | null)?.blur(); });
            for (let k = 0; k < attendus + 3; k++) {
                await page.keyboard.press('Tab');
                const f = await page.evaluate(() => {
                    const a = document.activeElement as HTMLElement | null;
                    if (!a || a === document.body) return null;
                    const cs = getComputedStyle(a);
                    return { id: a.dataset.e2eFocus ?? null, nom: `${a.tagName} « ${a.textContent.trim().slice(0, 30)} »`,
                        visible: a.checkVisibility({ opacityProperty: true, visibilityProperty: true }),
                        style: { outlineStyle: cs.outlineStyle, outlineWidth: cs.outlineWidth, outlineColor: cs.outlineColor, boxShadow: cs.boxShadow,
                            borderColor: cs.borderColor, backgroundColor: cs.backgroundColor } };
                });
                if (!f) continue;
                if (!f.visible) invisibles.push(f.nom);
                if (f.id !== null && !atteints.has(f.id)) atteints.set(f.id, f.style);
            }
            expect(invisibles, 'Tab ne s\'arrête sur aucun élément invisible').toEqual([]);
            const manquants = await page.locator('[data-e2e-focus]').evaluateAll((els, ids) => els
                .filter(el => !ids.includes((el as HTMLElement).dataset.e2eFocus ?? ''))
                .map(el => `${el.tagName} « ${el.textContent.trim().slice(0, 30)} »`), [...atteints.keys()]);
            expect(manquants, 'tous les éléments interactifs atteints au clavier').toEqual([]);
            await page.evaluate(() => { (document.activeElement as HTMLElement | null)?.blur(); });
            const sansFocus = await page.locator('[data-e2e-focus]').evaluateAll(els => Object.fromEntries(els.map(el => {
                const cs = getComputedStyle(el);
                return [(el as HTMLElement).dataset.e2eFocus ?? '', { outlineStyle: cs.outlineStyle, outlineWidth: cs.outlineWidth, outlineColor: cs.outlineColor,
                    boxShadow: cs.boxShadow, borderColor: cs.borderColor, backgroundColor: cs.backgroundColor }];
            })) as Record<string, Record<string, string>>);
            const transparent = (c: string): boolean => c === 'transparent' || /rgba\([^)]*,\s*0\)$/.test(c);
            const sansIndicateur = [...atteints.entries()].filter(([id, f]) => {
                const n = sansFocus[id] ?? {};
                const contour = f.outlineStyle !== 'none' && parseFloat(f.outlineWidth ?? '0') > 0 && !transparent(f.outlineColor ?? '');
                const autre = f.boxShadow !== n.boxShadow || f.borderColor !== n.borderColor || f.backgroundColor !== n.backgroundColor;
                return !contour && !autre;
            }).map(([id]) => id);
            expect(sansIndicateur, 'chaque élément focalisé a un indicateur de focus visible').toEqual([]);
        });

        test(`texte ≥ 16 px en 390×844 (${e.id})`, async ({ page }, info) => {
            test.skip(info.project.name !== 'tactile', 'mesure téléphone : projet tactile (390×844)');
            expect(page.viewportSize()).toEqual({ width: 390, height: 844 });
            await ouvrir(page, e);
            const petits = await page.evaluate(() => Array.from(document.querySelectorAll<HTMLElement>('body *'))
                .filter(el => !['SCRIPT', 'STYLE', 'NOSCRIPT', 'TEMPLATE', 'CANVAS'].includes(el.tagName))
                .filter(el => Array.from(el.childNodes).some(n => n.nodeType === Node.TEXT_NODE && (n.textContent ?? '').trim() !== ''))
                .filter(el => el.checkVisibility({ opacityProperty: true, visibilityProperty: true }))
                .map(el => {
                    const r = el.getBoundingClientRect();
                    // Échelle des transformations par deux boîtes non arrondies (getBoundingClientRect) : une sonde de 100 px
                    // posée dans l'élément, rapportée à la même sonde posée à la racine. `offsetWidth`, arrondi à l'entier,
                    // ferait lire 15,9 px pour un texte de 16 px dans une boîte de 76,72 px.
                    const sonde = (parent: Element): number => {
                        const s = document.createElement('span');
                        for (const [k, v] of Object.entries({ position: 'absolute', display: 'block', width: '100px', height: '0', margin: '0',
                            padding: '0', border: '0', 'min-width': '0', 'max-width': 'none', visibility: 'hidden' })) s.style.setProperty(k, v, 'important');
                        parent.append(s);
                        const w = s.getBoundingClientRect().width;
                        s.remove();
                        return w;
                    };
                    const reference = sonde(document.documentElement);
                    const dedans = sonde(el); // 0 si l'élément ne rend pas d'enfant (option d'un select) : pas de transformation lisible
                    const echelle = reference > 0 && dedans > 0 ? dedans / reference : 1;
                    const t = parseFloat(getComputedStyle(el).fontSize);
                    return { texte: el.textContent.trim().slice(0, 40), calculee: t, rendue: Math.round(t * echelle * 10) / 10, w: r.width, h: r.height };
                })
                .filter(m => m.w >= 2 && m.h >= 2 && (m.calculee < 16 || m.rendue < 16)));
            expect(petits, 'texte HTML ≥ 16 px').toEqual([]);
            const scene = await page.evaluate(() => {
                const c = window.__PESTOUILLE_RPG_TEST__;
                const canevas = document.querySelector('canvas');
                if (!c || !canevas) return null;
                const k = canevas.getBoundingClientRect().width / c.largeurLogique;
                return c.textes().map(t => ({ texte: t.texte.slice(0, 40), rendue: Math.round(t.taille * k * 10) / 10 }));
            });
            expect(scene, 'crochet window.__PESTOUILLE_RPG_TEST__.textes() et canevas présents').not.toBeNull();
            expect((scene ?? []).filter(t => t.rendue < 16), 'texte de la scène ≥ 16 px rendus').toEqual([]);
        });
    });
}
