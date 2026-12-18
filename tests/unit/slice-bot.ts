// Bot de test : joue la tranche verticale de bout en bout avec une stratégie simple et déterministe.
import { buildGameData, type Scene } from '@pestouille/content';
import { campaignEncounter, simulateEncounter, collectibleQuestItems, currentDialogue, maxStats, newGame, physicalDamage, solved, solveWorldRoute, step, type Command, type DifficultyId, type Dir, type GameAction, type GameData, type GameState, type RulesetVersion } from '@pestouille/engine';
import scene from '../../content/scenes/first_flame.json' with { type: 'json' };
import world from '../../content/world/first_flame.json' with { type: 'json' };
import { loadContent } from '../../scripts/load-content.ts';

export const data: GameData = buildGameData(loadContent('content'), scene as unknown as Scene, world);

const ROUTE = ['village.inn', 'village.place', 'village.forge', 'village.place', 'village.home', 'village.place', 'village.forest_gate',
    'forest.entry', 'forest.glade', 'forest.spring', 'forest.camp', 'forest.temple_gate', 'temple.parvis', 'temple.hall', 'temple.blocks',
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
    sansRecrutement?: boolean;
    recruitMossling?: boolean;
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
    const needsRest = (): boolean => s.party.some(hero => 2 * hero.hp < maxStats(d, hero).hp);
    const restBefore = (destination: string): boolean => {
        if (!needsRest()) return false;
        const region = destination.split('.')[0];
        const checkpoint = region === 'temple' ? 'temple.antechamber' : 'forest.camp';
        const route = solveWorldRoute(d.world, s.node, checkpoint, s.flags);
        if (route.status !== 'solved') return false;
        const previous = s.node;
        walk(checkpoint);
        run({ type: 'rest' });
        walk(previous);
        return true;
    };
    const fight = (strategy: Strategy): void => {
        if (s.battle) options.onBattle?.(s, strategy);
        for (let i = 0; s.battle && i < 60; i++) run({ type: 'battle', commands: partyCommands(s, d, strategy) });
        if (s.battle) throw new Error(`Combat encore en cours en ${s.node}`);
    };
    const solveSwitches = (): void => {
        if (s.puzzle?.kind !== 'switches' || solved(s.puzzle)) return;
        for (const index of s.puzzle.target ? [0, 2] : [0, 3]) run({ type: 'press', index });
    };
    const playHere = (): void => {
        for (let count = 0; count < 30; count++) {
            if (s.battle) {
                const key = currentDialogue(s, d).key;
                const previous = s.node;
                fight({ useResources: options.useResources ?? ruleset === 'v1.0' });
                if (s.node !== previous || !s.questEventsPlayed?.includes(key)) {
                    throw new Error(`Rencontre de quête perdue : ${key}`);
                }
                continue;
            }
            const { key, event } = currentDialogue(s, d);
            const choice = event?.kind === 'talk' && !Object.hasOwn(s.dialogueChoices, key)
                ? event.choices?.find(entry => (entry.requires ?? []).every(flag => s.flags.includes(flag))) : undefined;
            if (choice) {
                run({ type: 'choose_dialogue', choiceId: choice.id });
                continue;
            }
            if (s.puzzle?.kind === 'blocks' && !s.flags.includes('blocks_solved')) {
                for (const dir of BLOCKS) run({ type: 'push', dir });
                continue;
            }
            if (s.puzzle?.kind === 'switches' && !solved(s.puzzle)) {
                solveSwitches();
                continue;
            }
            const beforeCollect = s;
            collectAndClaim();
            if (s !== beforeCollect) continue;
            const pendingBattle = d.nodes[s.node]?.questEvents?.some(entry => entry.event.kind === 'battle'
                && s.sideQuests?.[entry.questId]?.phase === 'ACTIVE' && !s.questEventsPlayed?.includes(entry.id));
            if (pendingBattle && restBefore(s.node)) continue;
            const previous = s;
            const actionCount = actions.length, logCount = log.length;
            // La stratégie sans capture ne rejoue pas le combat facultatif de l’orée.
            if (s.node === 'forest.entry' && s.cleared.includes(s.node) && options.sansRecrutement
                && !pendingBattle && s.sideQuests?.quest_moussin?.phase === 'ACTIVE') return;
            run({ type: 'interact' });
            if (s === previous) {
                actions.length = actionCount;
                log.length = logCount;
                return;
            }
        }
        throw new Error(`Trop d’événements en ${s.node}`);
    };
    if (withSideQuests) {
        playHere();
        walk('village.clinic');
        playHere();
        walk('village.place');
    }
    for (const to of ROUTE) {
        const kind = d.nodes[to]?.event?.kind;
        const fighting = kind === 'battle' || kind === 'boss';
        if ((options.restBeforeBattle ?? ruleset === 'v1.0') && fighting) restBefore(to);
        walk(to);
        if (to === 'village.inn' && (withSideQuests || options.job !== undefined)) {
            run({ type: 'choose_starting_job', heroId: 'lila', job: options.job ?? 'mage' });
        }
        if (fighting) {
            const strategy: Strategy = {
                recruitMossling: to === 'forest.entry' && (withSideQuests || options.recruitMossling === true) && !options.sansRecrutement,
                useResources: options.useResources ?? ruleset === 'v1.0'
            };
            for (let attempt = 0; attempt < 8; attempt++) {
                fight(strategy);
                if (s.cleared.includes(to)) break;
                restBefore(to);
                walk(to);
            }
            if (!s.cleared.includes(to)) throw new Error(`Rencontre non terminée en ${to}`);
        }
        if (s.node !== to) throw new Error(`Déplacement interrompu vers ${to}`);
        if (withSideQuests) {
            playHere();
        } else {
            if (s.puzzle?.kind === 'blocks') for (const dir of BLOCKS) run({ type: 'push', dir });
            solveSwitches();
        }
    }
    if (withSideQuests) {
        for (const to of ['village.place', 'village.inn', 'village.clinic', 'village.place']) {
            walk(to);
            playHere();
        }
    }
    for (const m of s.party) if (m.hp > maxStats(d, m).hp) throw new Error(`PV au-delà du max : ${m.id}`);
    return { state: s, log, actions };
}

/** Même tirage et mêmes commandes pour la mesure unitaire et la porte G4. */
export function simulerRencontre(game: GameState, strategy: Strategy | undefined, id: string, job: 'mage' | 'healer') {
    const battle = game.battle!;
    const difficulty = game.difficulty;
    const players = battle.units.filter(unit => unit.team === 'player');
    const { enemies, balance, boss } = campaignEncounter(data, id, game.rulesetVersion, players.length === 4, difficulty);
    return simulateEncounter({
        seed: `${game.rulesetVersion}:${id}:${difficulty}:${job}`, rulesetVersion: game.rulesetVersion, units: [...players, ...enemies],
        inventory: battle.inventory, tutorialRecruitDone: battle.tutorialRecruitDone, difficulty,
        ...(balance === undefined ? {} : { balance })
    }, { ...data.rules, tutorialRecruit: !battle.tutorialRecruitDone, reserveIds: game.reserve.map(member => member.id) }, {
        ...(boss === undefined ? {} : { boss }),
        player: current => partyCommands({ ...game, battle: current }, data, strategy)
    });
}
