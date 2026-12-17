import { deserialize, SaveError, serialize, type GameAction, type GameState } from '@pestouille/engine';
import { writeSave } from './store';

export function saveAfter(previous: GameState, next: GameState, action: GameAction,
    write: (text: string) => Promise<boolean> = writeSave): Promise<boolean> | undefined {
    if (next === previous || next.battle) return undefined;
    // Un pas libre ne réécrit pas la sauvegarde. Un nouveau lieu ou une action sûre conserve la progression.
    if (action.type === 'walk' && next.node === previous.node && next.tutorial?.length === previous.tutorial?.length) return undefined;
    return write(serialize(next));
}

export function autoriserPartie(existe: boolean, confirmer: (message: string) => boolean): boolean {
    return !existe || confirmer('Remplacer la sauvegarde par une nouvelle partie ?');
}

export function reprendre(saved: string | null | undefined): { state?: GameState; message: string } {
    if (saved === null) return { message: 'Sauvegarde introuvable.' };
    if (saved === undefined) return { message: 'Lecture impossible. Réessaie avant de remplacer la sauvegarde.' };
    try {
        return { state: deserialize(saved), message: 'Partie reprise.' };
    } catch (error) {
        return { message: error instanceof SaveError ? `Sauvegarde refusée : ${error.message}.` : 'Sauvegarde illisible.' };
    }
}
