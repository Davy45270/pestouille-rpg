import type { Dir } from '@pestouille/engine';

export function brancherManette(move: (dir: Dir) => boolean): void {
    if (typeof navigator.getGamepads !== 'function') return;
    const lire = () => navigator.getGamepads().find(g => g?.mapping === 'standard');
    let active = false;
    let previous = new Set<number>();
    let previousStick: Dir | undefined;
    const poll = (): void => {
        let pad: Gamepad | null | undefined;
        try { pad = lire(); }
        catch { requestAnimationFrame(poll); return; }
        if (!pad) {
            active = false;
            previous.clear();
            previousStick = undefined;
            return;
        }
        const pressed = new Set([0, 12, 13, 14, 15].filter(i => pad.buttons[i]?.pressed));
        const direction = [12, 13, 14, 15].find(i => pressed.has(i) && !previous.has(i));
        if (direction !== undefined) {
            const scope = document.querySelector('dialog[open]') ?? document;
            const all = Array.from(scope.querySelectorAll<HTMLElement>('button:not(:disabled), select, input:not(:disabled), a[href]'))
                .filter(el => el.checkVisibility());
            const index = all.findIndex(el => el === document.activeElement);
            const offset = direction === 12 || direction === 14 ? -1 : 1;
            const next = index < 0 ? 0 : (index + offset + all.length) % all.length;
            all[next]?.focus();
        }
        if (pressed.has(0) && !previous.has(0)) {
            const cible = document.activeElement;
            if (cible instanceof HTMLButtonElement) cible.click();
            else if (cible instanceof HTMLSelectElement && cible.name === 'difficulte') {
                cible.selectedIndex = (cible.selectedIndex + 1) % cible.options.length;
                cible.dispatchEvent(new Event('change', { bubbles: true }));
            }
        }
        const x = pad.axes[0] ?? 0, y = pad.axes[1] ?? 0;
        const stick = Math.abs(x) > Math.abs(y) && Math.abs(x) > 0.55 ? (x < 0 ? 'left' : 'right')
            : Math.abs(y) > 0.55 ? (y < 0 ? 'up' : 'down') : undefined;
        if (stick && stick !== previousStick) move(stick);
        previousStick = stick;
        previous = pressed;
        requestAnimationFrame(poll);
    };
    const demarrer = (): void => {
        if (active) return;
        active = true;
        requestAnimationFrame(poll);
    };
    window.addEventListener('gamepadconnected', demarrer);
    try { if (lire()) demarrer(); }
    catch { demarrer(); }
}
