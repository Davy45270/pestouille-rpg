import type { Dir } from '@pestouille/engine';

export const directions = ['up', 'down', 'left', 'right'] as const;
export interface Options {
    taille: number;
    mouvementReduit: boolean;
    contraste: boolean;
    messages: number;
    touches: Record<Dir, string>;
}
export const OPTIONS_KEY = 'pestouille-options';
export const defaults: Options = {
    taille: 16, mouvementReduit: false, contraste: false, messages: 0,
    touches: { up: 'ArrowUp', down: 'ArrowDown', left: 'ArrowLeft', right: 'ArrowRight' }
};

export function lireOptions(storage: Pick<Storage, 'getItem'>, mouvementReduit = false): Options {
    const options = { ...defaults, mouvementReduit, touches: { ...defaults.touches } };
    try {
        const stored = JSON.parse(storage.getItem(OPTIONS_KEY) ?? '{}') as Partial<Options> | null;
        if (!stored) return options;
        if (stored.taille === 16 || stored.taille === 19 || stored.taille === 22) options.taille = stored.taille;
        if (typeof stored.mouvementReduit === 'boolean') options.mouvementReduit = stored.mouvementReduit;
        if (typeof stored.contraste === 'boolean') options.contraste = stored.contraste;
        if (stored.messages === 0 || stored.messages === 350 || stored.messages === 750) options.messages = stored.messages;
        const touches = Object.fromEntries(directions.map(dir => [dir, stored.touches?.[dir]]));
        if (directions.every(dir => typeof touches[dir] === 'string' && !!touches[dir]) && new Set(Object.values(touches)).size === 4) {
            options.touches = touches as Options['touches'];
        }
    } catch { /* Les valeurs par défaut restent utilisables. */ }
    return options;
}

export function sauverOptions(storage: Pick<Storage, 'setItem'>, options: Options): void {
    try { storage.setItem(OPTIONS_KEY, JSON.stringify(options)); } catch { /* Valables pour cette session. */ }
}

export function remapper(options: Options, direction: Dir, key: string): Options {
    if (['', 'Tab', 'Enter', 'Escape', ' '].includes(key)) return options;
    const old = directions.find(dir => options.touches[dir] === key);
    const touches = { ...options.touches, [direction]: key };
    if (old && old !== direction) touches[old] = options.touches[direction];
    return { ...options, touches };
}

export const directionPour = (options: Options, key: string): Dir | undefined => directions.find(dir => options.touches[dir] === key);
