// Diagnostic du build pour la spécification de chargement Phaser.
import type Phaser from 'phaser';
import { PERSONNAGES_VILLAGE } from './village';
import { atlases } from './sprites';

export interface AnimationChecks {
    atlasManquants: string[];
    animations: Record<string, { cadres: string[]; pivot: boolean }>;
}

export function verifierAnimations(scene: Phaser.Scene): AnimationChecks {
    const report: AnimationChecks = { atlasManquants: [], animations: {} };
    for (const { key, frames, tags, pivot } of atlases) {
        if (key.startsWith('v2-') && !key.startsWith('v2-pnj-')) continue;
        const village = key.startsWith('v2-pnj-');
        const atlas = village ? PERSONNAGES_VILLAGE : key;
        const nomCadre = (cadre: string): string => village ? `${key}/${cadre}` : cadre;
        const texture = scene.textures.get(atlas);
        if (!scene.textures.exists(atlas) || Object.keys(frames).some(frame => !texture.has(nomCadre(frame)))) {
            report.atlasManquants.push(key);
            continue;
        }
        for (const [tag, { frames }] of Object.entries(tags)) {
            const name = `${key}/${tag}`;
            const first = frames[0];
            if (!first) continue;
            const uniqueFrames = new Set(frames).size;
            const sprite = scene.add.sprite(0, 0, atlas, nomCadre(first)).setVisible(false);
            const info = { cadres: [] as string[], pivot: true };
            report.animations[name] = info;
            const listen = (): void => {
                const id = village ? sprite.frame.name.slice(key.length + 1) : sprite.frame.name;
                if (!info.cadres.includes(id)) info.cadres.push(id);
                info.pivot &&= sprite.originX === (village ? .5 : pivot.x) && sprite.originY === (village ? 1 : pivot.y);
                if (info.cadres.length === uniqueFrames) {
                    sprite.off('animationupdate', listen);
                    queueMicrotask(() => { sprite.destroy(); });
                }
            };
            sprite.on('animationupdate', listen);
            sprite.play(village ? `village/${name}` : name);
            if (sprite.anims.isPlaying) listen();
            else sprite.destroy();
        }
    }
    return report;
}
