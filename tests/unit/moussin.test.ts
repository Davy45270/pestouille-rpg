import { expect, it } from 'vitest';
import { narrate } from '../../apps/web/narrate';
import { type GameState, statsAt, maxStats, apercuRecrutement, battleRules, deserialize, newGame, serialize, retryMossling, step } from '@pestouille/engine';
import { data, partyCommands, playSlice } from './slice-bot';

it.each(['graphe', 'grille'])('après trois victoires sans Moussin, l’orée offre encore une tentative en campagne (%s)', mode => {
    const { state } = playSlice('graine-1', data, 'v1.0', true, { sansRecrutement: true });
    expect(state.rewardedEncounters).toEqual(expect.arrayContaining(['forest_intro', 'forest_spring', 'blocs_racines']));
    expect(state.bestiary).not.toContain('mossling');
    expect(state.sideQuests?.quest_moussin?.phase).toBe('ACTIVE');
    const gate = step(state, data, { type: 'move', to: 'village.forest_gate' }).state;
    const entry = step(gate, data, { type: 'move', to: 'forest.entry' }).state;
    expect(entry.node).toBe('forest.entry');
    const position = mode === 'grille' ? { ...entry, grid: data.mapLocations![entry.node]! } : entry;
    const retry = step(position, data, { type: 'interact' }).state;
    expect(retry.battle).not.toBeNull();
    expect.soft(retry.battle!.units.filter(u => u.recruitable).map(u => u.definitionId)).toEqual(['mossling']);
    expect(retry.battle?.units.some(u => u.definitionId === 'mossling' && u.recruitable)).toBe(true);
    // Isoler la fin du combat du tirage et des dégâts des renforts.
    const combat = retry.battle!;
    const cible = combat.units.find(u => u.definitionId === 'mossling')!;
    for (const u of combat.units) if (u.team === 'enemy' && u !== cible) u.hp = 0;
    combat.rng = [1, 0, 1, 1];
    combat.units.find(u => u.id === 'pestouille')!.stats.speed = 999;
    const suite = step(retry, data, { type: 'battle', commands: [
        { type: 'soothe', actorId: 'pestouille', targetId: cible.id }
    ] }).state;
    expect(suite.bestiary).toContain('mossling');
    expect(suite.sideQuests?.quest_moussin?.phase).toBe('READY');
    expect(retryMossling(suite, data)).toBe(false);
    expect(suite.gold).toBe(entry.gold);
    expect(suite.party.map(m => m.xp)).toEqual(entry.party.map(m => m.xp));
});

it('la garantie du tutoriel reste réservée au Moussin', () => {
    let s = newGame(data, 'espèce');
    for (const to of ['village.forest_gate', 'forest.entry']) s = step(s, data, { type: 'move', to }).state;
    const b = s.battle!;
    const flame = b.units.find(u => u.definitionId === 'flameling')!;
    const moss = b.units.find(u => u.definitionId === 'mossling')!;
    flame.hp = moss.hp = 1;
    const actor = b.units.find(u => u.id === 'pestouille')!;
    const rules = battleRules(s, data, b);
    expect(apercuRecrutement(b, actor, moss.id, rules).issue).toBe('garantie');
    expect.soft(apercuRecrutement(b, actor, flame.id, rules).issue).toBe('tirage');
    moss.hp = 0;
    b.rng = [1, 0, 1, 1];
    actor.stats.speed = 999;
    const win = step(s, data, { type: 'battle', commands: [{ type: 'soothe', actorId: actor.id, targetId: flame.id }] }).state;
    expect(win.bestiary).toContain('flameling');
    expect(win.achieved).not.toContain('recruit_mossling');
    expect(win.cleared).not.toContain('forest.entry');
});

function reservePleine() {
    let s = playSlice('graine-1', data, 'v1.0', true, { sansRecrutement: true }).state;
    for (const to of ['village.forest_gate', 'forest.entry']) s = step(s, data, { type: 'move', to }).state;
    s = step(s, data, { type: 'interact' }).state;
    const feu = s.battle!.units.find(u => u.definitionId === 'flameling')!;
    s.reserve = Array.from({ length: 30 }, (_, i) => ({
        id: `flameling#${i + 1}`, definitionId: feu.definitionId, name: 'Flammèche', level: feu.level,
        xp: 0, hp: 1, mp: 0, creature: { stats: feu.stats, element: feu.element }
    }));
    s.bestiary = ['flameling'];
    expect(s.party).toHaveLength(4);
    return deserialize(serialize(s), data);
}

function capturer(s: GameState, jeu = data) {
    const b = s.battle!;
    const cible = b.units.find(u => u.definitionId === 'mossling')!;
    for (const u of b.units) if (u.team === 'enemy' && u !== cible) u.hp = 0;
    cible.hp = 1;
    b.rng = [1, 0, 1, 1];
    b.units.find(u => u.id === 'pestouille')!.stats.speed = 999;
    return step(s, jeu, { type: 'battle', commands: [{ type: 'soothe', actorId: 'pestouille', targetId: cible.id }] });
}

it('quatre actifs et trente en réserve bloquent même le Moussin de quête, puis le camp libère une place', () => {
    const s = reservePleine();
    const refus = capturer(s);
    expect(refus.state.reserve).toHaveLength(30);
    expect(refus.state.party).toHaveLength(4);
    expect(refus.state.bestiary).not.toContain('mossling');
    expect(refus.state.sideQuests?.quest_moussin?.phase).toBe('ACTIVE');
    expect(refus.state.battle!.recruited).toEqual([]);
    expect(narrate(refus.events, data)).toContain('Réserve pleine : libère une place au camp');
    const reprise = deserialize(serialize(refus.state), data);
    expect(reprise).toEqual(refus.state);
    const action = { type: 'release', reserveId: s.reserve[0]!.id } as const;
    expect(step(reprise, data, action).state).toBe(reprise);
    let suite = step(reprise, data, { type: 'battle', commands: partyCommands(reprise, data) }).state;
    expect(suite.battle).toBeNull();
    for (const to of ['forest.glade', 'forest.spring', 'forest.camp']) suite = step(suite, data, { type: 'move', to }).state;
    expect(suite.node).toBe('forest.camp');
    suite = step(suite, data, action).state;
    expect(suite.reserve).toHaveLength(29);
    for (const to of ['forest.spring', 'forest.glade', 'forest.entry']) suite = step(suite, data, { type: 'move', to }).state;
    const fin = capturer(step(suite, data, { type: 'interact' }).state).state;
    expect(fin.sideQuests?.quest_moussin?.phase).toBe('READY');
    expect(fin.bestiary).toContain('mossling');
    expect(fin.reserve).toHaveLength(30);
    expect(fin.party).toHaveLength(4);
    expect(deserialize(serialize(fin), data).reserve.at(-1)).toMatchObject({ definitionId: 'mossling' });
});

it('au camp, seuls les compagnons créatures de réserve peuvent être relâchés', () => {
    const { state } = playSlice('graine-1');
    const camp = { ...state, node: 'forest.camp' };
    const action = { type: 'release', reserveId: state.reserve[0]!.id } as const;
    expect(step(state, data, action).state).toBe(state);
    expect(step(camp, data, action).state.reserve).toHaveLength(0);
    const echange = step(camp, data, { type: 'swap', activeId: 'nox', reserveId: action.reserveId }).state;
    for (const reserveId of ['nox', action.reserveId]) expect(step(echange, data, { ...action, reserveId }).state).toBe(echange);
});

it('une extension explicite à trente et une places conserve physiquement la recrue', () => {
    const jeu = { ...data, rules: { ...data.rules, reserveCapacity: 31 } };
    const fin = capturer(reservePleine(), jeu).state;
    expect(fin.reserve).toHaveLength(31);
    expect(deserialize(serialize(fin), jeu).reserve[30]?.definitionId).toBe('mossling');
    expect(() => deserialize(serialize(fin), data)).toThrow('invalide');
    expect(() => deserialize(serialize(fin))).toThrow('invalide');
});

it('une place active reste disponible même avec trente en réserve', () => {
    const s = reservePleine();
    const retire = s.party.pop()!;
    s.battle!.units = s.battle!.units.filter(u => u.id !== retire.id);
    const fin = capturer(s).state;
    expect(fin.reserve).toHaveLength(30);
    expect(fin.party[3]?.definitionId).toBe('mossling');
});

it('la quête du tutoriel ne réserve aucune place supplémentaire à une autre espèce', () => {
    const s = reservePleine();
    const b = s.battle!;
    const feu = b.units.find(u => u.definitionId === 'flameling')!;
    feu.recruitable = true;
    const rules = { ...battleRules(s, data, b), requiredRecruit: { species: 'mossling', exclusive: false } };
    expect(apercuRecrutement(b, b.units[0]!, feu.id, rules)).toEqual({ issue: 'refusee', raison: 'reserve_full' });
});

it.each(['flameling', 'mossling'])('les deux recrutements dans le même combat valident la quête en commençant par %s', premiere => {
    let s = newGame(data, 'ordre');
    for (const to of ['village.forest_gate', 'forest.entry']) s = step(s, data, { type: 'move', to }).state;
    for (const espece of [premiere, premiere === 'flameling' ? 'mossling' : 'flameling']) {
        const b = s.battle!;
        const cible = b.units.find(u => u.definitionId === espece)!;
        cible.hp = 1;
        b.rng = [1, 0, 1, 1];
        b.units.find(u => u.id === 'pestouille')!.stats.speed = 999;
        const resultat = step(s, data, { type: 'battle', commands: [
            { type: 'soothe', actorId: 'pestouille', targetId: cible.id }
        ] });
        expect(resultat.events).toContainEqual(expect.objectContaining({ type: 'soothed', targetId: cible.id }));
        s = resultat.state;
    }
    expect(s.battle).toBeNull();
    expect(s.bestiary).toEqual(expect.arrayContaining(['mossling', 'flameling']));
    expect(s.achieved).toContain('recruit_mossling');
    expect(s.cleared).toContain('forest.entry');
});

it('deux relances sans capture puis reprise sur la grille et recrutement sans forcer le combat', () => {
    let s = playSlice('graine-1', data, 'v1.0', true, { sansRecrutement: true }).state;
    for (const to of ['village.forest_gate', 'forest.entry']) s = step(s, data, { type: 'move', to }).state;
    const grille = data.mapLocations!['forest.entry']!;
    s = { ...s, grid: grille };
    const or = s.gold;
    for (let essai = 0; essai < 3; essai++) {
        expect(s.grid).toEqual(grille);
        expect(s.sideQuests?.quest_moussin?.phase).toBe('ACTIVE');
        s = step(deserialize(serialize(s), data), data, { type: 'interact' }).state;
        expect(s.battle).not.toBeNull();
        for (let tour = 0; s.battle && tour < 30; tour++) {
            const commands = partyCommands(s, data, { recruitMossling: tour === 0, useResources: true });
            const round = step(s, data, { type: 'battle', commands });
            if (tour === 0) expect(round.events.map(e => e.type)).toContain(essai < 2 ? 'soothe_failed' : 'recruited');
            s = round.state;
        }
        expect(s.battle).toBeNull();
        expect(s.gold).toBe(or);
    }
    expect(s.bestiary).toContain('mossling');
    expect(s.sideQuests?.quest_moussin?.phase).toBe('READY');
});

it('la reprise compte aussi les captures du combat en cours', () => {
    const s = reservePleine();
    const b = s.battle!;
    b.recruited.push(captureEnAttente().battle!.recruited[0]!);
    expect(() => deserialize(serialize(s), data)).toThrow('invalide');
});

it('le journal explique le refus pour réserve pleine', () => {
    expect(narrate([{ type: 'rejected', reason: 'reserve_full' }], data)).toEqual(['Réserve pleine : libère une place au camp']);
});

it('le tutoriel remplit la place active disponible sans dépasser les trente en réserve', () => {
    let s = newGame(data, 'quête');
    s.reserve = reservePleine().reserve;
    for (const to of ['village.forest_gate', 'forest.entry']) s = step(s, data, { type: 'move', to }).state;
    const b = s.battle!;
    const cible = b.units.find(u => u.definitionId === 'mossling')!;
    cible.hp = 1;
    expect(apercuRecrutement(b, b.units[0]!, cible.id, battleRules(s, data, b)).issue).toBe('garantie');
    const fin = deserialize(serialize(capturer(s).state), data);
    expect(fin.achieved).toContain('recruit_mossling');
    expect(fin.party[1]?.definitionId).toBe('mossling');
    expect(fin.reserve).toHaveLength(30);
});

it('[E073] relâcher la créature choisie rend son talisman au sac, même après reprise', () => {
    const { state } = playSlice('graine-1');
    const moussin = state.reserve[0]!;
    const camp = { ...state, node: 'forest.camp', reserve: [
        { ...moussin, id: 'mossling#2' }, moussin, { ...moussin, id: 'mossling#3' }
    ] };
    const actif = step(camp, data, { type: 'swap', activeId: 'nox', reserveId: moussin.id }).state;
    const equipe = step(actif, data, { type: 'equip', memberId: moussin.id, itemId: 'bark_charm' }).state;
    const retour = step(equipe, data, { type: 'swap', activeId: moussin.id, reserveId: 'nox' }).state;
    expect(retour.reserve[1]?.equipment?.accessory).toBe('bark_charm');
    const action = { type: 'release', reserveId: moussin.id } as const;
    const resultat = step(retour, data, action);
    const reprise = deserialize(serialize(resultat.state), data);
    expect(reprise.reserve.map(m => m.id)).toEqual(['mossling#2', 'mossling#3']);
    expect(reprise.inventory.bark_charm).toBe(1);
    expect(resultat.lines).toContain('Talisman d’écorce rejoint le sac.');
    const plein = { ...retour, inventory: { ...retour.inventory, bark_charm: 1 } };
    const refus = step(plein, data, action);
    expect(refus.state).toBe(plein);
    expect(refus.lines.join(' ')).toContain('Libération annulée');
});

it('[E245][E439] Nox attend une place sans valider la quête et rejoint la réserve après reprise', () => {
    let s = newGame(data, 'arrivée');
    for (const to of ['village.inn', 'village.place', 'village.forge', 'village.place']) s = step(s, data, { type: 'move', to }).state;
    s.reserve = reservePleine().reserve;
    s.party.push({ ...s.reserve[0]!, id: 'flameling#31' });
    s.bestiary = ['flameling'];
    const visite = { type: 'move', to: 'village.home' } as const;
    const refus = step(deserialize(serialize(s), data), data, visite);
    expect(refus.state.node).toBe(visite.to);
    expect(refus.state.reserve).toEqual(s.reserve);
    expect(refus.lines.join(' ')).toContain('Réserve pleine');
    expect(refus.state.cleared).not.toContain(visite.to);
    expect(refus.state.achieved).toEqual(s.achieved);
    expect(refus.state.quest).toEqual(s.quest);
    const reprise = deserialize(serialize(refus.state), data);
    const camp = { ...reprise, node: 'forest.camp' };
    const libre = step(camp, data, { type: 'release', reserveId: 'flameling#1' }).state;
    const retour = step({ ...libre, node: 'village.place' }, data, visite);
    const fin = deserialize(serialize(retour.state), data);
    expect(fin.reserve).toHaveLength(30);
    expect(retour.lines).toContainEqual(expect.stringContaining('Reste sur le seuil.'));
    expect(fin.reserve.at(-1)?.id).toBe('nox');
    expect(fin.cleared).toContain(visite.to);
});

function deuxCaptures() {
    const s = reservePleine();
    s.reserve.splice(28);
    s.cleared = s.cleared.filter(node => node !== s.node);
    const b = s.battle!;
    b.recruitCount = s.reserve.length;
    for (const definitionId of ['flameling', 'mossling']) {
        const cible = b.units.find(u => u.definitionId === definitionId)!;
        b.units = b.units.filter(u => u !== cible);
        b.recruited.push({ ...cible, team: 'player', recruitable: true, hp: 1, id: `${definitionId}#${++b.recruitCount}` });
    }
    return s;
}

it.each(['réserve', 'équipe', 'recrue', 'ennemi'] as const)('[E179] refuse une recrue avec un identifiant déjà utilisé (%s)', origine => {
    const s = deuxCaptures();
    const b = s.battle!;
    expect(deserialize(serialize(s), data)).toEqual(s);
    const ids = { réserve: s.reserve[0]!.id, équipe: s.party[0]!.id, recrue: b.recruited[0]!.id,
        ennemi: b.units.find(u => u.team === 'enemy')!.id };
    b.recruited[1]!.id = ids[origine];
    expect(() => deserialize(serialize(s), data)).toThrow('invalide');
});

it('deux captures en attente ne tiennent pas dans la dernière place', () => {
    const s = deuxCaptures();
    s.reserve.push({ ...s.reserve[0]!, id: 'flameling#31' });
    expect(() => deserialize(serialize(s), data)).toThrow('invalide');
});

function captureEnAttente(regles: GameState['rulesetVersion'] = 'v1.0') {
    let s = newGame(data, 'graine-3', regles);
    for (const to of ['village.forest_gate', 'forest.entry']) s = step(s, data, { type: 'move', to }).state;
    const cible = s.battle!.units.find(u => u.definitionId === 'mossling')!;
    cible.hp = 1;
    s.battle!.rng = [1, 0, 1, 1];
    const suite = step(s, data, { type: 'battle', commands: [{ type: 'soothe', actorId: 'pestouille', targetId: cible.id }] }).state;
    expect(suite.battle?.recruited[0]?.definitionId).toBe('mossling');
    return suite;
}

it.each(['espèce', 'non recrutable', 'héros absent', 'niveau impossible', 'statistiques', 'boss', 'KO',
    'élément absent', 'élément inconnu', 'élément différent', 'niveau nul', 'niveau excessif', 'PV', 'PM', 'camp'])('[E248] refuse une capture invalide dès la reprise (%s)', cas => {
    const s = captureEnAttente();
    const r = s.battle!.recruited[0]!;
    switch (cas) {
        case 'non recrutable': r.definitionId = 'groveguard'; break;
        case 'héros absent': r.id = 'borin'; break;
        case 'niveau impossible': r.level = 2; break;
        case 'statistiques': r.stats.attack++; break;
        case 'boss': r.boss = true; break;
        case 'KO': r.hp = 0; break;
        case 'élément absent': Reflect.deleteProperty(r, 'element'); break;
        case 'élément inconnu': Object.assign(r, { element: 'brume' }); break;
        case 'élément différent': r.element = 'fire'; break;
        case 'espèce': r.definitionId = 'inconnue'; break;
        case 'niveau nul': r.level = 0; break;
        case 'niveau excessif': r.level = 51; break;
        case 'PV': r.hp = r.stats.hp + 1; break;
        case 'PM': r.mp = r.stats.mp + 1; break;
        case 'camp': r.team = 'enemy'; break;
    }
    expect(() => deserialize(serialize(s), data)).toThrow(/invalide|inconnu/);
});

it.each(['v1.0', 'slice-1.1'] as const)('[E242] une capture survit à la reprise puis à la sauvegarde après victoire (%s)', regles => {
    const s = captureEnAttente(regles);
    let suite = deserialize(serialize(s), data);
    expect(suite).toEqual(s);
    for (let tour = 0; suite.battle && tour < 20; tour++) {
        suite = step(suite, data, { type: 'battle', commands: partyCommands(suite, data) }).state;
    }
    expect(suite.battle).toBeNull();
    const membre = suite.party.find(m => m.id === s.battle!.recruited[0]!.id)!;
    expect(membre.hp).toBe(maxStats(data, membre).hp);
    expect(deserialize(serialize(suite), data)).toEqual(suite);
});

it.each(['réserve', 'équipe'] as const)('[E179] refuse un ennemi portant un identifiant du groupe (%s)', origine => {
    const s = reservePleine();
    const b = s.battle!;
    const id = origine === 'réserve' ? s.reserve[0]!.id : s.party[0]!.id;
    expect(deserialize(serialize(s), data)).toEqual(s);
    b.units.find(u => u.team === 'enemy')!.id = id;
    expect(() => deserialize(serialize(s), data)).toThrow('invalide');
});

it('[E179] une unité alliée ne peut pas emprunter un identifiant de la réserve', () => {
    const s = reservePleine();
    const allie = s.battle!.units.find(u => u.team === 'player')!;
    allie.id = s.reserve[0]!.id;
    expect(() => deserialize(serialize(s), data)).toThrow('invalide');
});

it.each(['vivant', 'KO', 'définition'] as const)('contrôle la présence et la définition de chaque actif (%s)', cas => {
    const s = reservePleine();
    const b = s.battle!;
    const actif = s.party[1]!;
    const unite = b.units.find(u => u.id === actif.id)!;
    if (cas === 'KO') actif.hp = unite.hp = 0;
    expect(deserialize(serialize(s), data)).toEqual(s);
    if (cas === 'définition') unite.definitionId = s.party[0]!.definitionId;
    else b.units = b.units.filter(u => u !== unite);
    expect(() => deserialize(serialize(s), data)).toThrow('invalide');
});

it.each(['camp', 'espèce inconnue', 'espèce absente', 'espèce interdite'])('contrôle aussi la seconde capture (%s)', cas => {
    const s = deuxCaptures();
    const jeu = structuredClone(data);
    expect(deserialize(serialize(s), jeu)).toEqual(s);
    const seconde = s.battle!.recruited[1]!;
    if (cas === 'camp') seconde.team = 'enemy';
    if (cas === 'espèce inconnue') seconde.definitionId = 'inconnue';
    if (cas === 'espèce absente') Reflect.deleteProperty(jeu.species!, seconde.definitionId);
    if (cas === 'espèce interdite') jeu.species![seconde.definitionId]!.recruitable = false;
    expect(() => deserialize(serialize(s), jeu)).toThrow(/invalide|inconnu/);
});

it.each(['unité', 'membre', 'créature absente'])('exige un élément valide (%s)', cas => {
    const s = reservePleine();
    const membre = s.reserve[0]!;
    if (cas === 'créature absente') delete membre.creature;
    else {
        const cible = cas === 'unité' ? s.battle!.units[0]! : membre.creature!;
        Object.assign(cible, { element: 'brume' });
        expect.soft(() => deserialize(serialize(s), data)).toThrow('invalide');
        Reflect.deleteProperty(cible, 'element');
    }
    expect(() => deserialize(serialize(s), data)).toThrow('invalide');
});

it('accepte le niveau 50 pour une capture de la rencontre et une unité en combat', () => {
    const s = captureEnAttente();
    const jeu = structuredClone(data);
    const r = s.battle!.recruited[0]!;
    const espece = jeu.species![r.definitionId]!;
    const cible = jeu.encounters.forest_intro!.foes.find(f => f.definitionId === r.definitionId)!;
    r.level = cible.level = 50;
    r.stats = cible.stats = statsAt(espece.baseStats, espece.growth, 50);
    const actif = s.party[0]!;
    const unite = s.battle!.units.find(u => u.id === actif.id)!;
    actif.level = unite.level = 50;
    unite.stats = maxStats(jeu, actif);
    expect(deserialize(serialize(s), jeu)).toEqual(s);
});

it('accepte une évolution au niveau 50 dans l’historique', () => {
    const s = reservePleine();
    const membre = s.reserve[0]!;
    const from = membre.definitionId;
    const to = data.species![from]!.evolutions[0]!.targetId;
    membre.level = 50;
    membre.definitionId = to;
    membre.creature = { element: data.species![to]!.element, stats: maxStats(data, membre) };
    membre.history = [{ from, to, level: 50 }];
    expect(deserialize(serialize(s), data)).toEqual(s);
});

it('refuse une reprise qui écrêterait les PV d’une recrue dans le format courant', () => {
    const s = reservePleine();
    const m = s.reserve[0]!;
    m.hp = maxStats(data, m).hp + 1;
    expect(m.hp).toBeLessThanOrEqual(m.creature!.stats.hp);
    expect(() => deserialize(serialize(s), data)).toThrow('invalide');
});

it('refuse une capture interdite lors de la relance du tutoriel', () => {
    const s = deuxCaptures();
    s.cleared.push(s.node);
    expect(() => deserialize(serialize(s), data)).toThrow('invalide');
});

it.each(['drapeau', 'maîtrise'])('respecte le verrou de recrutement de la rencontre (%s)', cas => {
    const s = captureEnAttente();
    const jeu = structuredClone(data);
    const event = jeu.nodes[s.node]!.event!;
    if (event.kind !== 'battle') throw new Error('Combat attendu');
    event.recruitment = { flag: 'accord', minMastery: 1000 };
    if (cas === 'maîtrise') s.flags.push('accord');
    else event.recruitment.minMastery = 0;
    expect(() => deserialize(serialize(s), jeu)).toThrow('invalide');
});

it.each(['niveau', 'élément', 'PV', 'PM'])('refuse un allié incompatible avec son actif (%s)', cas => {
    const s = captureEnAttente();
    const u = s.battle!.units.find(unite => unite.team === 'player')!;
    if (cas === 'niveau') u.level++;
    if (cas === 'élément') u.element = 'ice';
    if (cas === 'PV') u.hp = ++u.stats.hp;
    if (cas === 'PM') u.mp = ++u.stats.mp;
    expect(() => deserialize(serialize(s), data)).toThrow('invalide');
});
