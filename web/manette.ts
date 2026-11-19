export function brancherManette(): void {
    let previous = new Set<number>();
    const poll = (): void => {
        let pad: Gamepad | null | undefined;
        try { pad = navigator.getGamepads().find(g => g?.mapping === 'standard'); }
        catch { return; }
        const pressed = new Set([0, 12, 13, 14, 15].filter(i => pad?.buttons[i]?.pressed));
        const direction = [12, 13, 14, 15].find(i => pressed.has(i) && !previous.has(i));
        if (direction !== undefined) {
            const all = Array.from(document.querySelectorAll<HTMLElement>('button:not(:disabled), select, input:not(:disabled), a[href]'))
                .filter(el => el.checkVisibility());
            const index = all.findIndex(el => el === document.activeElement);
            const offset = direction === 12 || direction === 14 ? -1 : 1;
            const next = index < 0 ? 0 : (index + offset + all.length) % all.length;
            all[next]?.focus();
        }
        if (pressed.has(0) && !previous.has(0) && document.activeElement instanceof HTMLButtonElement) document.activeElement.click();
        previous = pressed;
        requestAnimationFrame(poll);
    };
    requestAnimationFrame(poll);
}
