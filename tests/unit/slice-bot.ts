// Bot de test : joue la tranche verticale de bout en bout avec une stratégie simple et déterministe.
import { buildGameData, type Scene } from '@pestouille/content';
import { maxStats, newGame, physicalDamage, solveWorldRoute, step, type Command, type Dir, type GameAction, type GameData, type GameState, type RulesetVersion } from '@pestouille/engine';
import scene from '../../content/scenes/first_flame.json';
import world from '../../content/world/first_flame.json';
import { loadContent } from '../../scripts/load-content';

export const data: GameData = buildGameData(loadContent('content'), scene as unknown as Scene, world);

const ROUTE = ['village.inn', 'village.place', 'village.forge', 'village.place', 'village.home', 'village.place', 'village.forest_gate',
    'forest.entry', 'forest.glade', 'forest.spring', 'forest.camp', 'forest.temple_gate', 'temple.hall', 'temple.blocks',
    'temple.switches', 'temple.key', 'temple.antechamber', 'temple.boss'];
const BLOCKS: Dir[] = ['down', 'right', 'up', 'right', 'down'];

export function partyCommands(s: GameState, d: GameData): Command[] {
    const b = s.battle;
    if (!b) return [];
    const foes = b.units.filter(u => u.team === 'enemy' && u.hp > 0).sort((x, y) => x.hp - y.hp || (x.id < y.id ? -1 : 1));
    const players = b.units.filter(u => u.team === 'player' && u.hp > 0);
    const wounded = [...players].sort((x, y) => x.hp / x.stats.hp - y.hp / y.stats.hp)[0];
    const keep = b.tutorialRecruitDone ? undefined : (foes.find(f => f.definitionId === 'mossling') ?? foes.find(f => f.recruitable));
    const others = foes.filter(f => f !== keep);
    const tutorialAttackers = new Set<string>();
    const soothing = keep !== undefined && keep.hp * 100 <= 30 * keep.stats.hp;
    const recruiter = players.find(p => p.id === 'pestouille') ?? players[0];
    if (keep !== undefined && !soothing) {
        let hp = keep.hp;
        for (const p of [...players].sort((a, b) => b.stats.speed - a.stats.speed)) {
            const damage = physicalDamage(p.stats.attack, keep.stats.defense, 100);
            if (damage >= hp) continue;
            tutorialAttackers.add(p.id);
            hp -= damage;
            if (hp * 100 <= 30 * keep.stats.hp) break;
        }
    }
    return players.map((p): Command => {
        if (soothing && p === recruiter) return { type: 'soothe', actorId: p.id, targetId: keep.id };
        if (p.id === 'lila' && wounded && wounded.hp * 100 < 50 * wounded.stats.hp && p.mp >= 4) return { type: 'skill', actorId: p.id, skillId: 'heal', targetId: wounded.id };
        if (keep && tutorialAttackers.has(p.id)) return { type: 'attack', actorId: p.id, targetId: keep.id };
        const target = others[0];
        if (!target) return { type: 'defend', actorId: p.id };
        if (p.id === 'pestouille' && p.mp >= (d.rules.skills.fire_breath?.mpCost ?? 99)) return { type: 'skill', actorId: p.id, skillId: 'fire_breath', targetId: target.id };
        return { type: 'attack', actorId: p.id, targetId: target.id };
    });
}

export function playSlice(seed: string, d: GameData = data, ruleset: RulesetVersion = 'slice-1.1', withSideQuests = false): { state: GameState; log: string[]; actions: GameAction[] } {
    let s = newGame(d, seed, ruleset);
    const log: string[] = [], actions: GameAction[] = [];
    const run = (a: GameAction): void => { const r = step(s, d, a); s = r.state; actions.push(a); log.push(...r.lines); };
    const walk = (destination: string): void => {
        const avoid = Object.entries(d.nodes).filter(([node, place]) => !s.cleared.includes(node)
            && (place.event?.kind === 'battle' || place.event?.kind === 'boss')).map(([node]) => node);
        const route = solveWorldRoute(d.world, s.node, destination, s.flags, Infinity, avoid);
        if (route.status !== 'solved') throw new Error(`Trajet ${s.node} → ${destination} : ${route.status}`);
        for (const to of route.moves) {
            run({ type: 'move', to });
            if (s.node !== to) throw new Error(`Déplacement interrompu vers ${to}`);
        }
    };
    const claimReady = (): void => {
        if (!withSideQuests) return;
        const attempted = new Set<string>();
        for (;;) {
            const quest = Object.values(s.sideQuests ?? {}).find(q => q.phase === 'READY' && !attempted.has(q.questId));
            if (!quest) break;
            attempted.add(quest.questId);
            run({ type: 'claim_quest', questId: quest.questId });
        }
    };
    claimReady();
    if (withSideQuests) {
        walk('village.clinic');
        run({ type: 'collect_quest_item' });
        claimReady();
        walk('village.place');
    }
    const restBefore = (destination: string): void => {
        const checkpoint = destination === 'temple.boss' ? 'temple.antechamber' : 'village.clinic';
        walk(checkpoint);
        if (s.node === checkpoint && destination !== 'temple.boss') {
            // Entrer à nouveau au dispensaire restaure aussi le groupe après une fuite.
            run({ type: 'move', to: 'village.place' });
            run({ type: 'move', to: checkpoint });
        }
    };
    for (const to of ROUTE) {
        walk(to);
        const kind = d.nodes[to]?.event?.kind;
        if (kind === 'battle' || kind === 'boss') {
            for (let attempt = 0; attempt < 8; attempt++) {
                for (let i = 0; s.battle && i < 60; i++) run({ type: 'battle', commands: partyCommands(s, d) });
                if (s.cleared.includes(to)) break;
                if (s.battle) throw new Error(`Combat encore en cours en ${to}`);
                restBefore(to);
                walk(to);
            }
            if (!s.cleared.includes(to)) throw new Error(`Rencontre non terminée en ${to}`);
        }
        if (s.node !== to) throw new Error(`Déplacement interrompu vers ${to}`);
        if (s.puzzle?.kind === 'blocks') for (const dir of BLOCKS) run({ type: 'push', dir });
        if (s.puzzle?.kind === 'switches') { run({ type: 'press', index: 0 }); run({ type: 'press', index: 3 }); }
        claimReady();
        if (withSideQuests && to === 'forest.camp') {
            run({ type: 'collect_quest_item' });
            claimReady();
        }
    }
    if (withSideQuests) {
        walk('village.place');
        claimReady();
    }
    for (const m of s.party) if (m.hp > maxStats(d, m).hp) throw new Error(`PV au-delà du max : ${m.id}`);
    return { state: s, log, actions };
}
