import sourcesVillage from './sources-village.json';

const sources = new Map(Object.entries(sourcesVillage).map(([local, source]) => [local, source.join('/')]));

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
            const source = sources.get(local);
            return source ? [local, source] : [local];
        }
        const decor = textureFrame === '__BASE' && sources.get(textureKey);
        if (decor) return [textureKey, decor];
        return images.includes(textureKey) ? [`redessine/${textureKey}`] : [];
    });
}
