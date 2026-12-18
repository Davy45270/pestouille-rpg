import { deserialize, SaveError, serialize, type GameAction, type GameData, type GameState } from '@pestouille/engine';
import { recalerSauvegardeVillage } from './pilotage';
import { lireEmplacement, writeSave } from './store';

export function saveAfter(previous: GameState, next: GameState, action: GameAction,
    write: (text: string) => Promise<boolean> = writeSave): Promise<boolean> | undefined {
    if (next === previous || next.battle) return undefined;
    // Un pas libre ne réécrit pas la sauvegarde. Un nouveau lieu ou une action sûre conserve la progression.
    if (action.type === 'walk' && next.node === previous.node && next.tutorial?.length === previous.tutorial?.length) return undefined;
    return write(serialize(next));
}

export async function autoriserPartie(cle: string, confirmer: (message: string) => boolean): Promise<string | null | undefined> {
    const contenu = await lireEmplacement(cle);
    if (contenu === null) return null;
    // Si le stockage revient, seule une création dans un emplacement vide est autorisée.
    if (contenu === undefined) return confirmer('Lecture impossible. Jouer sans garantie de sauvegarde ?') ? null : undefined;
    return confirmer('Remplacer la sauvegarde par une nouvelle partie ?') ? contenu : undefined;
}

export function reprendre(saved: string | null | undefined, data: GameData): { state?: GameState; message: string } {
    if (saved === null) return { message: 'Sauvegarde introuvable.' };
    if (saved === undefined) return { message: 'Lecture impossible. Réessaie avant de remplacer la sauvegarde.' };
    try {
        const partie = deserialize(saved, data);
        if (partie.grid) {
            const { mapId, at } = partie.grid;
            const carte = data.maps?.[mapId];
            if (!carte || carte.id !== mapId || at.x >= carte.width || at.y >= carte.height) {
                throw new SaveError('carte inconnue ou position hors carte');
            }
        }
        return { state: recalerSauvegardeVillage(partie, data), message: 'Partie reprise.' };
    } catch (error) {
        return { message: error instanceof SaveError ? `Sauvegarde refusée : ${error.message}.` : 'Sauvegarde illisible.' };
    }
}

/** Seule la dernière écriture confirmée autorise le changement de version en cours de partie. */
export function fileSauvegardes() {
    let pending = Promise.resolve();
    let version = 0;
    let derniere: GameState | undefined;
    return {
        pointSur: (partie: GameState | undefined, introduction: boolean) =>
            !introduction && !partie?.battle && partie === derniere,
        ajouter(partie: GameState, ecrire: () => Promise<boolean>, terminer: (ok: boolean) => void): Promise<boolean> {
            // Les gestes du tutoriel peuvent arriver directement dans la file.
            if (partie.battle) return Promise.resolve(false);
            const rang = ++version;
            derniere = undefined;
            const write = pending.then(ecrire);
            pending = write.then(ok => {
                if (rang !== version) return;
                if (ok) derniere = partie;
                terminer(ok);
            });
            return write;
        }
    };
}
