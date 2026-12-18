// Traduit les événements de combat du moteur en phrases du journal.
import { solved, type BlocksState, type Dir, type BattleEvent, type GameData } from '@pestouille/engine';

export const reservePleine = 'Réserve pleine : libère une place au camp';

export function narrate(events: readonly BattleEvent[], d: GameData): string[] {
    const n = (id?: string): string => (id === undefined ? '?' : d.names[id] ?? d.names[id.replace(/-\d+$/, '')] ?? d.names[id.replace(/#\d+$/, '')] ?? id);
    const out: string[] = [];
    for (const e of events) {
        switch (e.type) {
            case 'damage': out.push(`${n(e.actorId)} inflige ${e.amount ?? 0} à ${n(e.targetId)}.`); break;
            case 'heal': out.push(`${n(e.actorId)} soigne ${n(e.targetId)} de ${e.amount ?? 0} PV.`); break;
            case 'ko': out.push(`${n(e.targetId)} est hors de combat.`); break;
            case 'telegraph': out.push(`${n(e.actorId)} prépare ${n(e.reason)} !`); break;
            case 'summon': out.push(`${n(e.actorId)} fait pousser un rejeton !`); break;
            case 'boss_phase': out.push(`${e.actorId ?? e.targetId ? n(e.actorId ?? e.targetId) : d.boss.name} change de forme (phase ${e.reason ?? '?'}) !`); break;
            case 'soothed': out.push(`${n(e.targetId)} est apaisé.`); break;
            case 'recruited': out.push(`${n(e.targetId)} rejoint la réserve.`); break;
            case 'soothe_failed': out.push(`${n(e.targetId)} ne se laisse pas apaiser.`); break;
            case 'flee_failed': out.push('La fuite échoue !'); break;
            case 'rejected': out.push(e.reason === 'reserve_full' ? reservePleine : `${n(e.actorId)} ne peut pas faire ça (${e.reason ?? ''}).`); break;
            default: break;
        }
    }
    return out;
}

export function annonceBlocs(p: BlocksState, avant?: BlocksState, dir?: Dir): string {
    const position = ([x, y]: [number, number]) => `colonne ${x}, ligne ${y}`;
    const sens = { up: 'vers le haut', down: 'vers le bas', left: 'à gauche', right: 'à droite' };
    const lignes: string[] = [];
    if (avant && dir) {
        const pousse = position(p.block) !== position(avant.block);
        if (avant.moves === p.moves) lignes.push(`Mouvement bloqué ${sens[dir]}.`);
        else lignes.push(`${pousse ? 'Bloc poussé' : 'Pas'} ${sens[dir]}.`);
    }
    lignes.push(`Bloc ${position(p.block)}. Dalle ${position(p.plate)}. Vous êtes ${position(p.player)}.`);
    if (solved(p)) lignes.push('Dalle activée.');
    return lignes.join(' ');
}

export const services = {
    comptoir: 'Commerce',
    solde: (or: number, devise: string) => `Solde · ${or} ${devise}`,
    achat: (prix: number) => `Acheter · ${prix}`,
    vente: (prix: number) => `Vendre · ${prix}`,
    lien: (niveau: number, affinite: number) => `Niveau ${niveau} · Affinité ${affinite}/100`,
    evolution: (nom: string) => `Évoluer en ${nom}`,
    seuil: (niveau: number, affinite: number) => `Requis · Niveau ${niveau} et affinité ${affinite}`
};
