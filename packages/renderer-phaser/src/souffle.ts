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


export function directionSouffle(depart: { x: number; y: number }, cible: { x: number; y: number }): Facing {
    const dx = cible.x - depart.x, dy = cible.y - depart.y;
    if (Math.abs(dy) > Math.abs(dx)) return dy < 0 ? 'north' : 'south';
    return dx < 0 ? 'west' : 'east';
}
