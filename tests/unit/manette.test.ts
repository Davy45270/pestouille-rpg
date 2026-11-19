import { expect, it, vi } from 'vitest';
import { brancherManette } from '../../apps/web/manette';

it('le stick gauche avance d’une case par front et ignore la zone morte', () => {
    const frames: FrameRequestCallback[] = [];
    const axes = [0, 0];
    const move = vi.fn(() => true);
    vi.stubGlobal('requestAnimationFrame', (callback: FrameRequestCallback) => frames.push(callback));
    vi.stubGlobal('navigator', { getGamepads: () => [{ mapping: 'standard', axes, buttons: [] }] });
    const poll = () => frames.shift()?.(0);
    try {
        brancherManette(move);
        axes[0] = 0.4; poll();
        expect(move).not.toHaveBeenCalled();
        axes[0] = 0.9; poll(); poll();
        expect(move.mock.calls).toEqual([['right']]);
        axes[0] = 0; poll();
        axes[1] = -0.9; poll(); poll();
        expect(move.mock.calls).toEqual([['right'], ['up']]);
    } finally {
        vi.unstubAllGlobals();
    }
});
