// Diagnostic du build pour la spécification de chargement Phaser.
import type Phaser from 'phaser';
import { atlases } from './sprites';

export interface AnimationChecks {
    atlasManquants: string[];
    animations: Record<string, { cadres: string[]; pivot: boolean }>;
}

export function verifierAnimations(scene: Phaser.Scene): AnimationChecks {
    const report: AnimationChecks = { atlasManquants: [], animations: {} };
    for (const { key, frames, tags, pivot } of atlases) {
        const texture = scene.textures.get(key);
        if (!scene.textures.exists(key) || Object.keys(frames).some(frame => !texture.has(frame))) {
            report.atlasManquants.push(key);
            continue;
        }
        for (const [tag, { frames }] of Object.entries(tags)) {
            const name = `${key}/${tag}`;
            const first = frames[0];
            if (!first) continue;
            const uniqueFrames = new Set(frames).size;
            const sprite = scene.add.sprite(0, 0, key, first).setVisible(false);
            const info = { cadres: [] as string[], pivot: true };
            report.animations[name] = info;
            const listen = (): void => {
                const id = sprite.frame.name;
                if (!info.cadres.includes(id)) info.cadres.push(id);
                info.pivot &&= sprite.originX === pivot.x && sprite.originY === pivot.y;
                if (info.cadres.length === uniqueFrames) {
                    sprite.off('animationupdate', listen);
                    queueMicrotask(() => { sprite.destroy(); });
                }
            };
            sprite.on('animationupdate', listen);
            sprite.play(name);
            if (sprite.anims.isPlaying) listen();
            else sprite.destroy();
        }
    }
    return report;
}
