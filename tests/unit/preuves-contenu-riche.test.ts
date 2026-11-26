// Preuves de contenu riche : gardes contre le remplissage et cohérence du contenu de la première aventure. Le plan
// docs/game-rules/plan-de-contenu.md fixe chaque seuil et le justifie. Le parcours du bot et le modèle de rythme sont
// ceux de rythme-modele.ts, partagés avec rythme-joueur.
// Une garde déjà vraie est un test normal, avec sa contre-épreuve : la même vérification, sur une copie altérée en
// mémoire, trouve l'erreur. Un oracle « [Exxx à coder] » vérifie ce qui n'existe pas encore : il est en `it.fails`, et
// sa contre-épreuve inverse montre qu'un exemple conforme le fait passer.
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { resolveBossId } from '@pestouille/content';
import { newPuzzle, press, reachable, resolveRound, solved, type Battle, type SwitchesState, type Unit, type WorldGraph } from '@pestouille/engine';
import { loadContent } from '../../scripts/load-content.ts';
import { battle, rules, unit } from './helpers';
import { constantes, DOC, estimer, mots, type Estimation, type Pas } from './rythme-modele';
import { data } from './slice-bot';

const PLAN = 'docs/game-rules/plan-de-contenu.md';

interface Choix { id: string; lines?: string[] }
interface Evenement { kind: string; speaker?: string; encounter?: string; puzzle?: string; layout?: string; lines?: string[]; choices?: Choix[] }
interface EvenementDeQuete { id: string; questId: string; dialogueId?: string; event: Evenement }
interface Noeud { name: string; dialogueId?: string; event?: Evenement; questEvents?: EvenementDeQuete[] }
interface Scene {
    boss: string; heroes: Record<string, { name: string }>; nodes: Record<string, Noeud>;
    summons: Record<string, { creatureId: string }>;
    mvpEncounters?: Record<string, { reinforcements: { creatureId: string }[] }>;
}
type Dico = Record<string, { fr?: string[]; en?: string[] }>;
interface Personnage { nom: string; lieu?: string }
interface Rencontre { id: string; regionId?: string; enemies: { creatureId: string; level: number }[] }
interface Objectif { kind: string; targetId: string; questId?: string }
interface Quete { id: string; objectives: Objectif[] }
interface Lieu { mapId: string; objectives: Objectif[] }
interface Graphe { regions: Record<string, string[]>; transitions: string[][]; checkpoints: string[] }
interface Monde { start: string; gates: { target: string }[]; grants: Record<string, string> }

const lireJson = (chemin: string): unknown => JSON.parse(readFileSync(chemin, 'utf8'));
const dossier = (chemin: string): unknown[] => readdirSync(chemin).filter(f => f.endsWith('.json')).sort()
    .map(f => lireJson(join(chemin, f)));
const copie = <T>(x: T): T => structuredClone(x);

const scene = lireJson('content/scenes/first_flame.json') as Scene;
const dico = lireJson('content/dialogues/first_flame.json') as Dico;
const FICHIER_HABITANTS = 'content/dialogues/personnages.json';
const habitants = existsSync(FICHIER_HABITANTS) ? lireJson(FICHIER_HABITANTS) as Record<string, Personnage> : {};
const graphe = lireJson('content/world/world_graph.json') as Graphe;
const monde = lireJson('content/world/first_flame.json') as Monde;
const lieux = lireJson('content/world/mvp-locations.json') as Record<string, Lieu>;
const contenu = loadContent('content');
const rencontres = [...contenu.encounters as Rencontre[], ...(dossier('content/v1.0/encounters') as Rencontre[])];
const quetes = dossier('content/v1.0/quests') as Quete[];
const objets = new Set([...(contenu.items as { id: string }[]), ...(dossier('content/v1.0/items') as { id: string }[])].map(i => i.id));
/** Les douze ennemis du MVP : la copie de la spec dans content/v1.0/creatures. */
const sourceCreatures = dossier('content/v1.0/creatures') as { id: string; recruitable: boolean }[];
const MVP = new Set(sourceCreatures.map(c => c.id));
const RECRUTABLES = new Set(sourceCreatures.filter(c => c.recruitable).map(c => c.id));
const BOSS = 'roncier';
const ZONES = ['village', 'forest', 'temple'];
// Le parvis du temple (façade peinte) est une carte de la zone du temple (décision David 26/11, bouton).
const CARTES = ['village_lucioles_overworld', 'foret_murmures_overworld', 'foret_murmures_dungeon', 'foret_murmures_parvis'];
const REGIONS_DE_RENCONTRE = ['village_lucioles', 'foret_murmures'];
const QUETES_SECONDAIRES = quetes.map(q => q.id).filter(id => id !== 'quest_first_flame');

let estimation: Estimation | undefined;
const parcours = (): Estimation => estimation ??= estimer(constantes(readFileSync(DOC, 'utf8')));

/** Les événements d'un nœud : le sien, puis ses événements de quête (contrat du plan, section 4). */
const evenements = (n: Noeud): { dialogueId?: string; event?: Evenement }[] =>
    [{ ...(n.dialogueId === undefined ? {} : { dialogueId: n.dialogueId }), ...(n.event === undefined ? {} : { event: n.event }) },
        ...(n.questEvents ?? [])];

// ---------------------------------------------------------------- distribution et répliques

/** La spec nomme deux personnages hors du groupe ; les héros viennent de la scène, les habitants du fichier dédié. */
const DISTRIBUTION_SPEC: Record<string, Personnage> = { eglantine: { nom: 'Églantine' }, seigneur_des_brumes: { nom: 'Seigneur des Brumes' } };
const distribution = (s: Scene, h: Record<string, Personnage>): Record<string, Personnage> => ({
    ...Object.fromEntries(Object.entries(s.heroes).map(([id, hero]) => [id, { nom: hero.name }])), ...DISTRIBUTION_SPEC, ...h
});
/** « Nom : réplique » ; une ligne sans ce préfixe est de la narration. */
// L'espace avant le deux-points peut être ordinaire ou insécable (typographie française).
export const locuteur = (ligne: string): string | undefined => /^(\p{Lu}[\p{L}' -]{0,38}?)[ \u00a0\u202f]: /u.exec(ligne)?.[1];

export function erreursDialogues(s: Scene, d: Dico, h: Record<string, Personnage>): string[] {
    const erreurs: string[] = [];
    const casting = distribution(s, h);
    const noms = new Set(Object.values(casting).map(p => p.nom));
    for (const [id, n] of Object.entries(s.nodes)) {
        for (const { dialogueId, event } of evenements(n)) {
            if (dialogueId !== undefined) {
                const entree = d[dialogueId];
                if (!entree?.fr?.length) erreurs.push(`${id} : dialogue absent ${dialogueId}`);
                else if (entree.en?.length !== entree.fr.length) erreurs.push(`${dialogueId} : version anglaise absente ou incomplète`);
            }
            if (event?.speaker !== undefined && !noms.has(event.speaker)) erreurs.push(`${id} : locuteur absent ${event.speaker}`);
        }
    }
    for (const [id, entree] of Object.entries(d)) {
        for (const ligne of entree.fr ?? []) {
            const nom = locuteur(ligne);
            if (nom !== undefined && !noms.has(nom)) erreurs.push(`${id} : personnage absent « ${nom} »`);
        }
    }
    for (const [id, p] of Object.entries(h)) {
        if (p.lieu !== undefined && !Object.hasOwn(s.nodes, p.lieu)) erreurs.push(`${id} : lieu absent ${p.lieu}`);
    }
    return erreurs;
}

// ---------------------------------------------------------------- ennemis

export function erreursEnnemis(s: Scene, liste: Rencontre[], creatures: string[], bosses: string[], journal: Pas[]): string[] {
    const erreurs: string[] = [];
    const hors = (ou: string, id: string): void => { if (!MVP.has(id)) erreurs.push(`${ou} : ennemi hors du MVP ${id}`); };
    const detour = (s.nodes['forest.pond']?.event?.kind === 'battle' ? s.nodes['forest.pond'].event.encounter : undefined);
    for (const id of creatures) if (id !== 'sporillon') hors('content/creatures', id);
    for (const r of liste) for (const e of r.enemies) {
        if (r.id !== detour || r.id !== 'veille_des_spores' || e.creatureId !== 'sporillon') hors(`rencontre ${r.id}`, e.creatureId);
    }
    for (const [id, m] of Object.entries(s.mvpEncounters ?? {})) for (const e of m.reinforcements) hors(`renforts ${id}`, e.creatureId);
    for (const [id, invocation] of Object.entries(s.summons)) hors(`invocation ${id}`, invocation.creatureId);
    if (s.boss !== BOSS || bosses.some(b => b !== BOSS)) erreurs.push(`boss hors du MVP : ${[s.boss, ...bosses].join(', ')}`);
    const connues = new Set(liste.map(r => r.id));
    for (const [id, n] of Object.entries(s.nodes)) {
        for (const { event } of evenements(n)) {
            if (event?.kind === 'battle' && !connues.has(event.encounter ?? '')) erreurs.push(`${id} : rencontre absente ${event.encounter}`);
        }
    }
    for (const pas of journal) for (const e of pas.combat?.ennemis ?? []) if (e !== BOSS) hors(`combat joué en ${pas.noeud}`, e);
    return erreurs;
}

// ---------------------------------------------------------------- zones et lieux

interface Monde3 { s: Scene; graphe: Graphe; monde: Monde; lieux: Record<string, Lieu>; cartes: string[]; liste: Rencontre[]; journal: Pas[] }

export function erreursZones({ s, graphe: g, monde: w, lieux: l, cartes, liste, journal }: Monde3): string[] {
    const erreurs: string[] = [];
    const noeud = (ou: string, id: string): void => {
        if (!ZONES.includes(id.split('.')[0] ?? '')) erreurs.push(`${ou} : zone hors du MVP ${id}`);
        else if (!Object.hasOwn(s.nodes, id)) erreurs.push(`${ou} : lieu absent ${id}`);
    };
    for (const id of Object.keys(s.nodes)) if (!ZONES.includes(id.split('.')[0] ?? '')) erreurs.push(`scène : zone hors du MVP ${id}`);
    for (const [region, membres] of Object.entries(g.regions)) for (const m of membres) noeud('graphe', `${region}.${m}`);
    for (const t of g.transitions) for (const id of t) noeud('transition', id);
    for (const id of g.checkpoints) noeud('point de reprise', id);
    noeud('départ', w.start);
    for (const gate of w.gates) noeud('porte', gate.target);
    for (const id of Object.keys(w.grants)) noeud('octroi', id);
    for (const [id, lieu] of Object.entries(l)) {
        noeud('mvp-locations', id);
        if (!CARTES.includes(lieu.mapId)) erreurs.push(`${id} : carte hors du MVP ${lieu.mapId}`);
    }
    for (const id of cartes) if (!CARTES.includes(id)) erreurs.push(`données : carte hors du MVP ${id}`);
    for (const r of liste) {
        if (r.regionId !== undefined && !REGIONS_DE_RENCONTRE.includes(r.regionId)) erreurs.push(`rencontre ${r.id} : région hors du MVP ${r.regionId}`);
    }
    for (const pas of journal) noeud('parcours joué', pas.noeud);
    return erreurs;
}

// ---------------------------------------------------------------- objectifs

export function erreursObjectifs(s: Scene, qs: Quete[], l: Record<string, Lieu>, liste: Rencontre[], h: Record<string, Personnage>): string[] {
    const erreurs: string[] = [];
    const casting = distribution(s, h);
    const rencontresConnues = new Set(liste.map(r => r.id));
    const enigmes = new Set(['blocks', 'switches', ...Object.values(s.nodes).flatMap(n => evenements(n))
        .flatMap(({ event }) => event?.kind === 'puzzle' ? [event.layout ?? event.puzzle ?? ''] : [])]);
    const explorables = new Set([...CARTES, ...Object.values(l).flatMap(lieu => lieu.objectives)
        .filter(o => o.kind === 'explore').map(o => o.targetId)]);
    const quetesConnues = new Set(qs.map(q => q.id));
    const vise = (ou: string, o: Objectif): void => {
        const ok = ({
            talk: () => Object.hasOwn(casting, o.targetId),
            defeat: () => rencontresConnues.has(o.targetId) || resolveBossId(o.targetId) === BOSS,
            kill: () => rencontresConnues.has(o.targetId),
            collect: () => objets.has(o.targetId),
            solve: () => enigmes.has(o.targetId),
            recruit: () => RECRUTABLES.has(o.targetId),
            visit: () => explorables.has(o.targetId),
            explore: () => true
        } as Record<string, () => boolean>)[o.kind];
        if (!ok) erreurs.push(`${ou} : objectif inconnu ${o.kind}`);
        else if (!ok()) erreurs.push(`${ou} : ${o.kind} vise une cible absente ${o.targetId}`);
        if (o.questId !== undefined && !quetesConnues.has(o.questId)) erreurs.push(`${ou} : quête absente ${o.questId}`);
    };
    for (const q of qs) for (const o of q.objectives) vise(q.id, o);
    for (const [id, lieu] of Object.entries(l)) for (const o of lieu.objectives) vise(id, o);
    for (const n of Object.values(s.nodes)) for (const qe of n.questEvents ?? []) {
        if (!quetesConnues.has(qe.questId)) erreurs.push(`${qe.id} : quête absente ${qe.questId}`);
    }
    return erreurs;
}

// ---------------------------------------------------------------- remplissage

/** Les lignes de dialogue écrites : le dictionnaire en français et les lignes des événements de la scène. */
export function lignesDupliquees(s: Scene, d: Dico): string[] {
    const lignes = [...Object.values(d).flatMap(e => e.fr ?? []),
        ...Object.values(s.nodes).flatMap(n => evenements(n)).flatMap(({ event }) =>
            [...event?.lines ?? [], ...(event?.choices ?? []).flatMap(c => c.lines ?? [])])];
    const vues = new Set<string>(), doubles = new Set<string>();
    for (const brute of lignes) {
        const ligne = brute.trim().replace(/\s+/g, ' ');
        if (vues.has(ligne)) doubles.add(ligne);
        vues.add(ligne);
    }
    return [...doubles];
}

/** Les rencontres jouées. Une reprise (même lieu, même groupe, sans autre combat entre les deux) en est une seule. */
export function rencontresJouees(journal: Pas[]): { noeud: string; groupe: string }[] {
    const out: { noeud: string; groupe: string }[] = [];
    for (const pas of journal) {
        if (!pas.combat) continue;
        const groupe = [...pas.combat.ennemis].sort().join('+');
        const derniere = out.at(-1);
        if (derniere?.noeud === pas.noeud && derniere.groupe === groupe) continue;
        out.push({ noeud: pas.noeud, groupe });
    }
    return out;
}

export function partRepetee(liste: { groupe: string }[]): number {
    const vus = new Set<string>();
    let repetees = 0;
    for (const { groupe } of liste) { if (vus.has(groupe)) repetees++; vus.add(groupe); }
    return liste.length === 0 ? 0 : repetees / liste.length;
}

interface Parts { combat: number; trajets: number }
/** Combat : la saisie et la lecture de la narration qu'il émet. Trajets : l'ordre « Aller vers » et la marche. */
export function parts(e: Pick<Estimation, 'postes' | 'total_s' | 'journal'>, motsParMinute: number): Parts {
    const motsCombat = e.journal.filter(p => p.poste === 'combat_s').flatMap(p => p.lignes).reduce((n, l) => n + mots(l), 0);
    return {
        combat: (e.postes.combat_s + motsCombat / motsParMinute * 60) / e.total_s,
        trajets: (e.postes.trajets_s + e.postes.deplacement_s) / e.total_s
    };
}

/** Les quêtes secondaires sans dialogue propre ni rencontre ou énigme propre jouée par le bot. */
export function quetesSansContenuPropre(s: Scene, d: Dico, liste: Rencontre[], ids: string[], journal: Pas[]): string[] {
    const usages = new Map<string, number>();
    const compter = (cle: string): void => { usages.set(cle, (usages.get(cle) ?? 0) + 1); };
    const cles = (dialogueId: string | undefined, event: Evenement | undefined): string[] => [
        ...(dialogueId === undefined ? [] : [`dialogue:${dialogueId}`]),
        ...(event?.kind === 'battle' ? [`rencontre:${event.encounter}`] : []),
        ...(event?.kind === 'puzzle' && event.layout !== undefined ? [`enigme:${event.layout}`] : [])
    ];
    for (const n of Object.values(s.nodes)) for (const { dialogueId, event } of evenements(n)) cles(dialogueId, event).forEach(compter);
    const groupes = new Map(liste.map(r => [r.id, r.enemies.map(e => e.creatureId).sort().join('+')]));
    const lignesJouees = new Set(journal.flatMap(p => p.lignes));
    const combatsJoues = new Set(rencontresJouees(journal).map(r => `${r.noeud}|${r.groupe}`));
    const joue = (noeud: string, qe: EvenementDeQuete): boolean => {
        if (qe.event.kind === 'battle') return combatsJoues.has(`${noeud}|${groupes.get(qe.event.encounter ?? '')}`);
        const premiere = qe.dialogueId === undefined ? qe.event.lines?.[0] : d[qe.dialogueId]?.fr?.[0];
        return premiere !== undefined && lignesJouees.has(premiere);
    };
    return ids.filter(q => !Object.entries(s.nodes).some(([noeud, n]) => (n.questEvents ?? []).some(qe => qe.questId === q
        && cles(qe.dialogueId, qe.event).some(cle => usages.get(cle) === 1) && joue(noeud, qe))));
}

// ---------------------------------------------------------------- budget du plan

/** Recalcule le tableau de budget du plan depuis les constantes du modèle ; rend les écarts et le total. */
export function verifierBudget(plan: string, c: Record<string, number>): { erreurs: string[]; total: number; combat: number; trajets: number } {
    const k = (cle: string): number => {
        const v = c[cle];
        if (v === undefined) throw new Error(`constante absente : ${cle}`);
        return v;
    };
    const clic = k('pointer_s') + k('clic_s'), decision = k('preparation_mentale_s') + clic;
    const lignes = plan.split('\n');
    const entete = lignes.findIndex(l => l.startsWith('| Ligne | Mots |'));
    if (entete < 0) return { erreurs: ['tableau de budget absent'], total: 0, combat: 0, trajets: 0 };
    const nombre = (x: string): number => Number(x.trim().replace(',', '.'));
    const erreurs: string[] = [];
    const somme = [0, 0, 0, 0, 0, 0];
    let total = 0, combat = 0, trajets = 0, totalAffiche: number[] | undefined;
    for (const ligne of lignes.slice(entete + 2)) {
        if (!ligne.startsWith('|')) break;
        const [nom = '', ...cellules] = ligne.split('|').slice(1, -1).map(x => x.trim());
        const v = cellules.map(nombre);
        if (nom === '**Total**') { totalAffiche = v; continue; }
        const [m = 0, cmd = 0, h = 0, d = 0, r = 0, o = 0] = v;
        v.slice(0, 6).forEach((x, i) => { somme[i] = (somme[i] ?? 0) + x; });
        const lecture = (m + cmd * k('mots_par_commande')) / k('lecture_mots_par_minute') * 60;
        const saisie = cmd * (decision + k('clics_par_commande') * clic);
        const menus = d * decision + r * clic + o * (decision + clic);
        const marche = h * (decision + (k('cases_par_trajet') - 1) * k('pas_ms') / 1000);
        const attendu = [lecture, saisie, menus, marche, lecture + saisie + menus + marche].map(x => x / 60);
        attendu.forEach((x, i) => {
            if (Math.abs(x - (v[6 + i] ?? NaN)) > 0.0051) erreurs.push(`${nom} : colonne ${7 + i} = ${v[6 + i]}, recalculé ${x.toFixed(3)}`);
        });
        total += attendu[4]!;
        combat += saisie + cmd * k('mots_par_commande') / k('lecture_mots_par_minute') * 60;
        trajets += marche;
    }
    if (!totalAffiche) erreurs.push('ligne Total absente');
    else {
        const affiche = totalAffiche;
        somme.forEach((x, i) => { if (affiche[i] !== x) erreurs.push(`Total : colonne ${i + 1} = ${affiche[i]}, somme ${x}`); });
        if (Math.abs((totalAffiche[10] ?? NaN) - total) > 0.0051) erreurs.push(`Total affiché ${totalAffiche[10]}, recalculé ${total.toFixed(3)}`);
    }
    return { erreurs, total, combat: combat / 60 / total, trajets: trajets / 60 / total };
}

// ================================================================ tests

const motsParMinute = (): number => constantes(readFileSync(DOC, 'utf8')).lecture_mots_par_minute ?? NaN;

describe('remplissage : la profondeur vient du contenu', () => {
    it('[E046][E304] les trajets et la marche pèsent au plus 20 % de la partie', () => {
        expect(parts(parcours(), motsParMinute()).trajets).toBeLessThanOrEqual(0.2);
    });
    it('[E046][E304] le combat, saisie et narration, pèse au plus 40 % de la partie', () => {
        expect(parts(parcours(), motsParMinute()).combat).toBeLessThanOrEqual(0.4);
    });
    it('contre-épreuve inverse des parts : la répartition visée par le plan passe les deux seuils', () => {
        const plan = verifierBudget(readFileSync(PLAN, 'utf8'), { ...constantes(readFileSync(DOC, 'utf8')), ...constantes(readFileSync(PLAN, 'utf8')) });
        expect(plan.combat).toBeLessThanOrEqual(0.4);
        expect(plan.trajets).toBeLessThanOrEqual(0.2);
        // Le calcul des parts lit bien le journal : un parcours fait d'un trajet et d'un combat se partage selon leurs temps.
        const e = { total_s: 100, postes: { lecture_s: 0, combat_s: 30, menus_s: 0, trajets_s: 10, deplacement_s: 5 },
            journal: [{ poste: 'combat_s', lignes: Array.from({ length: 10 }, () => 'un deux trois quatre cinq six sept huit neuf dix') } as Pas] };
        expect(parts(e, 100)).toEqual({ combat: (30 + 60) / 100, trajets: 0.15 });
    });

    it('au plus 25 % des rencontres jouées opposent un groupe déjà vu', () => {
        const liste = rencontresJouees(parcours().journal);
        expect(liste.length).toBeGreaterThan(0);
        expect(partRepetee(liste)).toBeLessThanOrEqual(0.25);
    });
    it('contre-épreuve : un groupe recopié ailleurs compte comme répété, une reprise après défaite non', () => {
        const pas = (noeud: string, ennemis: string[]): Pas => ({ noeud, combat: { ennemis }, poste: 'combat_s', lignes: [] } as unknown as Pas);
        const reprise = [pas('a', ['x', 'y']), pas('a', ['y', 'x']), pas('b', ['z'])];
        expect(rencontresJouees(reprise)).toHaveLength(2);
        expect(partRepetee(rencontresJouees(reprise))).toBe(0);
        const copies = [pas('a', ['x', 'y']), pas('b', ['y', 'x']), pas('c', ['z'])];
        expect(partRepetee(rencontresJouees(copies))).toBeCloseTo(1 / 3);
        expect(partRepetee(rencontresJouees(copies))).toBeGreaterThan(0.25);
    });

    it('aucune ligne de dialogue n\'est dupliquée mot pour mot', () => {
        expect(lignesDupliquees(scene, dico)).toEqual([]);
    });
    it('contre-épreuve : une réplique recopiée, au dictionnaire ou dans un événement, est trouvée', () => {
        const d = copie(dico);
        const premiere = Object.values(d)[0]!.fr![0]!;
        d.copie = { fr: [`${premiere}  `], en: ['copy'] };
        expect(lignesDupliquees(scene, d)).toEqual([premiere.replaceAll('\u00a0', ' ')]);
        const s = copie(scene);
        const repos = s.nodes['village.clinic']!.event!.lines![0]!;
        s.nodes['forest.camp']!.event!.lines = [repos];
        expect(lignesDupliquees(s, dico)).toEqual([repos]);
    });

    it('[E999] chaque quête secondaire a un dialogue, une rencontre ou une énigme à elle, et le bot le joue', () => {
        expect(quetesSansContenuPropre(scene, dico, rencontres, QUETES_SECONDAIRES, parcours().journal)).toEqual([]);
    });
    it('contre-épreuve inverse : un événement de quête propre et joué satisfait l\'oracle, un contenu partagé non', () => {
        expect(QUETES_SECONDAIRES).toHaveLength(14);
        const s = copie(scene);
        const d = { ...copie(dico), q_propre: { fr: ['Nox : Une ligne à moi.'], en: ['Nox: A line of my own.'] } };
        s.nodes['forest.glade']!.questEvents = [
            { id: 'e1', questId: 'quest_oree', dialogueId: 'q_propre', event: { kind: 'talk', speaker: 'Nox', lines: [] } },
            // La rencontre de la quête principale n'est pas propre : un autre événement la référence déjà.
            { id: 'e2', questId: 'quest_camp', event: { kind: 'battle', encounter: 'forest_glade' } }
        ];
        const joue = [{ noeud: 'forest.glade', lignes: ['Nox : Une ligne à moi.'], poste: 'menus_s' } as Pas,
            { noeud: 'forest.glade', combat: { ennemis: ['gustling', 'dewdrop'] }, poste: 'combat_s', lignes: [] } as unknown as Pas];
        expect(quetesSansContenuPropre(s, d, rencontres, ['quest_oree', 'quest_camp'], joue)).toEqual(['quest_camp']);
        // Écrit mais jamais affiché par le parcours : la quête n'a pas de contenu joué.
        expect(quetesSansContenuPropre(s, d, rencontres, ['quest_oree'], [])).toEqual(['quest_oree']);
    });
});

// E388 exige trois énigmes au temple ; la tranche n'en résout que deux (blocs, interrupteurs). La troisième est la
// fresque du plan de contenu.
const RESOLUE = 'Énigme résolue : un passage s\'ouvre.';
export const enigmesResolues = (journal: Pas[]): string[] =>
    [...new Set(journal.filter(p => p.noeud.startsWith('temple.') && p.lignes.includes(RESOLUE)).map(p => p.noeud))].sort();

const ENIGMES_DU_TEMPLE = ['blocks_solved', 'switches_solved', 'fresque_solved'];
const cleOuverte = (g: WorldGraph, drapeaux: string[]): boolean => reachable(g, 'temple.hall', drapeaux).includes('temple.key');
// Plus petit nombre d'appuis qui résout l'énigme des interrupteurs, par parcours en largeur (Infinity si impossible).
export function appuisMinimum(depart: SwitchesState): number {
    const vus = new Set([depart.on.join()]);
    let rang = [depart];
    for (let n = 0; rang.length > 0; n++) {
        if (rang.some(e => solved(e))) return n;
        rang = rang.flatMap(e => e.on.map((_, i) => press(e, i))).filter(e => !vus.has(e.on.join()) && vus.add(e.on.join()));
    }
    return Infinity;
}

describe('le temple et ses énigmes', () => {
    // Ne prouve pas E388 seul : la fresque peut être facultative. Les deux oracles suivants l'exigent sur le chemin.
    it('le bot résout trois énigmes distinctes au temple', () => {
        expect(enigmesResolues(parcours().journal)).toHaveLength(3);
    });
    it('contre-épreuve inverse : trois résolutions sur trois salles passent, deux non', () => {
        const pas = (noeud: string) => ({ noeud, lignes: [RESOLUE], poste: 'menus_s' }) as unknown as Pas;
        expect(enigmesResolues([pas('temple.blocks'), pas('temple.switches'), pas('temple.hall')])).toHaveLength(3);
        expect(enigmesResolues([pas('temple.blocks'), pas('temple.switches'), pas('temple.blocks')])).toHaveLength(2);
    });
    // E388 « trois énigmes, clé » : la clé ne s'atteint qu'après les trois. La fresque est obligatoire.
    it('[E388] la salle de la clé reste fermée tant que la fresque n\'est pas résolue', () => {
        expect(cleOuverte(data.world, ['party_four', 'blocks_solved', 'switches_solved'])).toBe(false);
        expect(cleOuverte(data.world, ['party_four', ...ENIGMES_DU_TEMPLE])).toBe(true);
    });
    it('contre-épreuve inverse : une porte de la clé qui demande la fresque satisfait l\'oracle', () => {
        const g = { ...data.world, gates: [...data.world.gates, { target: 'temple.key', requires: 'fresque_solved' }] };
        expect(cleOuverte(g, ['party_four', 'blocks_solved', 'switches_solved'])).toBe(false);
        expect(cleOuverte(g, ['party_four', ...ENIGMES_DU_TEMPLE])).toBe(true);
    });

    // Pour un enfant de CE2 : deux ou trois appuis, pas un seul, pas un casse-tête.
    it('[E388] la fresque demande deux ou trois appuis, jamais un seul', () => {
        const fresque = newPuzzle('switches', 'fresque') as SwitchesState;
        expect(solved(fresque), 'la fresque n\'est pas résolue au départ').toBe(false);
        expect(appuisMinimum(fresque)).toBeGreaterThanOrEqual(2);
        expect(appuisMinimum(fresque)).toBeLessThanOrEqual(3);
    });
    it('contre-épreuve inverse : trois lanternes [éteinte, allumée, éteinte] demandent deux appuis ; toutes éteintes, un seul', () => {
        expect(appuisMinimum({ kind: 'switches', on: [false, true, false], presses: 0 })).toBe(2);
        expect(appuisMinimum({ kind: 'switches', on: [false, false, false], presses: 0 })).toBe(1);
    });
});

describe('cohérence du contenu', () => {
    it('le locuteur se lit avec une espace ordinaire ou insécable avant le deux-points, et pas sans espace', () => {
        expect(locuteur('Borin : Je passe devant.')).toBe('Borin');
        expect(locuteur('Borin\u00a0: Je passe devant.')).toBe('Borin');
        expect(locuteur('Borin\u202f: Je passe devant.')).toBe('Borin');
        expect(locuteur('Note: rien.')).toBeUndefined();
    });
    it('chaque dialogue existe en français et en anglais, et chaque locuteur appartient à la distribution', () => {
        expect(erreursDialogues(scene, dico, habitants)).toEqual([]);
    });
    it('contre-épreuve : un locuteur inconnu, un dialogue absent ou un habitant sans lieu sont trouvés', () => {
        const d = copie(dico);
        d.intrus = { fr: ['Gobelin : Bonjour.'], en: ['Goblin: Hello.'] };
        expect(erreursDialogues(scene, d, habitants)).toEqual(['intrus : personnage absent « Gobelin »']);
        const s = copie(scene);
        s.nodes['village.inn']!.dialogueId = 'inexistant';
        expect(erreursDialogues(s, dico, habitants)).toContain('village.inn : dialogue absent inexistant');
        expect(erreursDialogues(scene, dico, { ...habitants, ermite: { nom: 'Ermite', lieu: 'grottes.entree' } }))
            .toContain('ermite : lieu absent grottes.entree');
    });

    it('le parcours de référence garde ses douze ennemis et le Roncier, avec Sporillon dans son détour facultatif', () => {
        expect(MVP.size).toBe(12);
        const bosses = (contenu.bosses as { id: string }[]).map(b => b.id);
        const creatures = (contenu.creatures as { id: string }[]).map(c => c.id);
        expect(erreursEnnemis(scene, rencontres, creatures, bosses, parcours().journal)).toEqual([]);
    });
    it('contre-épreuve : un ennemi étranger, une rencontre absente ou un second boss sont trouvés', () => {
        const liste = [...rencontres, { id: 'intrus', regionId: 'foret_murmures', enemies: [{ creatureId: 'gobelin', level: 3 }] }];
        expect(erreursEnnemis(scene, liste, [], [BOSS], [])).toEqual(['rencontre intrus : ennemi hors du MVP gobelin']);
        expect(erreursEnnemis(scene, [...rencontres, {
            id: 'intrus', regionId: 'foret_murmures', enemies: [{ creatureId: 'sporillon', level: 3 }]
        }], [], [BOSS], [])).toEqual(['rencontre intrus : ennemi hors du MVP sporillon']);
        const s = copie(scene);
        s.nodes['forest.camp']!.questEvents = [{ id: 'x', questId: 'quest_camp', event: { kind: 'battle', encounter: 'inconnue' } }];
        expect(erreursEnnemis(s, rencontres, [], [BOSS], [])).toEqual(['forest.camp : rencontre absente inconnue']);
        expect(erreursEnnemis(scene, rencontres, [], [BOSS, 'hydre'], [])).toHaveLength(1);
        const joue = [{ noeud: 'forest.glade', combat: { ennemis: ['golem'] } } as unknown as Pas];
        expect(erreursEnnemis(scene, rencontres, [], [BOSS], joue)).toEqual(['combat joué en forest.glade : ennemi hors du MVP golem']);
    });

    it('aucune zone hors des trois du MVP : nœuds, graphe, cartes, rencontres et parcours joué', () => {
        expect(erreursZones({ s: scene, graphe, monde, lieux, cartes: Object.keys(data.maps ?? {}), liste: rencontres,
            journal: parcours().journal })).toEqual([]);
    });
    it('contre-épreuve : un nœud, une carte ou une région de rencontre hors du MVP sont trouvés', () => {
        const base = { s: scene, graphe, monde, lieux, cartes: CARTES, liste: rencontres, journal: [] as Pas[] };
        const s = copie(scene);
        s.nodes['grottes.entree'] = { name: 'Entrée des grottes' };
        expect(erreursZones({ ...base, s })).toEqual(['scène : zone hors du MVP grottes.entree']);
        expect(erreursZones({ ...base, cartes: [...CARTES, 'grottes_cristal_overworld'] }))
            .toEqual(['données : carte hors du MVP grottes_cristal_overworld']);
        const l = { ...copie(lieux), 'forest.glade': { ...lieux['forest.glade']!, mapId: 'marais_endormis_overworld' } };
        expect(erreursZones({ ...base, lieux: l })).toEqual(['forest.glade : carte hors du MVP marais_endormis_overworld']);
        expect(erreursZones({ ...base, liste: [{ id: 'r', regionId: 'tour_vents', enemies: [] }] }))
            .toEqual(['rencontre r : région hors du MVP tour_vents']);
        expect(erreursZones({ ...base, journal: [{ noeud: 'forest.cave' } as Pas] })).toEqual(['parcours joué : lieu absent forest.cave']);
    });

    it('chaque objectif de quête vise un personnage, une rencontre, un objet, une énigme ou un lieu qui existe', () => {
        expect(erreursObjectifs(scene, quetes, lieux, rencontres, habitants)).toEqual([]);
    });
    it('contre-épreuve : un objectif qui vise un personnage, une rencontre ou une quête absents est trouvé', () => {
        const qs = [...copie(quetes), { id: 'quest_x', objectives: [{ kind: 'talk', targetId: 'ermite' }, { kind: 'defeat', targetId: 'nulle_part' }] }];
        expect(erreursObjectifs(scene, qs, lieux, rencontres, habitants))
            .toEqual(['quest_x : talk vise une cible absente ermite', 'quest_x : defeat vise une cible absente nulle_part']);
        const l = { ...copie(lieux), 'forest.camp': { ...lieux['forest.camp']!, objectives: [...lieux['forest.camp']!.objectives, { kind: 'collect', targetId: 'herbe', questId: 'quest_y' }] } };
        expect(erreursObjectifs(scene, quetes, l, rencontres, habitants))
            .toEqual(['forest.camp : collect vise une cible absente herbe', 'forest.camp : quête absente quest_y']);
    });
});

describe('[plan] le budget du plan de contenu', () => {
    const c = (): Record<string, number> => ({ ...constantes(readFileSync(DOC, 'utf8')), ...constantes(readFileSync(PLAN, 'utf8')) });
    it('se recalcule depuis le modèle de rythme et tombe entre 60 et 70 minutes', () => {
        const { erreurs, total } = verifierBudget(readFileSync(PLAN, 'utf8'), c());
        expect(erreurs).toEqual([]);
        expect(total).toBeGreaterThanOrEqual(60);
        expect(total).toBeLessThanOrEqual(70);
    });
    it('les nouvelles scènes jouées figurent dans les tables et leur lecture reste dans le budget', () => {
        const plan = readFileSync(PLAN, 'utf8');
        const ids = ['lila_essai', 'borin_essai', 'nox_reperes', 'sanctuaire_gravure',
            'roncier_gardien', 'flamme_abri', 'flamme_lanterne'];
        const journal = new Set(parcours().journal.flatMap(pas => pas.lignes));
        const lignesPlan = plan.split('\n');
        let ajout = 0;
        for (const id of ids) {
            const ligne = lignesPlan.find(l => l.startsWith(`| \`${id}\` |`));
            const texte = dico[id]?.fr;
            if (!texte) throw new Error(`Dialogue français absent : ${id}`);
            const compte = texte.reduce((n, l) => n + mots(l), 0);
            expect(ligne?.split('|').slice(4, 6).map(Number), id).toEqual([texte.length, compte]);
            expect(texte.every(l => journal.has(l)), id).toBe(true);
            ajout += compte;
        }
        const total = verifierBudget(plan, c()).total + ajout / motsParMinute();
        expect(total).toBeGreaterThanOrEqual(60);
        expect(total).toBeLessThanOrEqual(70);
    });
    it('contre-épreuve : une ligne ou un total qui ne suit pas le modèle est trouvé', () => {
        const plan = readFileSync(PLAN, 'utf8');
        const faux = plan.replace(/^(\| Système[^|]*\| )650 \|/m, '$1 6500 |');
        expect(faux).not.toBe(plan);
        expect(verifierBudget(faux, c()).erreurs.length).toBeGreaterThan(0);
        // Une vitesse de lecture doublée change chaque minute de lecture : le tableau ne la suit plus.
        expect(verifierBudget(plan, { ...c(), lecture_mots_par_minute: 428 }).erreurs.length).toBeGreaterThan(0);
        expect(verifierBudget('pas de tableau', c()).erreurs).toEqual(['tableau de budget absent']);
    });
});

// ================================================================ contrat du moteur

const roncier = (hp: number): Unit => unit(BOSS, 'enemy', { hp, boss: true, s: { hp: 420, defense: 10, resistance: 10 } });
const phaseC = () => resolveRound(battle([unit('h', 'player', { s: { attack: 30 } }), roncier(135)]),
    [{ type: 'attack', actorId: 'h', targetId: BOSS }], rules);
const v1 = (enemy: Unit): Battle => ({ ...battle([unit('hero', 'player', { s: { luck: 0 } }), enemy], { rulesetVersion: 'v1.0' }), rng: [1, 1, 1, 1] });
const recrue = () => resolveRound(v1(unit('enemy', 'enemy', { affinity: 100, recruitable: true })),
    [{ type: 'recruit', actorId: 'hero', targetId: 'enemy' }], rules);
const apaisement = () => resolveRound(battle([unit('pestouille', 'player'),
    unit('mossling', 'enemy', { hp: 10, recruitable: true, s: { hp: 100 } }), unit('other', 'enemy')]),
[{ type: 'soothe', actorId: 'pestouille', targetId: 'mossling' }], { ...rules, tutorialRecruit: true });

describe('contrat du moteur', () => {
    it('[E123] boss_phase porte actorId, l\'identifiant du boss', () => {
        expect(phaseC().events).toContainEqual(expect.objectContaining({ type: 'boss_phase', actorId: BOSS, targetId: BOSS, reason: 'C' }));
    });
    it('contre-épreuve : le changement de phase est bien émis ; l\'oracle ne rougit que pour actorId', () => {
        expect(phaseC().events).toContainEqual(expect.objectContaining({ type: 'boss_phase', targetId: BOSS, reason: 'C' }));
    });
    it('[E178] une créature qui entre en réserve émet recruited ; Apaiser émet soothed puis recruited', () => {
        const r = recrue().events.map(e => e.type);
        expect(r).toContain('recruited');
        expect(r).not.toContain('soothed');
        const a = apaisement().events.map(e => e.type);
        expect(a.indexOf('soothed')).toBeGreaterThanOrEqual(0);
        expect(a.indexOf('recruited')).toBeGreaterThan(a.indexOf('soothed'));
    });
    it('contre-épreuve : les deux commandes réussissent bien ; l\'oracle ne rougit que pour le nom de l\'événement', () => {
        expect(recrue().battle.recruited).toHaveLength(1);
        expect(apaisement().battle.recruited).toHaveLength(1);
    });
});
