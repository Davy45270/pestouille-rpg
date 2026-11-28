import type { Page } from '@playwright/test';
import type { BoiteSprite, CrochetTest } from './ecrans-outils';

type Rendu = NonNullable<ReturnType<CrochetTest['boites']>>;

interface Releve {
    rendu: Rendu;
    canevas: BoiteSprite;
}

export function releverSprites(enVol = false): Releve | null {
    const rendu = window.__PESTOUILLE_RPG_TEST__?.boites();
    const canevas = document.querySelector('#scene canvas')?.getBoundingClientRect();
    if (!rendu || !canevas || (enVol && !rendu.projectiles?.length)) return null;
    const { x, y, width, height } = canevas;
    return { rendu, canevas: { x, y, width, height } };
}

export async function mesurerOpacite(page: Page, releve: Releve) {
    return page.evaluate(async ({ rendu: { width, height, units }, canevas: dom }) => {
        const projeter = ({ x, y, width: w, height: h }: BoiteSprite) => ({
            x: dom.x + x * dom.width / width, y: dom.y + y * dom.height / height,
            width: w * dom.width / width, height: h * dom.height / height
        });
        return Promise.all(units.map(async sprite => {
            const cadre = projeter(sprite.affiche ?? sprite);
            const slot = projeter(sprite);
            const url = new URL('assets/', location.href);
            const image = new Image();
            const village = sprite.atlas === 'personnages-village';
            const atlasPath = village ? `cartes/${sprite.atlas}` : sprite.atlas;
            image.src = new URL(`${atlasPath}.${village ? 'png' : 'webp'}`, url).href;
            const [, atlas] = await Promise.all([
                image.decode(),
                fetch(new URL(`${atlasPath}.json`, url)).then(res => res.json() as Promise<{
                    frames: Record<string, { frame: { x: number; y: number; w: number; h: number } }>
                }>)
            ]);
            const { x, y, w, h } = atlas.frames[sprite.cadre]!.frame;
            const canvas = document.createElement('canvas');
            canvas.width = w;
            canvas.height = h;
            const ctx = canvas.getContext('2d', { willReadFrequently: true })!;
            ctx.drawImage(image, x, y, w, h, 0, 0, w, h);
            const { data } = ctx.getImageData(0, 0, w, h);
            let gauche = w, haut = h, droite = 0, bas = 0;
            for (let ligne = 0; ligne < h; ligne++) {
                for (let colonne = 0; colonne < w; colonne++) {
                    if (data[(ligne * w + colonne) * 4 + 3]! < 128) continue;
                    const cx = sprite.miroir ? w - 1 - colonne : colonne;
                    gauche = Math.min(gauche, cx);
                    droite = Math.max(droite, cx + 1);
                    haut = Math.min(haut, ligne);
                    bas = ligne + 1;
                }
            }
            if (bas === 0) throw new Error(`Cadre vide : ${sprite.atlas}/${sprite.cadre}`);
            return {
                id: sprite.id, atlas: sprite.atlas, cadre: sprite.cadre, slot,
                x: cadre.x + gauche * cadre.width / w,
                y: cadre.y + haut * cadre.height / h,
                width: (droite - gauche) * cadre.width / w,
                height: (bas - haut) * cadre.height / h,
                pixelsAtlas: bas - haut
            };
        }));
    }, releve);
}
