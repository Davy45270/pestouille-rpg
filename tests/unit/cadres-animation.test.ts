import { describe, expect, it } from 'vitest';
import { cadresAnimation } from '../../packages/renderer-phaser/src/cadres-animation';

describe('cadres du sprite visible', () => {
    const sprite = {
        active: true,
        texture: { key: 'pestouille' },
        frame: { name: 'sprite-a' },
        anims: {
            isPlaying: true, isPaused: false,
            currentAnim: { frames: [
                { textureKey: 'pestouille', textureFrame: 'sprite-a' },
                { textureKey: 'pestouille', textureFrame: 'sprite-b' }
            ] }
        }
    };

    it('relève tous les cadres de l’animation en cours', () => {
        expect(cadresAnimation(sprite, [])).toEqual(['pestouille/sprite-a', 'pestouille/sprite-b']);
    });

    it.each([{ isPlaying: false }, { isPaused: true }])('relève seulement le cadre affiché si le sprite est figé (%j)', options => {
        expect(cadresAnimation({ ...sprite, anims: { ...sprite.anims, ...options } }, [])).toEqual(['pestouille/sprite-a']);
    });

    it('relève le cadre affiché sur un sprite visible dont les mises à jour sont suspendues', () => {
        expect(cadresAnimation({ ...sprite, active: false }, [])).toEqual(['pestouille/sprite-a']);
    });
});
