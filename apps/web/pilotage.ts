import { gridExits, gridNode, gridPosition, gridRoute, samePoint, walkingRoute, type GameData, type GameState, type GridAction, type TilePoint } from '@pestouille/engine';

type Cible = { type: 'contexte' } | { type: 'trajet'; actions: GridAction[] };

export function cibleCase(state: GameState, data: GameData, to: TilePoint, sortie?: string): Cible | undefined {
    const from = gridPosition(state, data);
    const map = from && data.maps?.[from.mapId];
    if (state.battle || !from || !map || map.terrain[to.y]?.[to.x] !== '.') return undefined;
    const ici = samePoint(from.at, to);
    const lieu = gridNode(data, map.id, to);
    const exit = map.exits.find(exit => samePoint(exit.at, to) && (sortie === undefined || exit.id === sortie));
    // Une porte qui est aussi un lieu se visite d’abord. Un second toucher la franchit.
    if (exit && (ici || !lieu || sortie !== undefined)) {
        const atExit = { ...state, grid: { mapId: map.id, at: to } };
        if (!gridExits(atExit, data).some(passage => passage.id === exit.id && passage.open)) return undefined;
        const actions = walkingRoute(data, map, from.at, to);
        return actions && { type: 'trajet', actions: [...actions, { type: 'use_exit', id: exit.id }] };
    }
    if (ici) return { type: 'contexte' };
    // Toucher une case = y aller, y compris celle du lieu où le groupe se trouve déjà au sens du monde
    // (c'est en y posant le pied qu'un combat au contact s'engage). Agir = toucher la case où l'on se tient.
    const actions = lieu ? routeVers(state, data, lieu) : walkingRoute(data, map, from.at, to);
    return actions && { type: 'trajet', actions };
}

/** Trajet jusqu'à la case d'un lieu, y compris celui où le groupe se trouve déjà au sens du monde. */
export function routeVers(state: GameState, data: GameData, lieu: string): GridAction[] | undefined {
    if (lieu !== state.node) return gridRoute(state, data, lieu);
    const from = gridPosition(state, data);
    const goal = data.mapLocations?.[lieu];
    const map = from && data.maps?.[from.mapId];
    if (state.battle || !from || !goal || !map || goal.mapId !== map.id) return undefined;
    return samePoint(from.at, goal.at) ? [] : walkingRoute(data, map, from.at, goal.at);
}

/** Une sauvegarde du village peut précéder les nouvelles façades. Reprendre à son dernier repère libre. */
export function recalerSauvegardeVillage(state: GameState, data: GameData): GameState {
    const position = state.grid;
    if (!position || position.mapId !== data.mapLocations?.['village.place']?.mapId) return state;
    const map = data.maps?.[position.mapId];
    if (!map || map.terrain[position.at.y]?.[position.at.x] === '.') return state;
    const repere = data.mapLocations[state.node];
    const at = repere?.mapId === map.id && map.terrain[repere.at.y]?.[repere.at.x] === '.' ? repere.at : map.spawn;
    return { ...state, grid: { mapId: map.id, at: { ...at } } };
}
