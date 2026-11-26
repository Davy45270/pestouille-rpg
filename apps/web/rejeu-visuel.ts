import { gridPosition, gridRoute, step, type BattleEvent, type Facing, type GameAction, type GameData, type GameState } from '@pestouille/engine';
import { battleFeedback, regionOf } from '@pestouille/renderer-phaser/layout';
import { lireEtape, rejeu, type Etape } from './rejeu';
import type { PageMenu } from './ui';

const orientations: Readonly<Record<string, Facing>> = { nord: 'north', sud: 'south', est: 'east', ouest: 'west' };
const directions = { north: [0, -1], south: [0, 1], east: [1, 0], west: [-1, 0] } as const;
type Mouvement = 'repos' | 'marche' | 'trajet' | 'course' | 'envol' | 'sommeil' | 'victoire' | 'attaque' | 'degats';
type Variant = { etape: Etape; pose?: Mouvement; direction?: Facing; fiche?: PageMenu; deplier?: boolean;
    campagne?: boolean; destination?: string; arrivee?: string; ennemi?: string; griffe?: boolean; emotion?: 'joie' | 'colere' | 'bouderie' };

const variantes: Readonly<Record<string, Variant>> = {
    menu: { etape: 'village' },
    metiers: { etape: 'village', fiche: 'metiers', deplier: true },
    competences: { etape: 'village', fiche: 'competences' },
    equipement: { etape: 'village', fiche: 'equipement', deplier: true },
    objets: { etape: 'village-inventaire', fiche: 'inventaire', deplier: true },
    'quetes-victoire': { etape: 'victoire', fiche: 'quetes' },
    bestiaire: { etape: 'foret', fiche: 'camp', deplier: true, campagne: true },
    camp: { etape: 'foret', fiche: 'camp', campagne: true },
    'combat-oree': { etape: 'combat', ennemi: 'groveguard', campagne: true },
    'combat-clairiere': { etape: 'combat', ennemi: 'emberdrake', campagne: true },
    'combat-source': { etape: 'combat', ennemi: 'stormwing', campagne: true },
    'combat-potager': { etape: 'combat', ennemi: 'riverwisp', campagne: true },
    'combat-prismite': { etape: 'combat', ennemi: 'prismite', campagne: true },
    'butin-camp': { etape: 'camp-inventaire', fiche: 'inventaire' },
    'apparition-eglantine': { etape: 'village-inventaire' },
    'dialogue-joie': { etape: 'dialogue-pestouille', emotion: 'joie' },
    'souffle-cible': { etape: 'combat', emotion: 'colere' },
    'retour-apres-defaite': { etape: 'village', emotion: 'bouderie' },
    'dialogue-aubepin': { etape: 'aubepin' },
    'repos-nord': { etape: 'village', pose: 'repos', direction: 'north' },
    'repos-sud': { etape: 'village', pose: 'repos', direction: 'south' },
    'temple-dos': { etape: 'temple', pose: 'repos', direction: 'north' },
    'temple-face': { etape: 'temple', pose: 'repos', direction: 'south' },
    // La pose d'attaque au temple garde le journal de la tranche : seul l'écran de contrôle « boss » passe sur la campagne.
    'attaque-temple': { etape: 'boss', pose: 'attaque', direction: 'east', campagne: false },
    'attaque-griffe': { etape: 'combat', pose: 'attaque', direction: 'east', griffe: true },
    'trajet-village': { etape: 'village', pose: 'trajet', direction: 'east' },
    'trajet-temple': { etape: 'temple', pose: 'trajet', direction: 'east' },
    'course-foret': { etape: 'foret', pose: 'course', direction: 'east' },
    // Marches est-ouest à froid à la source (25/11) : la file s'étire en largeur, le cas le plus serré en portrait.
    'source-est': { etape: 'source', pose: 'marche', direction: 'east' },
    'source-ouest': { etape: 'source', pose: 'marche', direction: 'west' },
    'course-temple': { etape: 'temple', pose: 'course', direction: 'east' },
    'envol-village': { etape: 'lisiere', pose: 'envol', destination: 'forest.entry' },
    'envol-foret': { etape: 'pont', pose: 'envol', destination: 'temple.parvis' },   // le temple commence au parvis (décision David 26/11, bouton)
    'sommeil-village': { etape: 'clinique', pose: 'sommeil' },
    'sommeil-camp': { etape: 'foret', pose: 'sommeil' },
    'fin-du-combat': { etape: 'victoire', pose: 'victoire' },
    // Arrivée dans la salle de la clé (26/11) : le coffre doré s'ouvre et la clé en sort.
    'ouverture-coffre': { etape: 'coffre', pose: 'marche', arrivee: 'temple.key' },
};

export function lireRejeuVisuel(id: string | null): Variant | undefined {
    if (id && Object.hasOwn(variantes, id)) return variantes[id];
    const [nom, orientation, ...suite] = id?.split('-') ?? [];
    const direction = orientation && Object.hasOwn(orientations, orientation) ? orientations[orientation] : undefined;
    if (direction && !suite.length && (nom === 'marche' || nom === 'attaque' || nom === 'degats')) {
        return { etape: 'foret', pose: nom, direction };
    }
    const etape = lireEtape(id);
    return etape ? { etape } : undefined;
}

function tourVisuel(variante: Variant, state: GameState, action: GameAction | undefined, data: GameData) {
    if (action?.type !== 'battle' || !state.battle || !data.presentation) return undefined;
    if (regionOf(state.node) !== (variante.etape === 'boss' ? 'temple' : 'forest')) return undefined;
    const leader = data.presentation.leader;
    const cible = state.battle.units.find(u => u.team === 'enemy' && u.hp > 0);
    const griffe = variante.griffe ? data.presentation.claw : undefined;
    if (variante.griffe && (!cible || !griffe)) return undefined;
    const commande: Extract<GameAction, { type: 'battle' }> = variante.pose === 'degats' || variante.griffe
        ? { type: 'battle', commands: state.battle.units.filter(u => u.team === 'player' && u.hp > 0)
            .map(u => griffe && cible && u.id === leader
                ? { type: 'skill', actorId: u.id, skillId: griffe, targetId: cible.id }
                : { type: 'defend', actorId: u.id }) }
        : action;
    const { events } = step(state, data, commande);
    const { strikes, hit } = battleFeedback(events, leader);
    const souffle = commande.commands.some(c => c.type === 'skill' && c.actorId === leader && c.skillId === data.presentation?.breath);
    return (variante.pose === 'attaque' ? strikes && !souffle : variante.pose === 'degats' && hit && !strikes)
        ? { action: commande, events } : undefined;
}

function pasVisuel(state: GameState, data: GameData, direction: Facing) {
    const pas = (depart: GameState, dx: number, dy: number) => {
        const position = gridPosition(depart, data);
        if (!position) return undefined;
        const action = { type: 'walk', to: { x: position.at.x + dx, y: position.at.y + dy } } as const;
        const prochaine = step(depart, data, action).state;
        if (prochaine !== depart && !prochaine.battle && !prochaine.puzzle && prochaine.node === state.node) {
            return { depart, action, state: prochaine };
        }
        return undefined;
    };
    const [dx, dy] = directions[direction];
    const direct = pas(state, dx, dy);
    if (direct) return direct;
    const approche = pas(state, -dx, -dy);
    return approche && pas(approche.state, dx, dy);
}

type CritereRejeu = (s: GameState, action?: GameAction) => boolean;

function critereVisuel(variante: Variant, data: GameData): CritereRejeu | undefined {
    const { arrivee } = variante;
    if (arrivee) return (s, action) => !!action && s.node !== arrivee && !s.battle && step(s, data, action).state.node === arrivee;
    if (variante.pose === 'attaque' || variante.pose === 'degats') return (s, action) => !!tourVisuel(variante, s, action, data);
    if (variante.pose === 'victoire') return (s, action) => action?.type === 'battle' && !s.finished && step(s, data, action).state.finished;
    if (variante.fiche === 'camp' && variante.campagne) {
        return (s, action) => s.node === data.presentation?.camp && !s.battle
            && action?.type === 'move' && action.to === 'forest.temple_gate';
    }
    if (variante.ennemi) return s => !!s.battle?.units.some(u => u.team === 'enemy' && u.definitionId === variante.ennemi && u.hp > 0);
    if (variante.emotion === 'bouderie') {
        return (s, action) => action?.type === 'battle' && step(s, data, action).events.some(event => event.type === 'defeat');
    }
    return undefined;
}

function passageVisuel(initial: GameState, data: GameData, destination: string) {
    let depart = initial;
    for (const action of gridRoute(initial, data, destination) ?? []) {
        const moment = step(depart, data, action);
        if (moment.state === depart) return undefined;
        if (action.type === 'use_exit') return { ...moment, depart, action };
        depart = moment.state;
    }
    return undefined;
}

interface AnimationRejeu {
    pose: Mouvement;
    direction: Facing;
    etapeTrajet: number;
    depart?: GameState;
    action?: GameAction;
    events?: readonly BattleEvent[];
}

export function preparerRejeuVisuel(variante: Variant, data: GameData) {
    const { state: depart, action: suivante, cible, lines } =
        rejeu(variante.etape, data, critereVisuel(variante, data), variante.campagne);
    const replay = { state: depart, action: suivante, cible, lines };
    const { pose, direction = 'east' } = variante;
    if (!pose) {
        const state = variante.emotion === 'bouderie' && replay.action
            ? step(replay.state, data, replay.action).state : replay.state;
        return { ...replay, state, animation: undefined };
    }
    const animation: AnimationRejeu = { pose, direction, etapeTrajet: pose === 'course' ? 3 : pose === 'trajet' ? 1 : 0 };
    const { state, action } = replay;
    const erreur = () => new Error(`Transition de rejeu absente : ${pose}/${direction}.`);
    if (variante.arrivee && action) {
        const moment = step(state, data, action);
        return { ...replay, state: moment.state, animation: { ...animation, depart: state, action, events: moment.events } };
    }
    if (pose === 'repos') return { ...replay, animation };
    if (pose === 'attaque' || pose === 'degats') {
        const tour = tourVisuel(variante, state, action, data);
        if (!tour) throw erreur();
        return { ...replay, animation: { ...animation, ...tour } };
    }
    if (pose === 'marche' || pose === 'trajet' || pose === 'course') {
        const pas = pasVisuel(state, data, direction);
        if (!pas) throw erreur();
        return { ...replay, state: pas.state, animation: { ...animation, depart: pas.depart, action: pas.action } };
    }
    if (pose === 'envol' && variante.destination) {
        const passage = passageVisuel(state, data, variante.destination);
        if (!passage) throw erreur();
        return { ...replay, state: passage.state, animation: { ...animation, depart: passage.depart, action: passage.action } };
    }
    const mouvement = pose === 'sommeil' ? { type: 'rest' } as const : action;
    if (!mouvement) throw erreur();
    const moment = step(state, data, mouvement);
    if (moment.state === state) throw erreur();
    return { ...replay, state: moment.state, animation: { ...animation, action: mouvement, events: moment.events } };
}
