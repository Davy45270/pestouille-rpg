import type Phaser from 'phaser';
import type { atlases } from './sprites';

interface ProfilCadre {
    hauteur: number;
    bas: number;
    largeurCentree: number;
}

// Le souffle latéral de référence occupe 58 lignes sur 64 (Borin 59, Nox 54).
const partVisible = 58 / 64;

export function profilsPestouille(textures: Phaser.Textures.TextureManager, atlas: typeof atlases[number]) {
    const noms = new Set(Object.entries(atlas.tags)
        .filter(([tag]) => tag.startsWith('pestouille/'))
        .flatMap(([, animation]) => animation.frames));
    const profils = new Map<string, ProfilCadre>();
    if (!noms.size || !textures.exists(atlas.key)) return profils;
    const image = textures.get(atlas.key).getSourceImage();
    if (!(image instanceof HTMLImageElement)) throw new Error(`Image d’atlas indisponible : ${atlas.key}`);
    const canvas = document.createElement('canvas');
    canvas.width = atlas.meta.size.w;
    canvas.height = atlas.meta.size.h;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    if (!ctx) throw new Error('Lecture alpha des cadres de Pestouille indisponible');
    ctx.drawImage(image, 0, 0);
    for (const nom of noms) {
        const { x, y, w, h } = atlas.frames[nom]!.frame;
        const { data } = ctx.getImageData(x, y, w, h);
        let minX = w, maxX = 0, haut = h, bas = 0;
        for (let ligne = 0; ligne < h; ligne++) {
            for (let colonne = 0; colonne < w; colonne++) {
                const alpha = data[(ligne * w + colonne) * 4 + 3]!;
                if (alpha > 0) {
                    minX = Math.min(minX, colonne);
                    maxX = Math.max(maxX, colonne + 1);
                }
                if (alpha >= 128) {
                    haut = Math.min(haut, ligne);
                    bas = ligne + 1;
                }
            }
        }
        if (bas > haut) profils.set(nom, { hauteur: bas - haut, bas, largeurCentree: 2 * Math.max(w / 2 - minX, maxX - w / 2) });
    }
    return profils;
}

export function ajusterPestouille(sprite: Phaser.GameObjects.Sprite, taille: number, profil: ProfilCadre, maximum = Infinity): void {
    const verticale = Math.min(maximum, taille * partVisible / profil.hauteur);
    // Conserver les proportions tant que le dessin, franges comprises, tient entre les voisins.
    const horizontale = Math.min(verticale, taille / profil.largeurCentree);
    sprite.setOrigin(.5, profil.bas / sprite.frame.realHeight).setScale(horizontale, verticale);
}
