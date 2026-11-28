import { PERSONNAGES_VILLAGE } from './village';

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

export function cadresAnimation(sprite: SpriteAnime, images: readonly string[]): string[] {
    const { anims, texture, frame } = sprite;
    const cadres = sprite.active && anims.isPlaying && !anims.isPaused && anims.currentAnim
        ? anims.currentAnim.frames : [{ textureKey: texture.key, textureFrame: frame.name }];
    return cadres.flatMap(({ textureKey, textureFrame }) => {
        if (textureKey === PERSONNAGES_VILLAGE && typeof textureFrame === 'string') {
            if (textureFrame === 'eglantine') return ['redessine/eglantine-terrain'];
            if (textureFrame.includes('/')) return [textureFrame];
        }
        if (typeof textureFrame === 'string' && textureFrame.startsWith('sprite-')) return [`${textureKey}/${textureFrame}`];
        return images.includes(textureKey) ? [`redessine/${textureKey}`] : [];
    });
}
