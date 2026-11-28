// Diagnostic du build pour la spécification de chargement Phaser.
import type Phaser from 'phaser';
import village from '../../../assets/export/cartes/personnages-village.manifest.json';
import { PERSONNAGES_VILLAGE } from './village';
import { atlases } from './sprites';

export interface AnimationChecks {
    atlasManquants: string[];
    animations: Record<string, { cadres: string[]; pivot: boolean }>;
}

export function verifierAnimations(scene: Phaser.Scene): AnimationChecks {
    const report: AnimationChecks = { atlasManquants: [], animations: {} };
    const attendus = [
        ...atlases.filter(({ key }) => !key.startsWith('v2-')).map(({ key, frames }) => ({ key, cadres: Object.keys(frames) })),
        { key: PERSONNAGES_VILLAGE, cadres: village.cadres }
    ];
    for (const { key, cadres } of attendus) {
        if (!scene.textures.exists(key) || cadres.some(frame => !scene.textures.get(key).has(frame))) {
            report.atlasManquants.push(key);
        }
    }
    for (const { key } of scene.anims.toJSON().anims) {
        const animation = scene.anims.get(key);
        if (!animation) continue;
        const first = animation.frames[0];
        if (!first) continue;
        const uniqueFrames = new Set(animation.frames.map(frame => frame.frame)).size;
        const sprite = scene.add.sprite(0, 0, first.textureKey, first.textureFrame).setVisible(false);
        const info = { cadres: [] as string[], pivot: true };
        report.animations[key] = info;
        const listen = (): void => {
            const frame = sprite.frame;
            const id = `${frame.texture.key}/${frame.name}`;
            if (!info.cadres.includes(id)) info.cadres.push(id);
            const pivot = frame.texture.key === PERSONNAGES_VILLAGE ? village.pivot
                : atlases.find(atlas => atlas.key === frame.texture.key)?.pivot;
            info.pivot &&= pivot !== undefined && sprite.originX === pivot.x && sprite.originY === pivot.y;
            if (info.cadres.length === uniqueFrames) {
                sprite.off('animationupdate', listen);
                queueMicrotask(() => { sprite.destroy(); });
            }
        };
        sprite.on('animationupdate', listen);
        sprite.play(key);
        if (sprite.anims.isPlaying) listen();
        else sprite.destroy();
    }
    return report;
}
