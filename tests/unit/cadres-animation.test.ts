import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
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

    it('relève le seul cadre affiché en mode instantané, même pendant une animation', () => {
        expect(cadresAnimation(sprite, [], true)).toEqual(['pestouille/sprite-a']);
    });

    it.each([{ isPlaying: false }, { isPaused: true }])('relève seulement le cadre affiché si le sprite est figé (%j)', options => {
        expect(cadresAnimation({ ...sprite, anims: { ...sprite.anims, ...options } }, [])).toEqual(['pestouille/sprite-a']);
    });

    it('relève le cadre affiché sur un sprite visible dont les mises à jour sont suspendues', () => {
        expect(cadresAnimation({ ...sprite, active: false }, [])).toEqual(['pestouille/sprite-a']);
    });
});

describe('cadres relevés par la scène', () => {
    class SpriteTemoin {
        active = true;
        texture = { key: 'pestouille' };
        frame = { name: 'sprite-a' };
        anims = {
            isPlaying: true, isPaused: false,
            currentAnim: { frames: [
                { textureKey: 'pestouille', textureFrame: 'sprite-a' },
                { textureKey: 'pestouille', textureFrame: 'sprite-b' }
            ] }
        };

        constructor(readonly visible: boolean, readonly x: number) {}
        willRender() { return true; }
        getBounds() { return { left: this.x, right: this.x + 10, top: 0, bottom: 10 }; }
    }

    it.each([
        { visible: false, x: 0, cadres: [] },
        { visible: true, x: 200, cadres: [] },
        { visible: true, x: 0, cadres: ['pestouille/sprite-a', 'pestouille/sprite-b'] }
    ])('relève $cadres pour un sprite animé (visible=$visible, x=$x)', ({ visible, x, cadres }) => {
        const worldView = { left: 0, top: 0, right: 100, bottom: 100 };
        const scene = {
            cameras: { main: { worldView } },
            children: { list: [new SpriteTemoin(visible, x)] }
        };
        expect(GameView.prototype.visibleFrames.call(scene)).toEqual(cadres);
    });

    vi.doMock('phaser', () => ({
        default: {
            Scene: Object,
            GameObjects: { Sprite: SpriteTemoin },
            Geom: { Intersects: { RectangleToRectangle: (a: Boite, b: Boite) =>
                a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top } }
        }
    }));
    interface Boite { left: number; right: number; top: number; bottom: number }
    let GameView: typeof import('../../packages/renderer-phaser/src/view').GameView;
    beforeAll(async () => {
        ({ GameView } = await import('../../packages/renderer-phaser/src/view'));
    });
    afterAll(() => { vi.doUnmock('phaser'); });
});
