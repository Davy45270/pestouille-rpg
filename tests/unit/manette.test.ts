import { expect, it, vi } from 'vitest';
import { brancherManette } from '../../apps/web/manette';

it('le stick gauche avance d’une case par front et ignore la zone morte', () => {
    const fenetre = new EventTarget();
    vi.stubGlobal('window', fenetre);
    const frames: FrameRequestCallback[] = [];
    const axes = [0, 0];
    const move = vi.fn(() => true);
    vi.stubGlobal('requestAnimationFrame', (callback: FrameRequestCallback) => frames.push(callback));
    vi.stubGlobal('navigator', { getGamepads: () => [{ mapping: 'standard', axes, buttons: [] }] });
    const poll = () => frames.shift()?.(0);
    try {
        brancherManette(move);
        fenetre.dispatchEvent(new Event('gamepadconnected'));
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

it('ne scrute que pendant une connexion, sans doubler la boucle', () => {
    const fenetre = new EventTarget();
    const frames: FrameRequestCallback[] = [];
    const pads = [{ mapping: 'standard', axes: [], buttons: [] }];
    const getGamepads = vi.fn(() => pads);
    vi.stubGlobal('window', fenetre);
    vi.stubGlobal('navigator', { getGamepads });
    vi.stubGlobal('requestAnimationFrame', (cb: FrameRequestCallback) => frames.push(cb));
    try {
        brancherManette(() => true);
        expect(frames).toHaveLength(0);
        fenetre.dispatchEvent(new Event('gamepadconnected'));
        fenetre.dispatchEvent(new Event('gamepadconnected'));
        expect(frames).toHaveLength(1);
        frames.shift()!(0);
        expect(getGamepads).toHaveBeenCalledOnce();
        pads.pop();
        fenetre.dispatchEvent(new Event('gamepaddisconnected'));
        frames.shift()?.(1);
        expect(frames).toHaveLength(0);
        fenetre.dispatchEvent(new Event('gamepadconnected'));
        expect(frames).toHaveLength(1);
    } finally {
        vi.unstubAllGlobals();
    }
});

it('A fait défiler les trois difficultés une seule fois par appui', () => {
    class Select extends EventTarget {
        name = 'difficulte';
        selectedIndex = 1;
        options = ['discovery', 'story', 'tactical'];
    }
    const choix = new Select();
    const changer = vi.fn();
    choix.addEventListener('change', changer);
    const fenetre = new EventTarget();
    const frames: FrameRequestCallback[] = [];
    const bouton = { pressed: false };
    vi.stubGlobal('HTMLButtonElement', Event);
    vi.stubGlobal('HTMLSelectElement', Select);
    vi.stubGlobal('document', { activeElement: choix });
    vi.stubGlobal('window', fenetre);
    vi.stubGlobal('navigator', { getGamepads: () => [{ mapping: 'standard', axes: [], buttons: [bouton] }] });
    vi.stubGlobal('requestAnimationFrame', (cb: FrameRequestCallback) => frames.push(cb));
    try {
        brancherManette(() => false);
        fenetre.dispatchEvent(new Event('gamepadconnected'));
        for (const attendu of ['tactical', 'discovery', 'story']) {
            bouton.pressed = true;
            frames.shift()!(0);
            frames.shift()!(0);
            expect(choix.options[choix.selectedIndex]).toBe(attendu);
            bouton.pressed = false;
            frames.shift()!(0);
        }
        expect(changer).toHaveBeenCalledTimes(3);
    } finally { vi.unstubAllGlobals(); }
});
