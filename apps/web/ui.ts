import { reservePleine, services } from './narrate';
import { premiereFlamme } from './campaign';
import { apercuRecrutement, battleRules, canManageCamp, canTrade, canInteract, collectibleQuestItems, currentDialogue, gridExits, gridPosition, maxStats, memberSkills, nextQuestEvent, retryMossling, solved, type Command, type Dir, type DialogueTone, type GameAction, type GameData, type GameState, type ApercuRecrutement, type RaisonRefusRecrutement, type TutorialGesture, type Unit } from '@pestouille/engine';
import { regionOf } from '@pestouille/renderer-phaser/layout';
import { Diagnostic } from './diagnostic';
import { directions, remapper, type Options } from './options';
import { cadreFenetre, commands, croquisBestiaire, flammes, foeArt, foes, habitants, heroArt, iconesEquipement, iconesObjets, itemArt, menuArt,
    pestouilleExpressions, portraitImage, portraitsMetiers, skills as skillArt, spriteImage } from '@pestouille/renderer-phaser/sprites';

const raisonsRefusRecrutement: Record<RaisonRefusRecrutement, string> = {
    boss: 'cette créature est un boss',
    not_recruitable: 'cette créature ne peut pas être recrutée',
    too_healthy: 'ses PV dépassent 30 % de son maximum',
    ko: 'la cible est KO',
    target_missing: 'la cible est absente',
    actor_ko: 'aucun héros en état d’agir',
    recruitment_locked: 'le recrutement est verrouillé',
    not_enemy: 'la cible n’est pas un ennemi',
    reserve_full: reservePleine,
    no_item: 'l’objet de recrutement est indisponible'
};

export function libelleRecrutement(apercu: ApercuRecrutement): string {
    if (apercu.issue === 'garantie') return 'Recrutement garanti';
    if (apercu.issue === 'tirage') return `Chance de recruter : ${apercu.chance} %`;
    return apercu.raison === 'reserve_full' ? reservePleine : `Recrutement impossible : ${raisonsRefusRecrutement[apercu.raison]}`;
}

/** Portrait de dialogue d'un interlocuteur autre que Pestouille, dont le portrait suit l'expression de la réplique. */
export function artInterlocuteur(d: GameData, locuteur: string, guide: string | undefined): string {
    const id = d.speakerIds?.[locuteur] ?? locuteur.toLowerCase();
    return locuteur === guide ? 'eglantine-portrait' : id === 'aubepin' ? 'aubepin-portrait'
        : heroArt(id)?.portrait ?? habitants[id] ?? 'pnj-sage';
}

/** Tous les portraits qu'un dialogue peut montrer, tirés des locuteurs déclarés par les données. */
export function portraitsDialogue(d: GameData): string[] {
    const intro = d.nodes[d.world.start]?.event;
    const guide = intro?.kind === 'talk' ? intro.speaker : undefined;
    const locuteurs = [...Object.keys(d.speakerIds ?? {}), ...(guide ? [guide] : [])].filter(nom => nom !== 'Pestouille');
    return [...new Set([...Object.values(pestouilleExpressions), ...locuteurs.map(nom => artInterlocuteur(d, nom, guide))])];
}

type Pick = { kind: 'attack' } | { kind: 'soothe' } | { kind: 'skill'; skillId: string } | { kind: 'item'; itemId: string } | { kind: 'menu'; menu: 'skill' | 'item' };
interface Draft { chosen: Command[]; pick: Pick | null }
export type PageMenu = keyof typeof menuArt | 'camp' | 'diagnostic';
type Fiche = PageMenu | 'dialogue' | 'recrutement' | 'victoire';

const labels: Record<PageMenu | 'reset', string> = {
    inventaire: 'Objets', equipement: 'Équipement', competences: 'Compétences', metiers: 'Métiers', quetes: 'Quêtes', carte: 'Carte', options: 'Options', camp: 'Camp', diagnostic: 'Diagnostic', reset: 'Nouvelle partie'
};
const regionDom = (region: string, data: GameData): string => data.presentation?.regionAttributes[region] ?? region;
const elements: Record<string, string> = { fire: 'Feu', water: 'Eau', earth: 'Terre', wind: 'Vent', ice: 'Glace', light: 'Lumière', shadow: 'Ombre', neutral: 'Neutre' };
const tutorielFiches = { carte: 'map', inventaire: 'inventory', quetes: 'quest' } as const;
const statsFr = { attack: 'Attaque', defense: 'Défense', magic: 'Magie', resistance: 'Résistance', speed: 'Vitesse', luck: 'Chance' } as const;
const modales: readonly Fiche[] = ['inventaire', 'recrutement', 'victoire'];
const directionsFr = { up: 'Haut', down: 'Bas', left: 'Gauche', right: 'Droite' };

function node<K extends keyof HTMLElementTagNameMap>(tag: K, text?: string, className?: string): HTMLElementTagNameMap[K] {
    const el = document.createElement(tag);
    if (text !== undefined) el.textContent = text;
    if (className) el.className = className;
    return el;
}
/** Icône d'une commande (25/11) : une seule par bouton. `commands` donne l'icône de la maquette (m01-boutons) puis celle
 * de la planche d'éléments (e04-icones) ; le combat ordinaire prend la seconde, le combat contre le boss la première. */
function iconeCommande(cmd: string, contreBoss: boolean): string[] {
    const art = commands[cmd];
    if (!art) return [];
    return [art.length > 1 ? art[contreBoss ? 0 : 1]! : art[0]!];
}

function button(text: string, onClick: () => void, attrs: Record<string, string> = {}, contreBoss = false): HTMLButtonElement {
    const b = node('button', text);
    b.type = 'button';
    for (const [key, value] of Object.entries(attrs)) b.setAttribute(key, value);
    b.addEventListener('click', onClick);
    const art = attrs['data-cmd'] && commands[attrs['data-cmd']] ? iconeCommande(attrs['data-cmd'], contreBoss)
        : attrs['data-skill'] ? [skillArt[attrs['data-skill']] ?? 'competence-etincelle'] : [];
    if (art.length) {
        const icones = node('span', undefined, 'icones-commande');
        icones.append(...art.map(name => spriteImage(name)));
        b.prepend(icones);
    }
    return b;
}

type CadrePlanche = typeof iconesEquipement[number] | typeof iconesObjets[number]
    | typeof portraitsMetiers[keyof typeof portraitsMetiers];

const libellesPlanches: Record<CadrePlanche, string> = {
    epee: 'Épée', // docs/rapport-lot-22.md, pictogramme d’équipement
    bouclier: 'Bouclier', // content/skills/shield_bash.json, « Coup de bouclier »
    armure: 'Armure', // Identifiant seul
    anneau: 'Anneau', // Identifiant seul
    bottes: 'Bottes', // content/dialogues/first_flame.json, lacet de Borin
    'anneau-argent': 'Anneau argent', // Identifiant seul
    'potion-rouge': 'Potion rouge', // Identifiant seul
    'potion-bleue': 'Potion bleue', // Identifiant seul
    livre: 'Livre', // Identifiant seul
    grimoire: 'Grimoire', // Identifiant seul
    plume: 'Plume', // content/dialogues/first_flame.json, traces dans la terre
    'eclat-givre': 'Éclat givre', // Identifiant seul
    'graine-petard': 'Graine pétard', // Identifiant seul

    // portraitsMetiers associe chaque cadre au métier affiché sur la fiche du groupe.
    'metier-guerrier': 'Gardien', // content/v1.0/localisation.json, fr.guardian
    'metier-mage': 'Mage', // content/v1.0/localisation.json, fr.mage
    'metier-eclaireur': 'Éclaireur', // content/v1.0/localisation.json, fr.scout
    'metier-sage': 'Dragon', // content/jobs/dragon.json, name
    'metier-pretre': 'Guérisseur', // content/v1.0/localisation.json, fr.healer
    'metier-artisan': 'Artisan', // Identifiant seul
    'metier-alchimiste': 'Alchimiste', // content/v1.0/localisation.json, fr.alchemist
    'metier-barde': 'Barde' // content/v1.0/localisation.json, fr.bard
};

export function planche(titre: string, cadres: readonly CadrePlanche[]): HTMLDetailsElement {
    const details = node('details');
    const liste = node('ul', undefined, 'index-illustre');
    for (const cadre of cadres) {
        const nom = libellesPlanches[cadre];
        const item = node('li');
        item.append(spriteImage(cadre), node('span', nom));
        liste.append(item);
    }
    details.append(node('summary', titre), liste);
    return details;
}

function entreesBestiaire(s: GameState, d: GameData) {
    const lieux = new Map<string, string>();
    for (const [lieu, contenu] of Object.entries(d.nodes)) {
        const events = [contenu.event, ...contenu.questEvents?.map(q => q.event) ?? []];
        for (const event of events) {
            const id = event?.kind === 'battle' ? event.encounter : undefined;
            const creatures = event?.kind === 'boss' ? [d.boss.unit] : id === undefined ? []
                : [...d.encounters[id]?.foes ?? [], ...d.mvpEncounters?.[id]?.reinforcements ?? []];
            const zone = d.presentation?.regions[regionOf(lieu)] ?? contenu.name;
            for (const creature of creatures) lieux.set(creature.definitionId, lieux.get(creature.definitionId) ?? zone);
        }
    }
    const rencontres = new Set([...s.bestiary, ...s.encountered ?? []]);
    for (const id of s.rewardedEncounters) {
        for (const creature of d.encounters[id]?.foes ?? []) rencontres.add(creature.definitionId);
        if (id === d.boss.unit.definitionId) rencontres.add(id);
    }
    const identifiants = new Set([...Object.keys(foes), ...lieux.keys(), ...rencontres]);
    const catalogue = [...identifiants].map(id => {
        const rencontre = rencontres.has(id);
        const nom = rencontre ? d.names[id] ?? id : `??? — ${lieux.get(id) ?? 'région lointaine'}`;
        return { cadre: foeArt(id), rencontre, nom };
    });
    const croquis: readonly string[] = croquisBestiaire;
    const illustrations = croquis.flatMap(cadre => {
        const creatures = catalogue.filter(entree => entree.cadre === cadre);
        return creatures.length ? creatures : [{ cadre, rencontre: false, nom: '??? — région lointaine' }];
    });
    return [...illustrations, ...catalogue.filter(entree => !croquis.includes(entree.cadre))];
}

function jauge(type: 'pv' | 'pm', nom: string, valeur: number, max: number, heros?: string): HTMLElement {
    const libelle = type.toUpperCase();
    const g = node('div', undefined, 'jauge');
    g.dataset.jauge = type;
    if (heros) g.dataset.heros = heros;
    g.setAttribute('role', 'progressbar');
    g.setAttribute('aria-label', `${nom} — ${libelle}`);
    g.setAttribute('aria-valuemin', '0');
    g.setAttribute('aria-valuemax', String(max));
    g.setAttribute('aria-valuenow', String(valeur));
    const rail = node('span', undefined, 'rail');
    rail.style.setProperty('--niveau', `${100 * valeur / Math.max(max, 1)}%`);
    rail.append(spriteImage(type === 'pv' ? 'barre-pv' : 'barre-pm'));
    const label = node('span', `${libelle} ${valeur}`);
    label.append(node('span', `/${max}`, 'jauge-max'));
    g.append(label, rail);
    return g;
}

/** Hauteur du journal en paragraphes entiers (les plus récents qui tiennent), puis calage sur le dernier. */
function calerParagraphes(journal: HTMLElement, suivreDernier: boolean): void {
    const dernier = journal.lastElementChild;
    if (!journal.clientWidth || !dernier) return;
    const z = Number.parseFloat(getComputedStyle(journal.parentElement!).zoom) || 1;
    const bordures = journal.offsetHeight - journal.clientHeight;
    const max = Number.parseFloat(getComputedStyle(journal).maxHeight) - bordures - 1;
    const bas = dernier.getBoundingClientRect().bottom;
    const hauteur = (p: Element): number => (bas - p.getBoundingClientRect().top) / z;
    let haut: Element = dernier;
    for (let p = dernier.previousElementSibling; p && hauteur(p) <= max; p = p.previousElementSibling) haut = p;
    // L'arrondi du défilement peut laisser un pixel : l'interligne protège le paragraphe précédent.
    journal.style.height = `${Math.ceil(hauteur(haut)) + bordures + 1}px`;
    journal.style.minHeight = `${Math.ceil(hauteur(dernier)) + bordures}px`;
    if (suivreDernier) journal.scrollTop = journal.scrollHeight;
}

export class Panel {
    private draft: Draft = { chosen: [], pick: null };
    private fiche: Fiche | undefined;
    private replique = { key: '', index: 0 };
    private presenceReplique: { ligne: string; locuteur: string | undefined; absent: boolean } | undefined;
    private branche: { key: string; id: string; lines: readonly string[] } | undefined;
    private target: Unit | undefined;
    private onRecruit: (() => void) | undefined;
    private messages: { line: string; visible?: () => boolean }[] = [];
    private groupeReplie = false;
    private groupeDetaille = false;
    private journalTimer: number | undefined;
    private readonly journalButton = document.querySelector<HTMLButtonElement>('#ouvrir-journal');
    private readonly journal: HTMLElement | null;
    private tutorielOuvert: boolean | undefined;
    private timer: number | undefined;
    private opener: HTMLElement | undefined;
    private readonly menu: HTMLElement;
    private readonly menuButton: HTMLButtonElement;

    constructor(private readonly root: HTMLElement, private readonly act: (a: GameAction) => void,
        _move: (dir: Dir) => boolean, private readonly reset: () => void, private options: Options, private readonly changeOptions: (o: Options) => void,
        private readonly diagnostic = new Diagnostic(), private readonly geste?: (gesture: TutorialGesture) => void,
        private readonly habitantsVillage?: () => readonly string[],
        private readonly cadrerDialogue?: (locuteur?: string) => void) {
        const menu = document.querySelector<HTMLElement>('#menus');
        const menuButton = document.querySelector<HTMLButtonElement>('#ouvrir-menus');
        if (!menu) throw new Error('Élément requis par Panel absent (#menus)');
        if (!menuButton) throw new Error('Élément requis par Panel absent (#ouvrir-menus)');
        this.menu = menu;
        this.menuButton = menuButton;
        this.menuButton.prepend(spriteImage(menuArt.inventaire));
        this.menuButton.addEventListener('click', () => { this.toggleMenu(this.menu.hasAttribute('hidden')); });
        // Le journal reste calé sur son dernier paragraphe quand sa taille change (affiché après coup, polices, bandeaux),
        // sauf si le joueur l'a remonté pour relire.
        const journal = this.journal = root.querySelector<HTMLElement>('#journal');
        if (!journal) return;
        if (this.journalButton) {
            this.journalButton.addEventListener('click', () => {
                this.afficherJournal(journal.hasAttribute('data-replie'));
            });
        } else {
            journal.removeAttribute('data-replie');
            journal.tabIndex = 0;
        }
        let cale = true;
        journal.addEventListener('scroll', () => { cale = journal.scrollTop + journal.clientHeight >= journal.scrollHeight - 2; });
        const recaler = (): void => { calerParagraphes(journal, cale); };
        const observateur = new ResizeObserver(recaler);
        observateur.observe(journal);
        new MutationObserver(() => { for (const p of journal.children) observateur.observe(p); recaler(); })
            .observe(journal, { childList: true });
    }

    private afficherJournal(ouvert: boolean): void {
        const { journal, journalButton } = this;
        if (!journal || !journalButton) return;
        window.clearTimeout(this.journalTimer);
        journal.toggleAttribute('data-replie', !ouvert);
        journal.tabIndex = ouvert || journalButton.hidden ? 0 : -1;
        journalButton.setAttribute('aria-expanded', String(ouvert));
        if (ouvert) {
            journal.scrollTop = journal.scrollHeight;
            this.journalTimer = window.setTimeout(() => { this.afficherJournal(false); }, 4000);
        } else if (!journalButton.hidden && document.activeElement === journal) {
            journalButton.focus();
        }
    }

    private toggleMenu(open: boolean): void {
        this.menu.hidden = !open;
        this.menuButton.setAttribute('aria-expanded', String(open));
    }

    resetDraft(): void {
        this.toggleMenu(false);
        this.draft = { chosen: [], pick: null };
        this.fiche = undefined;
        this.menuButton.disabled = false;
        this.target = undefined;
        this.onRecruit = undefined;
        window.clearTimeout(this.timer);
        this.timer = undefined;
        this.messages.length = 0;
        this.tutorielOuvert = undefined;
        this.afficherJournal(false);
        this.journal?.replaceChildren();
        this.root.querySelector('#aide')?.replaceChildren();
    }

    /** Dernière ligne du journal, en attente ou affichée. */
    derniere(): string | null | undefined {
        return this.messages.at(-1)?.line ?? this.root.querySelector('#journal')?.lastElementChild?.textContent;
    }

    log(lines: readonly string[], visible?: (line: string) => boolean): void {
        if (!this.journal) return;
        this.messages.push(...lines.map(line => ({ line, ...(visible ? { visible: () => visible(line) } : {}) })));
        if (this.timer === undefined) this.flushMessages();
    }

    private flushMessages(): void {
        this.timer = undefined;
        const journal = this.journal;
        if (!journal) return;
        const lines = (this.options.messages === 0 ? this.messages.splice(0) : this.messages.splice(0, 1))
            .filter(message => message.visible?.() ?? true);
        if (lines.length) this.afficherJournal(true);
        for (const message of lines) journal.append(node('p', message.line));
        while (journal.childElementCount > 40) journal.firstElementChild?.remove();
        calerParagraphes(journal, true);
        if (this.messages.length) this.timer = window.setTimeout(() => { this.flushMessages(); }, this.options.messages);
    }

    saveStatus(ok: boolean): void {
        const status = this.root.querySelector<HTMLElement>('#etat-sauvegarde');
        if (status) {
            status.hidden = ok;
            status.textContent = ok ? '' : 'Sauvegarde indisponible. La dernière sauvegarde validée est conservée.';
        }
    }

    ouvrir(fiche: Fiche, s: GameState, d: GameData, target?: Unit, onRecruit?: () => void, repliqueInitiale = 0): void {
        this.fiche = fiche;
        if (fiche === 'dialogue') {
            this.presenceReplique = undefined;
            this.replique = { key: currentDialogue(s, d).key, index: repliqueInitiale };
            this.branche = undefined;
        }
        this.target = target;
        this.onRecruit = onRecruit;
        this.renderFiche(s, d);
        this.root.querySelector<HTMLElement>('#fiche button:not(:disabled), #fiche select')?.focus({ preventScroll: true });
    }

    get menuOuvert(): boolean { return !this.menu.hidden; }

    get ficheOuverte(): boolean { return this.fiche !== undefined; }

    fermerMenu(): boolean {
        if (this.menu.hidden) return false;
        this.toggleMenu(false);
        this.menuButton.focus({ preventScroll: true });
        return true;
    }

    fermerFiche(): boolean {
        const p = this.root.querySelector<HTMLElement>('#fiche');
        if (!this.fiche || !p) return false;
        this.fermer(p);
        return true;
    }

    render(s: GameState, d: GameData, humeur?: DialogueTone): void {
        if (this.fiche === 'dialogue' && (s.battle || s.puzzle && !solved(s.puzzle))) this.fiche = undefined;
        const region = regionOf(s.node);
        document.body.dataset.mode = s.battle ? 'combat' : s.puzzle ? 'enigme' : s.finished ? 'fin' : 'exploration';
        document.body.dataset.node = s.node;
        document.body.toggleAttribute('data-poussee', s.puzzle?.kind === 'blocks' && !solved(s.puzzle));
        const position = gridPosition(s, d);
        if (position) {
            document.body.dataset.map = position.mapId;
            document.body.dataset.x = String(position.at.x);
            document.body.dataset.y = String(position.at.y);
        }
        const jeu = document.querySelector<HTMLElement>('#jeu');
        if (jeu) {
            if (!s.battle) jeu.dataset.lieu = regionDom(regionOf(s.node), d);
            else delete jeu.dataset.lieu;
        }
        if (s.battle) this.root.dataset.ecran = 'combat';
        else delete this.root.dataset.ecran;
        const header = document.querySelector<HTMLElement>('#entete');
        if (header) header.hidden = false;
        const banner = document.querySelector<HTMLElement>('[data-bandeau-lieu]');
        if (banner) banner.textContent = d.presentation?.regions[region] ?? s.node;
        if (s.battle) this.toggleMenu(false);
        this.menu.replaceChildren(...Object.entries(labels).filter(([page]) => page !== 'camp' || canManageCamp(s, d)).map(([page, label]) => {
            if (page === 'reset') return button(label, () => {
                this.toggleMenu(false);
                if (confirm('Recommencer depuis le début ?')) this.reset();
            }, { 'data-cmd': 'reset' });
            const key = page as PageMenu;
            const b = button(label, () => {
                this.opener = this.menuButton;
                this.toggleMenu(false);
                this.ouvrir(key, s, d);
                if (Object.hasOwn(tutorielFiches, key)) this.geste?.(tutorielFiches[key as keyof typeof tutorielFiches]);
            });
            if (key !== 'camp' && key !== 'diagnostic') b.prepend(spriteImage(menuArt[key]));
            return b;
        }));

        this.hud(s, d, humeur);
        this.combattants(s, d);
        const { journal, journalButton } = this;
        if (journalButton) journalButton.hidden = !journal || Boolean(s.battle || s.finished);
        if (journal) {
            journal.hidden = false;
            journal.tabIndex = journalButton?.hidden === false && journal.hasAttribute('data-replie') ? -1 : 0;
        }
        this.renderActions(s, d);
        this.renderTutoriel(s, d);
        const focusedFiche = this.root.querySelector('#fiche')?.contains(document.activeElement);
        this.renderFiche(s, d);
        if (focusedFiche && this.fiche) this.root.querySelector<HTMLElement>('#fiche button:not(:disabled)')?.focus({ preventScroll: true });
    }

    private renderActions(s: GameState, d: GameData): void {
        const a = this.root.querySelector<HTMLElement>('#actions');
        if (!a) return;
        a.hidden = false;
        a.classList.toggle('panneau-bois', Boolean(s.battle));
        const previous = document.activeElement instanceof HTMLElement && a.contains(document.activeElement) ? document.activeElement : undefined;
        // Rôle de la commande focalisée : ses attributs data-* (data-cmd, data-target…), puis son libellé.
        const role = previous ? Object.entries(previous.dataset).filter(([k]) => k !== 'sprite' && !k.startsWith('e2e')) : [];
        const libelle = previous?.textContent.trim();
        a.replaceChildren();
        if (s.battle) this.battle(a, s, d);
        else {
            if (s.puzzle) this.puzzle(a, s);
            const passages = gridExits(s, d);
            if (passages.length) {
                const links = node('div', undefined, 'rangee');
                for (const { id, to, open } of passages) {
                    const destination = d.presentation?.regions[regionOf(to)] ?? d.nodes[to]?.name ?? to;
                    const label = open ? `Passer vers ${destination}` : `Passage fermé vers ${destination}`;
                    const control = button(label, () => { this.act({ type: 'use_exit', id }); }, { 'data-exit': id });
                    control.disabled = !open;
                    links.append(control);
                }
                a.append(links);
            }
            const other = node('div', undefined, 'rangee discret');
            const event = d.nodes[s.node]?.event;
            const pending = nextQuestEvent(s, d)?.event;
            if (canInteract(s, d)) {
                if (retryMossling(s, d)) {
                    const target = d.mapLocations?.[s.node]?.objectives.find(goal => goal.kind === 'recruit')?.targetId;
                    const name = target && d.names[target];
                    other.append(button(name ? `Retrouver le ${name}` : 'Affronter', () => {
                        this.act({ type: 'interact' });
                    }, { 'data-interagir': 'affronter' }));
                }
                if (pending?.kind === 'battle' || pending?.kind === 'puzzle') {
                    const attrs = pending.kind === 'battle' ? { 'data-interagir': 'affronter' } : { 'data-interagir': 'examiner' };
                    if (pending.kind !== 'battle' || canInteract(s, d, 0)) {
                        other.append(button(pending.kind === 'battle' ? 'Affronter' : 'Examiner', () => {
                            this.act({ type: 'interact' });
                        }, attrs));
                    }
                } else if (event?.kind === 'talk' || event?.kind === 'join' || s.activeQuestEvent || pending) {
                    const dialogue = button('Parler', () => {
                        this.opener = dialogue;
                        this.ouvrir('dialogue', s, d);
                        this.geste?.('talk');
                        this.act({ type: 'interact' });
                    }, { 'data-interagir': 'parler' });
                    other.append(dialogue);
                }
                if (canTrade(s, d)) {
                    const commerce = button(services.comptoir, () => {
                        this.opener = commerce;
                        this.ouvrir('inventaire', s, d);
                        this.geste?.('inventory');
                    }, { 'data-commerce': '' });
                    other.append(commerce);
                }
                if (event?.kind === 'rest') {
                    other.append(button('Se reposer', () => { this.act({ type: 'rest' }); }, { 'data-rest': '' }));
                }
            }
            for (const itemId of collectibleQuestItems(s, d)) {
                other.append(button(`Ramasser : ${d.names[itemId] ?? itemId}`, () => {
                    this.act({ type: 'collect_quest_item', itemId });
                }, { 'data-collect': itemId }));
            }
            if (canInteract(s, d) && event?.kind === 'join') {
                const member = [...s.party, ...s.reserve].find(unit => unit.id === event.hero);
                if (member && member.job === undefined) {
                    for (const job of Object.keys(d.startingJobs?.[member.id] ?? {})) {
                        other.append(button(`${member.name} : ${d.names[job] ?? job}`, () => {
                            this.act({ type: 'choose_starting_job', heroId: member.id, job });
                        }, { 'data-starting-job': job }));
                    }
                }
            }
            if (other.childElementCount) a.append(other);
        }
        if (previous && !this.fiche) {
            const candidats = Array.from(a.querySelectorAll<HTMLButtonElement>('button:not(:disabled)'));
            const next = (role.length ? candidats.find(b => role.every(([k, v]) => b.dataset[k] === v)) : undefined)
                ?? (role.length ? candidats.find(b => role.every(([k]) => k in b.dataset)) : undefined)
                ?? candidats.find(b => libelle && b.textContent.trim() === libelle);
            (next ?? a.querySelector<HTMLElement>('button:not(:disabled)'))?.focus({ preventScroll: true });
        }
    }

    private renderTutoriel(state: GameState, data: GameData): void {
        const container = this.root.querySelector<HTMLElement>('#aide');
        if (!container) return;
        if (!this.geste || !data.onboarding || state.battle || regionOf(state.node) !== regionOf(data.world.start)) {
            container.replaceChildren();
            return;
        }
        const existing = container.querySelector<HTMLDetailsElement>('details');
        if (existing) {
            for (const checkbox of existing.querySelectorAll<HTMLInputElement>('input')) {
                checkbox.checked = state.tutorial?.includes(checkbox.dataset.geste as TutorialGesture) ?? false;
            }
            return;
        }
        const tutoriel = node('details');
        tutoriel.dataset.tutoriel = '';
        // Sur un écran bas (téléphone couché, Chrome ouvert), la liste ouverte couvrirait les cases autour de Pestouille :
        // le volet part replié, son résumé « Premiers pas » reste à portée du doigt.
        tutoriel.open = this.tutorielOuvert ?? (!state.tutorial?.includes('move') && matchMedia('(min-height: 600px)').matches);
        tutoriel.addEventListener('toggle', () => { this.tutorielOuvert = tutoriel.open; });
        const list = node('ul');
        for (const [gesture, text] of Object.entries(data.onboarding.tutorial)) {
            const row = node('li');
            row.dataset.geste = gesture;
            const checkbox = node('input');
            checkbox.dataset.geste = gesture;
            checkbox.type = 'checkbox';
            checkbox.disabled = true;
            checkbox.checked = state.tutorial?.includes(gesture as TutorialGesture) ?? false;
            const label = node('label');
            const consigne = gesture === 'move' ? 'Déplace-toi au doigt ou avec les flèches.' : text;
            label.append(checkbox, consigne);
            row.append(label);
            list.append(row);
        }
        tutoriel.append(node('summary', 'Premiers pas'), list);
        container.append(tutoriel);
    }

    private hud(s: GameState, d: GameData, humeur?: DialogueTone): void {
        const h = this.root.querySelector<HTMLElement>('#hud');
        if (!h) return;
        h.hidden = false;
        h.style.setProperty('--membres', String(s.party.length));
        h.replaceChildren();
        const active = s.battle?.units.filter(u => u.team === 'player' && u.hp > 0)[this.draft.chosen.length];
        for (const m of s.party) {
            const max = maxStats(d, m);
            const unit = s.battle?.units.find(u => u.id === m.id);
            const card = node('div', undefined, 'membre');
            card.dataset.membre = m.id;
            if (active?.id === m.id) {
                card.setAttribute('aria-current', 'true');
            }
            const art = heroArt(m.id);
            const frame = spriteImage('case-inventaire');
            frame.classList.add('cadre');
            card.append(frame);
            const leader = m.id === d.presentation?.leader;
            const souffle = this.draft.pick?.kind === 'skill' && this.draft.pick.skillId === d.presentation?.breath;
            const expression = leader ? humeur ?? (souffle ? 'colere' : s.battle?.telegraph ? 'mefiance' : undefined) : undefined;
            const figurine = expression ? pestouilleExpressions[expression]
                : leader && !s.battle ? 'portrait-hud' : art?.mini ?? foeArt(m.definitionId);
            card.append(spriteImage(figurine));
            const stats = node('div');
            const name = node('strong', m.name);
            if (!s.battle) name.append(node('span', ` · Niv. ${m.level}`, 'niveau'));
            stats.append(
                jauge('pv', m.name, unit?.hp ?? m.hp, unit?.stats.hp ?? max.hp, m.id),
                jauge('pm', m.name, unit?.mp ?? m.mp, unit?.stats.mp ?? max.mp, m.id));
            card.append(name, stats);
            h.append(card);
        }
        const purse = node('div', undefined, 'bourse');
        purse.append(spriteImage('cristal-luciole', d.presentation?.currency ?? 'Or'), node('span', String(s.gold)));
        const trophy = d.presentation?.trophy;
        if (trophy) {
            const obtained = d.quest.rewards.items.includes(trophy) ? premiereFlamme(s) : s.inventory[trophy];
            if (obtained) purse.append(spriteImage(itemArt(trophy), (d.names[trophy] ?? trophy).toLowerCase()));
        }
        if (s.reserve.length) purse.append(node('span', `Réserve : ${s.reserve.map(r => r.name).join(', ')}`));
        if (!s.battle) purse.append(spriteImage('minicarte', 'Mini-carte'));
        const exploration = !s.battle && !s.finished;
        const toggle = button('', () => {
            if (exploration) this.groupeDetaille = !this.groupeDetaille;
            else this.groupeReplie = !this.groupeReplie;
            etatGroupe();
        });
        toggle.className = 'replier-groupe';
        toggle.setAttribute('aria-label', 'Détails du groupe');
        const etatGroupe = (): void => {
            const replie = exploration ? !this.groupeDetaille : this.groupeReplie;
            h.toggleAttribute('data-replie', replie);
            toggle.setAttribute('aria-expanded', String(!replie));
        };
        etatGroupe();
        h.append(purse, toggle);
    }

    private renderFiche(s: GameState, d: GameData): void {
        const p = this.root.querySelector<HTMLElement>('#fiche');
        if (!p) return;
        p.replaceChildren();
        p.hidden = !this.fiche;
        delete p.dataset.ecran;
        delete p.dataset.interlocuteur;
        const modale = this.fiche !== undefined && modales.includes(this.fiche);
        p.classList.toggle('panneau-bois', modale);
        if (this.fiche !== 'dialogue') {
            this.presenceReplique = undefined;
            this.cadrerDialogue?.();
        }
        if (!this.fiche) return;
        p.dataset.ecran = this.fiche;
        this.menuButton.disabled = this.fiche === 'inventaire';
        p.toggleAttribute('data-modale', modale);
        if (modale) {
            p.setAttribute('role', 'dialog');
            p.setAttribute('aria-modal', 'true');
        } else {
            p.removeAttribute('role');
            p.removeAttribute('aria-modal');
        }
        const title = this.fiche === 'recrutement' ? 'Recrutement de créature' : this.fiche === 'victoire' ? 'Quête terminée !'
            : this.fiche === 'dialogue' ? 'Dialogue' : this.fiche === 'inventaire' ? 'Inventaire' : labels[this.fiche];
        const titleElement = node('h2', title);
        titleElement.id = 'titre-fiche';
        p.setAttribute('aria-labelledby', titleElement.id);
        titleElement.hidden = this.fiche === 'dialogue';
        if (!modale) p.append(titleElement);
        if (!modale && this.fiche !== 'dialogue') {
            p.append(cadreFenetre('case-inventaire'));
        }
        if (modale) {
            const contenu = node('div', undefined, 'contenu-modale');
            contenu.append(titleElement);
            p.append(contenu);
            if (this.fiche === 'recrutement') {
                this.recrutement(contenu, s, d, p);
                return;
            }
            if (this.fiche === 'inventaire') this.inventaire(contenu, s, d);
            else this.victoire(contenu, s, d);
            contenu.append(button('Fermer', () => { this.fermer(p); }));
            return;
        }
        if (this.fiche === 'dialogue') this.dialogue(p, s, d);
        else if (this.fiche === 'camp') this.camp(p, s, d);
        else if (this.fiche === 'diagnostic') {
            const { chargementMs, erreurs, hashRejeu } = this.diagnostic.snapshot(s);
            p.append(node('p', `Dernier chargement : ${chargementMs} ms`),
                node('p', `Erreurs capturées : ${erreurs}`), node('p', `Hash de rejeu : ${hashRejeu}`),
                button('Exporter le diagnostic', () => { this.diagnostic.download(s); }));
        } else if (this.fiche === 'equipement') this.equipement(p, s, d);
        else if (this.fiche === 'carte') {
            const map = node('div', undefined, 'carte');
            map.dataset.region = regionDom(regionOf(s.node), d);
            const marker = node('span', '◆', 'repere');
            marker.setAttribute('aria-hidden', 'true');
            map.append(spriteImage('carte-monde', 'Carte du monde'), marker);
            p.append(map, node('p', `Lieu actuel : ${d.nodes[s.node]?.name ?? s.node}`));
        } else if (this.fiche === 'options') this.reglages(p);
        else if (this.fiche === 'quetes') {
            this.quetes(p, s, d);
        } else if (this.fiche === 'metiers') {
            const art: Readonly<Partial<Record<string, string>>> = portraitsMetiers;
            for (const m of s.party) {
                const row = node('p');
                const job = m.job ?? d.heroes[m.id]?.job;
                const image = job === undefined ? undefined : art[job];
                if (image) row.append(spriteImage(image));
                row.append(`${m.name} — ${job === undefined ? 'Sans métier' : d.names[job] ?? job}`);
                p.append(row);
            }
            p.append(planche('Illustrations des métiers', Object.values(portraitsMetiers)));
        } else {
            for (const m of s.party) {
                const groupe = node('section');
                const titre = node('h3');
                const art = heroArt(m.id);
                titre.append(...(art ? [spriteImage(art.profile)] : []), m.name);
                groupe.append(titre);
                for (const k of memberSkills(d, m)) {
                    const row = node('p');
                    if (k === d.presentation?.breath) row.append(spriteImage('boule-de-feu', '', 'e04-heros'));
                    row.append(spriteImage(skillArt[k] ?? 'competence-etincelle'), `${d.names[k] ?? k} · ${d.rules.skills[k]?.mpCost ?? 0} PM`);
                    groupe.append(row);
                }
                p.append(groupe);
            }
        }
        p.append(button('Fermer', () => { this.fermer(p); }));
    }

    private camp(p: HTMLElement, s: GameState, d: GameData): void {
        const camp = spriteImage('fond-campement');
        camp.classList.add('fond-campement');
        const active = node('ul');
        active.dataset.actifs = '';
        const compagnon = (member: GameState['party'][number]) => {
            const row = node('li', member.name);
            if (!member.creature) return row;
            const affinite = member.affinity ?? 0;
            row.append(node('p', services.lien(member.level, affinite)));
            for (const branche of d.species?.[member.definitionId]?.evolutions ?? []) {
                const { targetId, minLevel, minAffinity } = branche;
                const choix = button(services.evolution(d.names[targetId] ?? targetId), () => {
                    this.act({ type: 'evolve', memberId: member.id, targetId });
                }, { 'data-evolution': targetId });
                choix.disabled = member.level < minLevel || affinite < minAffinity;
                choix.prepend(spriteImage(foeArt(targetId)));
                row.append(node('p', services.seuil(minLevel, minAffinity)), choix);
            }
            return row;
        };
        for (const member of s.party) active.append(compagnon(member));
        const reserve = node('ul');
        reserve.dataset.reserve = '';
        if (!s.reserve.length) reserve.append(node('li', 'Réserve vide'));
        for (const member of s.reserve) {
            const row = compagnon(member);
            for (const choice of s.party.filter(entry => entry.id !== d.presentation?.leader)) {
                row.append(button(`Échanger ${choice.name} avec ${member.name}`, () => {
                    this.act({ type: 'swap', activeId: choice.id, reserveId: member.id });
                }));
            }
            if (member.creature) row.append(button(`Relâcher ${member.name}`, () => {
                if (confirm(`Relâcher définitivement ${member.name} (niveau ${member.level}) ?`)) {
                    this.act({ type: 'release', reserveId: member.id });
                }
            }));
            reserve.append(row);
        }
        const bestiaire = node('details');
        const liste = node('ul', undefined, 'index-illustre');
        for (const { cadre, nom, rencontre } of entreesBestiaire(s, d)) {
            const illustration = spriteImage(cadre);
            if (!rencontre) illustration.classList.add('silhouette');
            const entry = node('li');
            entry.append(illustration, node('span', nom));
            liste.append(entry);
        }
        bestiaire.append(node('summary', 'Croquis de créatures'), liste);
        p.append(bestiaire, camp, node('h3', 'Équipe active'), active, node('h3', 'Réserve'), reserve);
    }

    private fermer(p: HTMLElement): void {
        this.toggleMenu(false);
        this.fiche = undefined;
        this.menuButton.disabled = false;
        this.branche = undefined;
        this.target = undefined;
        this.onRecruit = undefined;
        p.hidden = true;
        delete p.dataset.ecran;
        this.presenceReplique = undefined;
        this.cadrerDialogue?.();
        const opener = this.opener?.isConnected ? this.opener
            : this.opener?.dataset.interagir === 'parler' ? this.root.querySelector<HTMLElement>('[data-interagir="parler"]') : undefined;
        opener?.focus({ preventScroll: true });
        this.opener = undefined;
    }

    private dialogue(p: HTMLElement, s: GameState, d: GameData): void {
        const { key, event } = currentDialogue(s, d);
        const intro = d.nodes[d.world.start]?.event;
        const speaker = event?.kind === 'talk' ? event.speaker : event?.kind === 'join' ? d.heroes[event.hero]?.name : undefined;
        const position = gridPosition(s, d);
        const village = this.habitantsVillage !== undefined && !s.battle && position !== undefined
            && position.mapId === d.mapLocations?.['village.place']?.mapId;
        const guide = intro?.kind === 'talk' ? intro.speaker : undefined;
        const narration = event?.kind === 'talk' && speaker === undefined;
        const card = node('div', undefined, 'dialogue');
        const paper = node('div', undefined, 'parchemin-dialogue');
        const frame = cadreFenetre('panneau-dialogue');
        const words = node('div', undefined, 'paroles');
        paper.append(frame, words);
        const name = speaker ?? (village ? undefined : guide);
        const portraitSlot = node('div', undefined, 'portrait-dialogue');
        const nom = node('strong', undefined, 'nom-interlocuteur');
        card.append(portraitSlot);
        const pageLines = event && (event.kind === 'talk' || event.kind === 'join') ? event.lines : !village && intro?.kind === 'talk' ? intro.lines : [];
        const branch = this.branche;
        let brancheEnCours = !!branch?.lines.length && s.dialogueChoices[branch.key] === branch.id;
        // Page à choix sans réplique : la question (dernière réplique entendue) reste lisible au-dessus des choix.
        const choixDisponibles = event?.kind === 'talk' && !Object.hasOwn(s.dialogueChoices, key)
            && !!event.choices?.some(choice => (choice.requires ?? []).every(flag => s.flags.includes(flag)));
        const question = choixDisponibles && !pageLines.length && event.question ? [event.question] : [];
        const lignesPage = pageLines.length ? pageLines : question;
        let lines = brancheEnCours && branch ? branch.lines : lignesPage;
        if (village || !narration || lines.some(line => /^Pestouille\s*:/u.test(line))) words.append(nom);
        if (this.replique.key !== key) {
            this.replique = { key, index: 0 };
            this.presenceReplique = undefined;
        }
        const replique = node('p');
        replique.setAttribute('aria-live', 'polite');
        const choices = node('div', undefined, 'rangee choix-dialogue');
        const actualiser = (): void => {
            const line = lines[this.replique.index] ?? '';
            const separator = line.indexOf(':');
            const prefix = separator < 0 ? undefined : line.slice(0, separator).trim();
            const changeLocuteur = prefix === 'Pestouille' || (
                (village || brancheEnCours || name === 'Pestouille' || lines === question) && prefix !== undefined && d.speakerIds?.[prefix] !== undefined
            );
            // Une question sans locuteur nommé est une narration : ni nom ni portrait (clairiere_ecoute, 25/11).
            const questionNarree = lines === question && !changeLocuteur;
            const locuteur = changeLocuteur ? prefix : narration || questionNarree && prefix !== name ? undefined : name;
            if (!this.presenceReplique || this.presenceReplique.ligne !== line || this.presenceReplique.locuteur !== locuteur) {
                const pnj = village && locuteur && locuteur !== 'Pestouille' && !s.party.some(member => member.name === locuteur)
                    ? locuteur : undefined;
                const presents = pnj ? this.habitantsVillage?.() : undefined;
                const absent = pnj !== undefined && presents !== undefined && !presents.includes(pnj);
                this.cadrerDialogue?.(absent ? undefined : pnj);
                this.presenceReplique = { ligne: line, locuteur, absent };
            }
            const { absent } = this.presenceReplique;
            portraitSlot.hidden = nom.hidden = !locuteur || absent;
            if (locuteur && !absent) {
                const expression = locuteur === 'Pestouille' ? d.dialogueTones?.[line] ?? 'joie' : undefined;
                const art = expression ? pestouilleExpressions[expression] : artInterlocuteur(d, locuteur, guide);
                p.dataset.interlocuteur = locuteur === guide ? 'eglantine' : locuteur.toLowerCase();
                nom.textContent = d.speakerTitles?.[locuteur] ?? locuteur;
                const portrait = portraitImage(art, locuteur);
                if (expression) portrait.dataset.expression = expression;
                portraitSlot.replaceChildren(portrait);
            } else {
                delete p.dataset.interlocuteur;
                portraitSlot.replaceChildren();
            }
            const texte = absent ? '' : separator >= 0 && prefix === locuteur
                ? line.slice(separator + 1).trimStart() : line;
            const questionVisible = texte.trim().length > 0;
            replique.textContent = texte;
            replique.hidden = !questionVisible;
            choices.hidden = !questionVisible;
            // Avec des choix, c'est un choix qui fait avancer : ▼ fermerait le dialogue sans réponse.
            const choixOuverts = choixDisponibles && !brancheEnCours;
            avancer.hidden = absent || choixOuverts && this.replique.index + 1 >= lines.length;
        };
        const avancer = button('▼', () => {
            if (this.replique.index + 1 < lines.length) this.replique.index++;
            else if (brancheEnCours && branch?.key !== key && event?.kind === 'talk' && (pageLines.length || event.choices?.length)) {
                this.branche = undefined;
                brancheEnCours = false;
                lines = lignesPage;
                this.replique.index = 0;
            } else { this.fermer(p); return; }
            this.presenceReplique = undefined;
            actualiser();
        }, { 'data-replique': 'suivante', 'aria-label': 'Réplique suivante' });
        avancer.classList.add('replique-suivante');
        words.append(replique, avancer);
        card.append(paper);
        p.append(card);
        if (event?.kind === 'talk' && !Object.hasOwn(s.dialogueChoices, key)) {
            for (const choice of event.choices ?? []) {
                if ((choice.requires ?? []).every(flag => s.flags.includes(flag))) {
                    choices.append(button(choice.label ?? d.names[choice.id] ?? choice.lines?.[0] ?? choice.id, () => {
                        this.branche = { key, id: choice.id, lines: choice.lines ?? [] };
                        this.replique.index = 0;
                        this.presenceReplique = undefined;
                        this.act({ type: 'choose_dialogue', choiceId: choice.id });
                    }, { 'data-choix': choice.id }));
                }
            }
        }
        actualiser();
        if (choices.childElementCount) p.append(choices);
    }

    private equipement(p: HTMLElement, state: GameState, data: GameData): void {
        const owned = Object.keys(state.inventory).filter(id => (state.inventory[id] ?? 0) > 0 && data.equipment?.[id]);
        if (owned.length === 0 && !state.party.some(member => Object.keys(member.equipment ?? {}).length)) {
            p.append(node('p', 'Aucun équipement. Les combats peuvent rapporter du butin.'));
        }
        p.append(planche('Types d’équipement', iconesEquipement));
        for (const member of state.party) {
            const group = node('fieldset');
            const legend = node('legend', member.name);
            if (member.id === data.presentation?.leader) legend.prepend(spriteImage('pestouille-pose'));
            group.append(legend);
            const stats = maxStats(data, member);
            group.append(node('p', Object.entries(statsFr).map(([key, label]) => `${label} ${stats[key as keyof typeof statsFr]}`).join(' · ')));
            for (const [slot, itemId] of Object.entries(member.equipment ?? {})) {
                const retirer = button(`Retirer ${data.names[itemId] ?? itemId}`, () => {
                    this.act({ type: 'unequip', memberId: member.id, slot: slot as keyof NonNullable<typeof member.equipment> });
                });
                retirer.prepend(spriteImage(itemArt(itemId)));
                group.append(retirer);
            }
            for (const itemId of owned) {
                const bonus = data.equipment?.[itemId]?.bonus ?? {};
                const effects = Object.entries(bonus).map(([key, value]) => `+${value} ${statsFr[key as keyof typeof statsFr]}`).join(', ');
                const equiper = button(`Équiper ${data.names[itemId] ?? itemId} (${effects})`, () => {
                    this.act({ type: 'equip', memberId: member.id, itemId });
                }, { 'data-equiper': itemId });
                equiper.prepend(spriteImage(itemArt(itemId)));
                group.append(equiper);
            }
            p.append(group);
        }
    }

    private inventaire(p: HTMLElement, s: GameState, d: GameData): void {
        // Ruban de la planche (Elements 03, 25/11) : le sac devant « Inventaire ».
        p.querySelector('h2')?.prepend(spriteImage('menu-objets'));
        const grid = node('ul', undefined, 'inventaire');
        for (const [id, count] of Object.entries(s.inventory).filter(([, n]) => n > 0)) {
            const item = node('li');
            const images = node('span', undefined, 'case');
            images.append(spriteImage('case-inventaire'), spriteImage(itemArt(id)), node('span', `× ${count}`, 'quantite'));
            item.append(images, node('span', d.names[id] ?? id));
            grid.append(item);
        }
        while (grid.childElementCount < 8) {
            const empty = node('li', undefined, 'case');
            empty.setAttribute('aria-hidden', 'true');
            empty.append(spriteImage('case-inventaire'));
            grid.append(empty);
        }
        if (canTrade(s, d)) {
            p.append(node('p', services.solde(s.gold, d.presentation!.currency)));
            for (const item of Object.values(d.shopItems ?? {})) {
                if (item.kind !== 'consumable') continue;
                const itemId = item.id, stock = s.inventory[itemId] ?? 0;
                const ligne = node('div', undefined, 'rangee comptoir');
                const achat = button(services.achat(item.price), () => { this.act({ type: 'buy', itemId }); }, { 'data-achat': itemId });
                const vente = button(services.vente(item.price), () => { this.act({ type: 'sell', itemId }); }, { 'data-vente': itemId });
                achat.disabled = s.gold < item.price || stock >= item.stackMax;
                vente.disabled = !stock;
                ligne.append(node('strong', `${d.names[itemId] ?? itemId} × ${stock}`), achat, vente);
                p.append(ligne);
            }
        } else if (s.gold > 0) {
            const bourse = node('p');
            bourse.append(spriteImage('bourse'), ` ${s.gold} ${d.presentation?.currency ?? 'or'}`);
            p.append(bourse);
        }
        p.append(grid, planche('Types d’objets', iconesObjets));
    }

    private recrutement(contenu: HTMLElement, s: GameState, d: GameData, p: HTMLElement): void {
        const target = this.target;
        if (!target) return;
        const name = d.names[target.definitionId] ?? target.definitionId;
        const reactions = { immune: 'Immunisé', resistant: 'Résiste', neutral: 'Neutre', weak: 'Vulnérable' };
        const art = (nom: string, label = ''): HTMLElement => spriteImage(nom, label, 'e04-recrutement');
        // Fenêtre de la planche (Elements 04, 25/11) : la créature et son nom, ses cœurs (PV restants en tiers) et la
        // jauge d'affinité (chance d'apaiser), la question, et la colonne des affinités eau, feu, terre en icônes.
        const fiche = node('div', undefined, 'creature');
        const portrait = node('div', undefined, 'portrait-creature');
        portrait.append(spriteImage(foeArt(target.definitionId), name), node('p', name, 'nom-creature'));
        const etat = node('div', undefined, 'etat-creature');
        const coeurs = node('p', undefined, 'coeurs');
        const pleins = Math.max(1, Math.ceil(3 * target.hp / target.stats.hp));
        coeurs.setAttribute('role', 'img');
        coeurs.setAttribute('aria-label', `PV : ${target.hp} / ${target.stats.hp}`);
        for (let i = 0; i < 3; i++) { const c = art('coeur'); c.classList.toggle('vide', i >= pleins); coeurs.append(c); }
        const jauge = node('p', undefined, 'jauge-affinite');
        const combat = s.battle;
        const recruteur = combat?.units.filter(u => u.team === 'player' && u.hp > 0)[this.draft.chosen.length];
        const apercu = combat && recruteur
            ? apercuRecrutement(combat, recruteur, target.id, battleRules(s, d, combat))
            : { issue: 'refusee', raison: 'actor_ko' } as const;
        const niveau = apercu.issue === 'tirage' ? apercu.chance : apercu.issue === 'garantie' ? 100 : 0;
        const libelle = libelleRecrutement(apercu);
        jauge.dataset.issue = apercu.issue;
        jauge.style.setProperty('--niveau', `${niveau}%`);
        jauge.setAttribute('role', 'meter');
        jauge.setAttribute('aria-valuemin', '0');
        jauge.setAttribute('aria-valuemax', '100');
        jauge.setAttribute('aria-valuenow', String(niveau));
        jauge.setAttribute('aria-label', apercu.issue === 'tirage'
            ? `${libelle} · Affinité : ${target.affinity} · Élément : ${elements[target.element] ?? target.element}`
            : libelle);
        const piste = art('jauge-piste');
        piste.classList.add('piste');
        const remplissage = art('jauge-remplissage');
        remplissage.classList.add('remplissage');
        piste.append(remplissage);
        jauge.append(art('jauge'), piste);
        etat.append(coeurs, jauge);
        if (apercu.issue !== 'tirage') etat.append(node('p', libelle, 'libelle-recrutement'));
        portrait.append(etat);
        const question = node('p', `Recruter ${name} dans l’équipe ?`, 'question-recrutement');
        const affinites = node('div', undefined, 'affinites');
        const liste = node('ul');
        const reponse = { immune: 'fleche-haut', resistant: 'fleche-haut', neutral: 'tiret', weak: 'fleche-bas' } as const;
        for (const [element, icone] of [['water', 'affinite-eau'], ['fire', 'affinite-feu'], ['earth', 'affinite-terre']] as const) {
            const r = target.elements?.[element] ?? 'neutral';
            const li = node('li');
            li.setAttribute('aria-label', `${elements[element]} : ${reactions[r]}`);
            li.append(art(icone), art(reponse[r]));
            liste.append(li);
        }
        affinites.append(node('h3', 'Affinités'), liste);
        fiche.append(portrait, affinites, question);
        contenu.append(fiche);
        const row = node('div', undefined, 'rangee');
        const oui = button('', () => { const accept = this.onRecruit; this.fermer(p); accept?.(); },
            { 'data-recruter': 'oui', 'aria-label': 'Oui' });
        const non = button('', () => { this.fermer(p); }, { 'data-recruter': 'non', 'aria-label': 'Non' });
        oui.append(spriteImage('bouton-oui'));
        non.append(spriteImage('bouton-non'));
        row.append(oui, non);
        contenu.append(row);
    }

    private quetes(p: HTMLElement, s: GameState, d: GameData): void {
        const main = this.quetePrincipale(s, d);
        p.append(node('p', `${d.names[main.id] ?? main.id} · ${s.quest.done.length}/${main.steps.length}`));
        const progression = node('ol', undefined, 'flammes');
        progression.setAttribute('aria-label', 'Les Sept Flammes');
        flammes.forEach((art, index) => {
            const entree = node('li');
            const allumee = index === 0 && premiereFlamme(s);
            entree.dataset.flamme = allumee ? 'trouvee' : 'a-trouver';
            entree.append(spriteImage(art, `Flamme ${index + 1} ${allumee ? 'retrouvée' : 'à retrouver'}`),
                spriteImage(allumee ? 'flammeche-pleine' : 'flammeche-vide'));
            progression.append(entree);
        });
        p.append(progression);
        const list = node('ul');
        for (const plan of d.sideQuests ?? []) {
            const progress = s.sideQuests?.[plan.id];
            if (!progress || progress.phase === 'LOCKED') continue;
            const name = d.names[plan.id] ?? plan.id;
            const entry = node('li');
            if (progress.phase === 'READY' && !s.battle) {
                entry.append(button(`Réclamer : ${name}`, () => {
                    this.act({ type: 'claim_quest', questId: plan.id });
                    p.querySelector<HTMLElement>('button')?.focus({ preventScroll: true });
                }, { 'data-claim': plan.id }));
            } else {
                const done = plan.objectives.reduce((total, goal) => total + (progress.progress[goal.id] ?? 0), 0);
                const required = plan.objectives.reduce((total, goal) => total + goal.quantity, 0);
                entry.textContent = `${name} · ${progress.phase === 'COMPLETED' ? 'Terminée' : `${done}/${required}`}`;
            }
            list.append(entry);
        }
        if (list.childElementCount > 0) p.append(list);
    }

    private quetePrincipale(s: GameState, d: GameData) {
        return d.mvpQuest?.id === s.quest.questId ? d.mvpQuest : d.quest;
    }

    private victoire(p: HTMLElement, s: GameState, d: GameData): void {
        const quest = this.quetePrincipale(s, d);
        const rewards = quest.rewards;
        const art = (nom: string, label = ''): HTMLElement => spriteImage(nom, label, 'e04-recrutement');
        // Parchemin de la planche (Elements 04, 25/11) : la quête entre son emblème et la coche, « Récompenses »,
        // le gain d'expérience, puis chaque objet dans sa case.
        const nom = node('p', undefined, 'nom-quete');
        nom.append(art('embleme-quete'), node('span', d.names[quest.id] ?? quest.id), art('coche', 'Terminée'));
        const gains = node('p', undefined, 'gains');
        gains.append(art('exp', 'Expérience'), ` ${rewards.xp}`);
        const gold = rewards.gold ?? 0;
        if (gold > 0) gains.append(' · ', spriteImage('cristal-luciole'), ` ${gold}`);
        const list = node('ul', undefined, 'recompenses');
        const reward = (sprite: string, label: string): void => {
            const entry = node('li');
            const boite = node('span', undefined, 'case-recompense');
            boite.append(spriteImage(sprite));
            entry.append(boite, node('span', label));
            list.append(entry);
        };
        for (const item of rewards.items) reward(itemArt(item), d.names[item] ?? item);
        for (const { itemId, quantity } of rewards.itemStacks ?? []) {
            reward(itemArt(itemId), `${d.names[itemId] ?? itemId} × ${quantity}`);
        }
        p.append(nom, node('h3', 'Récompenses', 'titre-recompenses'), gains, list);
    }

    private reglages(p: HTMLElement): void {
        const change = (patch: Partial<Options>): void => {
            this.options = { ...this.options, ...patch };
            this.changeOptions(this.options);
        };
        const select = (label: string, id: string, values: [number, string][], selected: number, update: (n: number) => void): void => {
            const field = node('label', label);
            const input = node('select');
            input.id = id;
            for (const [v, text] of values) { const option = node('option', text); option.value = String(v); input.append(option); }
            input.value = String(selected);
            input.addEventListener('change', () => { update(Number(input.value)); });
            field.append(input);
            p.append(field);
        };
        const check = (label: string, checked: boolean, update: (value: boolean) => void): void => {
            const field = node('label', label);
            const input = node('input');
            input.type = 'checkbox';
            input.checked = checked;
            input.addEventListener('change', () => { update(input.checked); });
            field.append(input);
            p.append(field);
        };
        select('Taille du texte', 'taille-texte', [[16, 'Normale'], [19, 'Grande'], [22, 'Très grande']], this.options.taille, taille => { change({ taille }); });
        check('Réduire les animations', this.options.mouvementReduit, mouvementReduit => { change({ mouvementReduit }); });
        check('Contraste renforcé', this.options.contraste, contraste => { change({ contraste }); });
        select('Vitesse des messages', 'vitesse-messages', [[0, 'Instantanée'], [350, 'Rapide'], [750, 'Lente']], this.options.messages, messages => { change({ messages }); });
        const fieldset = node('fieldset');
        fieldset.append(node('legend', 'Touches de déplacement'));
        const fields = new Map(directions.map(dir => {
            const field = node('label', directionsFr[dir]);
            const input = node('input');
            input.type = 'text';
            input.readOnly = true;
            input.value = this.options.touches[dir];
            input.addEventListener('keydown', event => {
                if (['Tab', 'Escape', 'Enter'].includes(event.key)) return;
                event.preventDefault();
                event.stopPropagation();
                const next = remapper(this.options, dir, event.key);
                change({ touches: next.touches });
                for (const [d, control] of fields) control.value = next.touches[d];
            });
            field.append(input);
            fieldset.append(field);
            return [dir, input] as const;
        }));
        p.append(fieldset);
    }

    private puzzle(a: Element, s: GameState): void {
        const p = s.puzzle;
        if (!p) return;
        const row = document.createElement('div');
        row.className = 'rangee';
        if (solved(p)) return;
        if (p.kind === 'switches') {
            if (p.target) {
                const indice = node('p', 'Motif à reproduire : ' + p.target.map(on => on ? '●' : '○').join(' '));
                indice.dataset.indice = '';
                indice.setAttribute('role', 'img');
                indice.setAttribute('aria-label', 'Motif à reproduire : ' + p.target.map(on => on ? 'allumée' : 'éteinte').join(', '));
                a.append(indice);
            }
            p.on.forEach((on, i) => row.append(button(`Lanterne ${i + 1}${on ? ' (allumée)' : ''}`, () => { this.act({ type: 'press', index: i }); }, { 'data-lanterne': String(i) })));
        }
        row.append(button('Recommencer', () => { this.act({ type: 'reset_puzzle' }); }, { 'data-cmd': 'reset_puzzle' }));
        a.append(row);
    }

    private combattants(s: GameState, d: GameData): void {
        const list = this.root.querySelector<HTMLUListElement>('#combattants');
        if (!list) return;
        list.hidden = !s.battle;
        list.replaceChildren();
        for (const u of s.battle?.units.filter(x => x.team === 'enemy' && x.hp > 0) ?? []) {
            const li = node('li');
            Object.assign(li.dataset, { unit: u.id, team: u.team, hp: String(u.hp), max: String(u.stats.hp), recruitable: String(u.recruitable), def: u.definitionId });
            const name = u.boss ? d.boss.name : d.names[u.id] ?? d.names[u.definitionId] ?? u.id;
            const health = jauge('pv', name, u.hp, u.stats.hp);
            if (u.boss) health.dataset.boss = '';
            li.append(node('strong', name), health);
            list.append(li);
        }
    }

    private changerCommande(s: GameState, d: GameData, pick: Pick | null): void {
        const souffle = (choix: Pick | null): boolean =>
            choix?.kind === 'skill' && choix.skillId === d.presentation?.breath;
        const actualiserHud = souffle(this.draft.pick) !== souffle(pick);
        this.draft.pick = pick;
        if (actualiserHud) this.hud(s, d);
        this.renderActions(s, d);
    }

    viserEnnemi(id: string, s: GameState, d: GameData): void {
        if (!s.battle?.units.some(unit => unit.id === id && unit.team === 'enemy' && unit.hp > 0)) return;
        if (!this.draft.pick) this.changerCommande(s, d, { kind: 'attack' });
        const target = Array.from(this.root.querySelectorAll<HTMLButtonElement>('#actions [data-target]'))
            .find(button => button.dataset.target === id);
        target?.click();
    }

    private battle(a: Element, s: GameState, d: GameData): void {
        const b = s.battle;
        if (!b) return;
        const heroes = b.units.filter(u => u.team === 'player' && u.hp > 0);
        const hero = heroes[this.draft.chosen.length];
        if (!hero) { this.draft = { chosen: [], pick: null }; return; }
        const title = document.createElement('h2');
        title.textContent = `${d.names[hero.id] ?? hero.id} : que faire ?`;
        title.dataset.hero = hero.id;
        a.append(title);
        if (b.telegraph && d.presentation) a.append(node('p', d.presentation.bossWarning, 'alerte'));
        const row = document.createElement('div');
        row.className = this.draft.pick ? 'rangee commandes-combat' : 'rangee commandes-combat commandes-principales';
        const choose = (c: Command): void => {
            this.draft.chosen.push(c); this.draft.pick = null;
            if (this.draft.chosen.length >= heroes.length) { const cmds = this.draft.chosen; this.draft = { chosen: [], pick: null }; this.act({ type: 'battle', commands: cmds }); }
            else {
                this.hud(s, d);
                this.renderActions(s, d);
            }
        };
        const pick = this.draft.pick;
        const targets = (team: 'player' | 'enemy', make: (t: Unit) => Command): void => {
            for (const t of b.units.filter(u => u.team === team && u.hp > 0)) row.append(button(d.names[t.id] ?? d.names[t.definitionId] ?? t.id, () => { choose(make(t)); }, { 'data-target': t.id }));
        };
        const items = Object.values(d.rules.items).filter(item => (b.inventory[item.id] ?? 0) > 0);
        if (!pick) {
            const skills = (hero.skills ?? []).filter(k => k !== d.presentation?.basicAttack);
            const contreBoss = b.units.some(u => u.boss);
            row.append(button('Attaque', () => { this.changerCommande(s, d, { kind: 'attack' }); }, { 'data-cmd': 'attack' }, contreBoss));
            if (skills.length > 0) row.append(button('Compétence', () => { this.changerCommande(s, d, { kind: 'menu', menu: 'skill' }); }, { 'data-cmd': 'skills' }, contreBoss));
            if (items.length) row.append(button(`Objet (${items.reduce((count, item) => count + (b.inventory[item.id] ?? 0), 0)})`, () => { this.changerCommande(s, d, { kind: 'menu', menu: 'item' }); }, { 'data-cmd': 'items' }, contreBoss));
            row.append(button('Défense', () => { choose({ type: 'defend', actorId: hero.id }); }, { 'data-cmd': 'defend' }, contreBoss));
            if (hero.id === d.presentation?.leader && b.units.some(u => u.team === 'enemy' && u.recruitable && u.hp > 0)) {
                row.append(button('Apaiser', () => { this.changerCommande(s, d, { kind: 'soothe' }); }, { 'data-cmd': 'soothe' }, contreBoss));
            }
            // Contre un boss vivant, la fuite est refusée sans tirage (docs/game-rules/combat.md) : pas de bouton.
            if (!b.units.some(u => u.boss)) row.append(button('Fuite', () => { choose({ type: 'flee', actorId: hero.id }); }, { 'data-cmd': 'flee' }, contreBoss));
        } else if (pick.kind === 'menu' && pick.menu === 'skill') {
            for (const k of (hero.skills ?? []).filter(x => x !== d.presentation?.basicAttack)) {
                const def = d.rules.skills[k];
                if (!def) continue;
                const btn = button(`${d.names[k] ?? k} (${def.mpCost} PM)`, () => { this.changerCommande(s, d, { kind: 'skill', skillId: k }); }, { 'data-skill': k });
                btn.disabled = hero.mp < def.mpCost;
                row.append(btn);
            }
        } else if (pick.kind === 'menu') {
            for (const item of items) {
                row.append(button(`${d.names[item.id] ?? item.id} (+${item.heal} PV)`, () => {
                    this.draft.pick = { kind: 'item', itemId: item.id }; this.render(s, d);
                }, { 'data-item': item.id }));
            }
        } else if (pick.kind === 'attack') targets('enemy', t => ({ type: 'attack', actorId: hero.id, targetId: t.id }));
        else if (pick.kind === 'soothe') {
            for (const t of b.units.filter(u => u.team === 'enemy' && u.hp > 0 && u.recruitable)) {
                const target = button(d.names[t.definitionId] ?? t.definitionId, () => {
                    this.opener = target;
                    this.ouvrir('recrutement', s, d, t, () => { choose({ type: 'soothe', actorId: hero.id, targetId: t.id }); });
                }, { 'data-target': t.id });
                row.append(target);
            }
        }
        else if (pick.kind === 'item') targets('player', t => ({ type: 'item', actorId: hero.id, itemId: pick.itemId, targetId: t.id }));
        else {
            const def = d.rules.skills[pick.skillId];
            targets(def?.target === 'ally' ? 'player' : 'enemy', t => ({ type: 'skill', actorId: hero.id, skillId: pick.skillId, targetId: t.id }));
        }
        if (row.querySelector('[data-target]')) row.classList.add('cibles-combat');
        if (pick) row.append(button('Retour', () => { this.changerCommande(s, d, null); }, { 'data-cmd': 'back' }));
        a.append(row);
    }
}
