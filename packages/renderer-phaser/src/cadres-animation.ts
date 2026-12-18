import sources from './sources-village.json';
import { animationsHabitant, cadrePersonnageVillage, PERSONNAGES_VILLAGE } from './village';

const decors = new Map(Object.entries(sources.decors).map(([nom, atlas]) => [`village/${nom}`, `${atlas}/sprite-${nom}`]));
const personnages = new Map<string, string>();
for (const [atlas, noms] of Object.entries(sources.heros)) {
    for (const nom of noms) personnages.set(cadrePersonnageVillage(nom, atlas), `${atlas}/sprite-${nom}`);
}
for (const atlas of Object.keys(sources.pnj)) {
    for (const { frames } of Object.values(animationsHabitant(atlas)!)) {
        for (const frame of frames) personnages.set(cadrePersonnageVillage(frame, atlas), `${atlas}/${frame}`);
    }
}
export const cadresVillage = [...personnages.keys(), ...sources.fixes];
personnages.set('sprite-eglantine-terrain', 'redessine/eglantine-terrain');

interface Cadre {
    readonly textureKey: string;
    readonly textureFrame: string | number;
}

interface SpriteAnime {
    readonly active: boolean;
    readonly texture: { readonly key: string };
    readonly frame: { readonly name: string };
    readonly anims: {
        readonly isPlaying: boolean;
        readonly isPaused: boolean;
        readonly currentAnim: { readonly frames: readonly Cadre[] } | null;
    };
}

export function cadresAnimation(sprite: SpriteAnime, images: readonly string[], instantane = false): string[] {
    const { anims, texture, frame } = sprite;
    const cadres = !instantane && sprite.active && anims.isPlaying && !anims.isPaused && anims.currentAnim
        ? anims.currentAnim.frames : [{ textureKey: texture.key, textureFrame: frame.name }];
    return cadres.flatMap(({ textureKey, textureFrame }) => {
        if (typeof textureFrame === 'string' && textureFrame.startsWith('sprite-')) {
            const local = `${textureKey}/${textureFrame}`;
            const source = textureKey === PERSONNAGES_VILLAGE && personnages.get(textureFrame);
            return source ? [local, source] : [local];
        }
        const decor = textureFrame === '__BASE' && decors.get(textureKey);
        if (decor) return [textureKey, decor];
        return images.includes(textureKey) ? [`redessine/${textureKey}`] : [];
    });
}
