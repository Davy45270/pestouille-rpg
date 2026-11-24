import type { BattleEvent, Facing, GameAction } from '@pestouille/engine';

export const bouleDeFeu = 'boule-de-feu';

export function ciblesSouffle(action: GameAction | undefined, events: readonly BattleEvent[], leader: string, skill: string): string[] {
    if (action?.type !== 'battle' || !action.commands.some(command =>
        command.type === 'skill' && command.actorId === leader && command.skillId === skill)) return [];
    return [...new Set(events.flatMap(event => event.type === 'damage' && event.actorId === leader && event.targetId ? [event.targetId] : []))];
}

export function trajetSouffle(depart: { x: number; y: number }, arrivee: { x: number; y: number }, cible: string) {
    return { cadre: bouleDeFeu, depart: { x: depart.x, y: depart.y }, arrivee: { x: arrivee.x, y: arrivee.y }, cible };
}


/** Quand Pestouille souffle, il se tourne de profil vers sa cible, même au-dessus ou au-dessous de lui : seule la pose
 * de profil montre le souffle de la planche (arbitrage du 24/11, E1492). */
export function directionSouffle(depart: { x: number; y: number }, cible: { x: number; y: number }): Facing {
    return cible.x < depart.x ? 'west' : 'east';
}
