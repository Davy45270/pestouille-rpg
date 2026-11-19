import { gridPosition, type GameAction, type GameData, type GameState } from '@pestouille/engine';
import { adjacentTile, solved, type Dir } from '@pestouille/world';

/** Le clavier et la manette emploient la même commande sur la grille ou pendant une énigme. */
export function commandeDirection(state: GameState, data: GameData, dir: Dir): GameAction | undefined {
    if (state.battle) return undefined;
    if (state.puzzle?.kind === 'blocks' && !solved(state.puzzle)) return { type: 'push', dir };
    const position = gridPosition(state, data);
    return position && { type: 'walk', to: adjacentTile(position.at, dir) };
}
