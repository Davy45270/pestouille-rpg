// Bot de test : joue la tranche verticale de bout en bout avec une stratégie simple et déterministe.
import { buildGameData, type Scene } from '@pestouille/content';
import { collectibleQuestItems, maxStats, newGame, physicalDamage, solveWorldRoute, step, type Command, type DifficultyId, type Dir, type GameAction, type GameData, type GameState, type RulesetVersion } from '@pestouille/engine';
import scene from '../../content/scenes/first_flame.json' with { type: 'json' };
import world from '../../content/world/first_flame.json' with { type: 'json' };
import { loadContent } from '../../scripts/load-content.ts';

export const data: GameData = buildGameData(loadContent('content'), scene as unknown as Scene, world);

const ROUTE = ['village.inn', 'village.place', 'village.forge', 'village.place', 'village.home', 'village.place', 'village.forest_gate',
    'forest.entry', 'forest.glade', 'forest.spring', 'forest.camp', 'forest.temple_gate', 'temple.hall', 'temple.blocks',
    'temple.switches', 'temple.key', 'temple.antechamber', 'temple.boss'];
const BLOCKS: Dir[] = ['down', 'right', 'up', 'right', 'down'];

interface Strategy { recruitMossling?: boolean; useResources?: boolean }

export function partyCommands(s: GameState, d: GameData, strategy: Strategy = {}): Command[] {
    const b = s.battle;
    if (!b) return [];
    const foes = b.units.filter(u => u.team === 'enemy' && u.hp > 0).sort((x, y) => x.hp - y.hp || (x.id < y.id ? -1 : 1));
    const players = b.units.filter(u => u.team === 'player' && u.hp > 0);
    const wounded = [...players].sort((x, y) => x.hp / x.stats.hp - y.hp / y.stats.hp)[0];
    const mossling = foes.find(foe => foe.definitionId === 'mossling');
    const keep = b.tutorialRecruitDone ? (strategy.recruitMossling ? mossling : undefined)
        : (mossling ?? foes.find(foe => foe.recruitable));
    const others = foes.filter(f => f !== keep);
    const tutorialAttackers = new Set<string>();
    const soothing = keep !== undefined && (b.rulesetVersion === 'v1.0' || keep.hp * 100 <= 30 * keep.stats.hp);
    const needsHealing = wounded !== undefined && wounded.hp * 100 < 50 * wounded.stats.hp;
    const healer = needsHealing ? players.find(actor => actor.skills?.includes('heal')
        && actor.mp >= (d.rules.skills.heal?.mpCost ?? Infinity)) : undefined;
    const recruiter = players.find(p => p.id === 'pestouille') ?? players[0];
    const herbUser = strategy.useResources && needsHealing && !healer && (b.inventory.healing_herb ?? 0) > 0
        ? players.filter(actor => !(soothing && actor === recruiter))
            .sort((a, b) => b.stats.speed - a.stats.speed)[0]
        : undefined;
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
        if (p === healer && wounded) return { type: 'skill', actorId: p.id, skillId: 'heal', targetId: wounded.id };
        if (p === herbUser && wounded) return { type: 'item', actorId: p.id, itemId: 'healing_herb', targetId: wounded.id };
        if (keep && tutorialAttackers.has(p.id)) return { type: 'attack', actorId: p.id, targetId: keep.id };
        const target = others[0];
        if (!target) return { type: 'defend', actorId: p.id };
        const healingReserve = p.skills?.includes('heal') ? 3 * (d.rules.skills.heal?.mpCost ?? 0) : 0;
        const preferred = strategy.useResources ? p.skills ?? [] : p.skills?.filter(id => id === 'fire_breath') ?? [];
        const skillId = preferred.find(id => {
            const skill = d.rules.skills[id];
            return id !== 'basic_attack' && skill?.kind === 'damage' && skill.target === 'enemy' && p.mp >= skill.mpCost + healingReserve;
        });
        if (skillId) return { type: 'skill', actorId: p.id, skillId, targetId: target.id };
        return { type: 'attack', actorId: p.id, targetId: target.id };
    });
}

interface CampaignOptions {
    difficulty?: DifficultyId;
    job?: 'mage' | 'healer';
    useResources?: boolean;
    restBeforeBattle?: boolean;
    onBattle?: (state: GameState, strategy: Strategy) => void;
}

export function playSlice(seed: string, d: GameData = data, ruleset: RulesetVersion = 'slice-1.1',
    withSideQuests = false, options: CampaignOptions = {}): { state: GameState; log: string[]; actions: GameAction[] } {
    let s = newGame(d, seed, ruleset, options.difficulty);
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
    const collectAndClaim = (): void => {
        if (!withSideQuests) return;
        claimReady();
        for (const itemId of collectibleQuestItems(s, d)) {
            while (collectibleQuestItems(s, d).includes(itemId)) {
                const previous = s;
                run({ type: 'collect_quest_item', itemId });
                if (s === previous) break;
            }
            claimReady();
        }
    };
    claimReady();
    if (withSideQuests) {
        walk('village.clinic');
        collectAndClaim();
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
        const kind = d.nodes[to]?.event?.kind;
        const fighting = kind === 'battle' || kind === 'boss';
        if ((options.restBeforeBattle ?? ruleset === 'v1.0') && fighting) restBefore(to);
        walk(to);
        if (to === 'village.inn' && options.job !== undefined) {
            run({ type: 'choose_starting_job', heroId: 'lila', job: options.job });
        }
        if (fighting) {
            const strategy: Strategy = {
                recruitMossling: to === 'forest.entry' && withSideQuests,
                useResources: options.useResources ?? ruleset === 'v1.0'
            };
            for (let attempt = 0; attempt < 8; attempt++) {
                if (s.battle) options.onBattle?.(s, strategy);
                for (let i = 0; s.battle && i < 60; i++) run({ type: 'battle', commands: partyCommands(s, d, strategy) });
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
        collectAndClaim();
    }
    if (withSideQuests) {
        walk('village.place');
        claimReady();
    }
    for (const m of s.party) if (m.hp > maxStats(d, m).hp) throw new Error(`PV au-delà du max : ${m.id}`);
    return { state: s, log, actions };
}
