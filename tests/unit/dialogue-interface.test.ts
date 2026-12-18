import { cadreFenetre } from '@pestouille/renderer-phaser/sprites';
import { readFileSync } from 'node:fs';
import { afterEach, expect, it, vi } from 'vitest';
import { canEnter, currentDialogue, gridRoute, newGame, step, type GameAction, type GameState, type ReplayLog } from '@pestouille/engine';
import { sceneContentErrors } from '@pestouille/content';
import dialogues from '../../content/dialogues/first_flame.json';
import scene from '../../content/scenes/first_flame.json';
import campagne from '../../web/journal-campagne.json';
import { centreLocuteurVillage, ZOOM_VILLAGE_CSS } from '../../packages/renderer-phaser/src/village';
import { newCampaign } from '../../apps/web/campaign';
import { defaults } from '../../apps/web/options';
import { cadresVisibles } from '../../apps/web/cadres-visibles';
import { Panel } from '../../apps/web/ui';
import { rejeu, repliqueExpressive } from '../../apps/web/rejeu';
import { data, playSlice } from './slice-bot';

class ElementTemoin {
    private readonly childNodes: (ElementTemoin | string)[] = [];
    get children(): ElementTemoin[] {
        return this.childNodes.filter(child => typeof child !== 'string');
    }
    readonly dataset: Record<string, string> = {};
    readonly attributes: Record<string, string> = {};
    readonly style = { setProperty: vi.fn() };
    className = '';
    readonly classList = {
        add: vi.fn(),
        toggle: (nom: string, present: boolean) => {
            const classes = this.className.split(/\s+/u).filter(classe => classe && classe !== nom);
            if (present) classes.push(nom);
            this.className = classes.join(' ');
        }
    };
    readonly controls: Map<string, ElementTemoin> = new Map();
    get textContent(): string {
        return this.childNodes.map(child => typeof child === 'string' ? child : child.textContent).join('');
    }
    set textContent(value: string) {
        this.replaceChildren(...(value ? [value] : []));
    }
    hidden = false;
    disabled = false;

    click(): void {
        if (!this.disabled) for (const [, listener] of this.addEventListener.mock.calls.filter(([type]) => type === 'click')) listener();
    }
    naturalWidth = 100;
    checkVisibility(): boolean { return !this.hidden; }
    getBoundingClientRect() { return { left: 0, right: 20, top: 0, bottom: 20 }; }
    get childElementCount(): number { return this.children.length; }
    toggleAttribute(key: string, force: boolean): void {
        if (force) this.setAttribute(key, '');
        else this.removeAttribute(key);
    }
    removeAttribute(key: string): void { Reflect.deleteProperty(this.attributes, key); }

    constructor(readonly tag: string) {}
    setAttribute(key: string, value: string): void { this.attributes[key] = value; }
    addEventListener = vi.fn<(event: string, listener: () => void) => void>();
    append(...children: (ElementTemoin | string)[]): void { this.childNodes.push(...children); }
    prepend(...children: (ElementTemoin | string)[]): void { this.childNodes.unshift(...children); }
    replaceChildren(...children: (ElementTemoin | string)[]): void { this.childNodes.splice(0, this.childNodes.length, ...children); }
    querySelector(selector: string): ElementTemoin | null { return this.controls.get(selector) ?? null; }
    descendants(): ElementTemoin[] { return this.children.flatMap(child => [child, ...child.descendants()]); }
    contains(element: ElementTemoin | undefined): boolean { return element !== undefined && (this === element || this.descendants().includes(element)); }
}

const html = readFileSync(new URL('../../index.html', import.meta.url), 'utf8');

function elementDeLaPage(id: string): ElementTemoin {
    const tag = html.match(new RegExp(`<([a-z][\\w-]*)\\s+[^>]*\\bid="${id}"[^>]*>`))?.[1];
    if (!tag) throw new Error(`Élément absent de index.html (#${id})`);
    return new ElementTemoin(tag);
}

function interfaceTemoin(presenceVillage?: () => readonly string[], cadrerDialogue?: (locuteur?: string) => void) {
    const root = elementDeLaPage('panneau');
    const fiche = elementDeLaPage('fiche');
    const actions = elementDeLaPage('actions');
    const menus = new Map([
        ['#ouvrir-menus', elementDeLaPage('ouvrir-menus')],
        ['#menus', elementDeLaPage('menus')]
    ]);
    root.controls.set('#fiche', fiche);
    root.controls.set('#actions', actions);
    vi.stubGlobal('HTMLElement', ElementTemoin);
    vi.stubGlobal('HTMLImageElement', class extends ElementTemoin {});
    vi.stubGlobal('document', {
        body: new ElementTemoin('body'), createElement: (tag: string) => new ElementTemoin(tag),
        querySelector: (selector: string) => menus.get(selector) ?? null
    });
    const act = vi.fn<(action: GameAction) => void>();
    const panel = new Panel(root as unknown as HTMLElement, act, () => false, () => {}, defaults, () => {}, undefined, undefined, presenceVillage, cadrerDialogue);
    return { panel, fiche, actions, act };
}

afterEach(() => { vi.unstubAllGlobals(); });

function voeuAvecQuestionEglantine() {
    const state = { ...newGame(data, 'fete'), node: 'village.place', activeQuestEvent: 'fete_voeu' };
    const { key, event } = currentDialogue(state, data);
    if (event?.kind !== 'talk') throw new Error('Dialogue du vœu introuvable');
    const question = dialogues.fete_voeu.fr[1]!;
    const place = data.nodes[state.node]!;
    // Place une réplique de PNJ sur la page à choix pour vérifier les deux affichages ensemble.
    const questEvents = (place.questEvents ?? []).map(entry => entry.id === key ? { ...entry, event: { ...event, question } } : entry);
    const donnees = { ...data, nodes: { ...data.nodes, [state.node]: { ...place, questEvents } } };
    return { state, key, event, question, donnees };
}

const pagesAChoix = Object.entries(data.nodes).flatMap(([node, lieu]) =>
    (lieu.questEvents ?? []).flatMap(({ id, event, requires }) =>
        event.kind === 'talk' && event.choices?.length && !event.lines.length
            ? [{ id, node, question: event.question, choices: event.choices, flags: requires ?? [] }] : []));

it('découvre les dix pages à question et choix', () => {
    expect(pagesAChoix).toHaveLength(10);
});

function verifierQuestion(fiche: ElementTemoin, question: string | undefined): void {
    expect(question?.trim()).toBeTruthy();
    const texte = question!.replace(/^[^:]+:\s*/u, '');
    expect(texte.trim()).not.toBe('');
    expect(fiche.hidden).toBe(false);
    const replique = fiche.descendants().find(el => el.tag === 'p');
    expect(replique?.textContent).toBe(texte);
    expect(replique?.hidden).toBe(false);
    expect(fiche.descendants().find(el => el.attributes['data-replique'] === 'suivante')?.hidden).toBe(true);
}

function cliquerChoix(fiche: ElementTemoin, choiceId: string): void {
    const choix = fiche.descendants().find(el => el.className === 'rangee choix-dialogue');
    expect(choix?.hidden).toBe(false);
    const bouton = choix?.children.find(el => el.attributes['data-choix'] === choiceId);
    expect(bouton).toMatchObject({ hidden: false, disabled: false });
    bouton!.click();
}

it.each(pagesAChoix)('affiche la question et enregistre chaque choix de $id en ouverture directe', ({ id, node, question, choices, flags }) => {
    for (const choix of choices) {
        const { panel, fiche, act } = interfaceTemoin();
        let state: GameState = { ...newCampaign(data, 'dialogue'), node, activeQuestEvent: id, flags: [...flags, ...choix.requires ?? []] };
        act.mockImplementation(action => { state = step(state, data, action).state; });
        panel.ouvrir('dialogue', state, data);
        verifierQuestion(fiche, question);
        cliquerChoix(fiche, choix.id);
        expect(state.dialogueChoices[id]).toBe(choix.id);
    }
});

it('affiche les questions et enregistre les choix après les branches menant à une autre page à choix', () => {
    const transitions: string[] = [];
    let campagneEnCours = newCampaign(data, campagne.seed);
    for (const action of (campagne.log as ReplayLog).actions) {
        const depart = campagneEnCours;
        campagneEnCours = step(depart, data, action).state;
        if (action.type !== 'choose_dialogue') continue;
        const source = pagesAChoix.find(page => page.id === currentDialogue(depart, data).key);
        if (!source) continue;
        for (const choix of source.choices) {
            if (!choix.lines?.length) continue;
            const suite = step(depart, data, { type: 'choose_dialogue', choiceId: choix.id }).state;
            const cible = pagesAChoix.find(page => page.id === suite.activeQuestEvent && page.id !== source.id);
            if (!cible) continue;
            transitions.push(`${choix.id} → ${cible.id}`);
            for (const reponse of cible.choices) {
                if (reponse.requires?.some(flag => !suite.flags.includes(flag))) continue;
                const { panel, fiche, act } = interfaceTemoin();
                let state = depart;
                act.mockImplementation(commande => {
                    state = step(state, data, commande).state;
                    panel.render(state, data);
                });
                panel.ouvrir('dialogue', state, data);
                cliquerChoix(fiche, choix.id);
                expect(currentDialogue(state, data).key).toBe(cible.id);
                for (const ligne of choix.lines) {
                    expect(fiche.descendants().find(el => el.tag === 'p')?.textContent).toBe(ligne.replace(/^[^:]+:\s*/u, ''));
                    const suivante = fiche.descendants().find(el => el.attributes['data-replique'] === 'suivante');
                    expect(suivante?.hidden).toBe(false);
                    suivante!.click();
                }
                verifierQuestion(fiche, cible.question);
                cliquerChoix(fiche, reponse.id);
                expect(state.dialogueChoices[cible.id]).toBe(reponse.id);
            }
        }
    }
    expect(transitions).toContain('doyen_choix_a → vigie_choix');
});

it.each([
    [844, 390, 'fete_voeu_a'],
    [412, 488, 'fete_voeu_b']
] as const)('cadre Églantine hors champ en %i×%i et permet de lire la réponse %s', (largeur, hauteur, choiceId) => {
    const largeurMonde = largeur / ZOOM_VILLAGE_CSS;
    const hauteurMonde = hauteur / ZOOM_VILLAGE_CSS;
    const champMeneur = { x: 512 - largeurMonde, y: 384 - hauteurMonde, width: largeurMonde, height: hauteurMonde };
    const sprite = { left: 216, right: 232, top: 136, bottom: 160 };
    const gardeBasse = 65;
    let champ = champMeneur;
    const visible = () => sprite.left >= champ.x && sprite.right <= champ.x + champ.width
        && sprite.top >= champ.y && sprite.bottom <= champ.y + champ.height - gardeBasse;
    const { panel, fiche, act } = interfaceTemoin(() => ['Églantine'], locuteur => {
        const centre = locuteur === 'Églantine' ? centreLocuteurVillage(champMeneur, sprite, 0, gardeBasse) : undefined;
        champ = centre ? { ...champMeneur, x: centre.x - largeurMonde / 2, y: centre.y - hauteurMonde / 2 } : champMeneur;
    });
    const { state, key, event, question, donnees } = voeuAvecQuestionEglantine();
    expect(visible()).toBe(false);
    panel.ouvrir('dialogue', state, donnees);
    const replique = () => fiche.descendants().find(el => el.tag === 'p');
    const suivante = () => fiche.descendants().find(el => el.attributes['data-replique'] === 'suivante');
    const choix = fiche.descendants().find(el => el.className === 'rangee choix-dialogue');
    expect(visible()).toBe(true);
    expect(replique()?.hidden).toBe(false);
    expect(replique()?.textContent).toBe(question.replace(/^Églantine\s*:\s*/u, ''));
    expect(choix?.hidden).toBe(false);
    expect(choix?.children).toHaveLength(2);
    expect(suivante()?.hidden).toBe(true);
    choix?.children.find(el => el.attributes['data-choix'] === choiceId)?.addEventListener.mock.calls[0]?.[1]();
    expect(act).toHaveBeenCalledWith({ type: 'choose_dialogue', choiceId });
    const apresChoix: GameState = { ...state, dialogueChoices: { [key]: choiceId } };
    delete apresChoix.activeQuestEvent;
    panel.render(apresChoix, donnees);
    const lignes = event.choices?.find(c => c.id === choiceId)?.lines ?? [];
    expect(lignes).toHaveLength(5);
    for (const ligne of lignes) {
        expect(champ === champMeneur).toBe(!ligne.startsWith('Églantine'));
        expect(replique()?.hidden).toBe(false);
        expect(replique()?.textContent).toBe(ligne.replace(/^(?:Pestouille|Églantine)\s*:\s*/u, ''));
        expect(suivante()?.hidden).toBe(false);
        suivante()?.addEventListener.mock.calls[0]?.[1]();
    }
    panel.ouvrir('dialogue', state, donnees);
    expect(visible()).toBe(true);
    expect(panel.fermerFiche()).toBe(true);
    expect(champ).toBe(champMeneur);
});

it('garde le texte, le portrait et les choix affichés si la présence change après le cadrage', () => {
    let presents = ['Églantine'];
    const presence = vi.fn(() => presents);
    const { panel, fiche, act } = interfaceTemoin(presence, vi.fn());
    const { state, donnees, question } = voeuAvecQuestionEglantine();
    panel.ouvrir('dialogue', state, donnees);
    const verifierReplique = () => {
        const replique = fiche.descendants().find(el => el.tag === 'p');
        expect(replique).toMatchObject({ hidden: false, textContent: question.replace(/^Églantine\s*:\s*/u, '') });
        expect(fiche.descendants().find(el => el.className === 'portrait-dialogue')).toMatchObject({ hidden: false });
        expect(fiche.descendants().some(el => el.dataset.sprite === 'eglantine-portrait')).toBe(true);
        const choix = fiche.descendants().find(el => el.className === 'rangee choix-dialogue');
        expect(choix?.hidden).toBe(false);
        expect(choix?.children).toHaveLength(2);
        return choix;
    };
    verifierReplique();
    presents = [];
    panel.render(state, donnees);
    const choix = verifierReplique();
    expect(presence).toHaveBeenCalledTimes(1);
    choix?.children.find(el => el.attributes['data-choix'] === 'fete_voeu_a')?.addEventListener.mock.calls[0]?.[1]();
    expect(act).toHaveBeenCalledWith({ type: 'choose_dialogue', choiceId: 'fete_voeu_a' });
});

it('retient la réplique et les choix si le PNJ est absent de la carte à l’ouverture', () => {
    const cadrer = vi.fn();
    let presents: string[] = [];
    const { panel, fiche } = interfaceTemoin(() => presents, cadrer);
    const { state, donnees } = voeuAvecQuestionEglantine();
    panel.ouvrir('dialogue', state, donnees);
    expect(cadrer).toHaveBeenCalledWith(undefined);
    expect(fiche.descendants().find(el => el.tag === 'p')).toMatchObject({ hidden: true, textContent: '' });
    expect(fiche.dataset).not.toHaveProperty('interlocuteur');
    expect(fiche.descendants().find(el => el.className === 'portrait-dialogue')).toMatchObject({ hidden: true });
    expect(fiche.descendants().find(el => el.className === 'rangee choix-dialogue')).toMatchObject({ hidden: true });
    presents = ['Églantine'];
    panel.render(state, donnees);
    expect(fiche.descendants().find(el => el.tag === 'p')?.hidden).toBe(true);
    panel.ouvrir('dialogue', state, donnees);
    expect(fiche.descendants().find(el => el.tag === 'p')?.hidden).toBe(false);
});

it.each([
    ['village.place', 'doyen_choix', 'Aubépin, le doyen'],
    ['village.inn', 'fete_brioche', "Brioche, l'aubergiste"],
    ['village.clinic', 'sauge_porteur', "Sauge, l'herboriste"],
    ['village.place', 'vigie_choix', 'Mirabelle, la guetteuse']
])('affiche la fonction de %s dans le dialogue %s', (node, activeQuestEvent, titre) => {
    const { panel, fiche } = interfaceTemoin();
    panel.ouvrir('dialogue', { ...newGame(data, 'habitants'), node, activeQuestEvent }, data);
    expect(fiche.descendants().filter(element => element.tag === 'strong').map(element => element.textContent)).toEqual([titre]);
});

it.each([
    ['village.place', 'epilogue_flammes'],
    ['forest.entry', 'retour_foret'],
    ['forest.glade', 'clairiere_murmures'],
    ['temple.antechamber', 'antichambre_lumiere']
])('présente la narration de %s (%s) sans locuteur ni portrait', (node, activeQuestEvent) => {
    const { panel, fiche } = interfaceTemoin();
    panel.ouvrir('dialogue', { ...newGame(data, 'narration'), node, activeQuestEvent }, data);
    const contenu = fiche.descendants();
    expect(contenu.filter(element => element.tag === 'p')).toHaveLength(1);
    expect(contenu.some(element => element.tag === 'strong')).toBe(false);
    expect(contenu.flatMap(element => element.dataset.sprite ?? [])).toEqual(Array.from({ length: 9 }, () => 'panneau-dialogue'));
    expect(fiche.dataset).not.toHaveProperty('interlocuteur');
});

it('la fresque démarre sans quête annexe, montre son motif et autorise la clé après deux appuis', () => {
    const { panel, actions } = interfaceTemoin();
    const { actions: parcours } = playSlice('fresque');
    let etat = newGame(data, 'fresque');
    for (const action of parcours) {
        etat = step(etat, data, action).state;
        if (etat.node === 'temple.hall') break;
    }
    expect(etat.node).toBe('temple.hall');
    expect(etat.activeQuestEvent).toBe('fresque');
    expect(etat.sideQuests?.quest_sanctuaire?.phase).toBe('LOCKED');
    const accesCle = () => canEnter(data.world, 'temple.key', [...etat.flags, 'blocks_solved', 'switches_solved']);
    expect(accesCle()).toBe(false);
    panel.render(etat, data);
    const indices = () => actions.descendants().filter(element => Object.hasOwn(element.dataset, 'indice'));
    expect(indices().map(indice => indice.textContent)).toEqual(['Motif à reproduire\u00a0: ● ○ ●']);
    expect(indices()[0]?.attributes['aria-label']).toContain('allumée, éteinte, allumée');
    etat = step(etat, data, { type: 'press', index: 0 }).state;
    expect(accesCle()).toBe(false);
    etat = step(etat, data, { type: 'press', index: 2 }).state;
    panel.render(etat, data);
    expect(indices()).toEqual([]);
    expect(accesCle()).toBe(true);
    expect(gridRoute(etat, data, 'temple.blocks')?.length).toBeGreaterThan(0);
});

it('Églantine et Aubépin ont leur grand portrait et le nom dans le bandeau du parchemin', () => {
    const { panel, fiche } = interfaceTemoin();
    const start = newGame(data, 'portrait');
    for (const [state, portrait, nom] of [
        [start, 'eglantine-portrait', 'Églantine'],
        [{ ...start, activeQuestEvent: 'doyen_choix' }, 'aubepin-portrait', 'Aubépin']
    ] as const) {
        panel.ouvrir('dialogue', state, data);
        const portraits = fiche.descendants().filter(el => el.dataset.sprite === portrait);
        expect(portraits.map(el => el.tag)).toEqual(['img']);
        const bandeau = fiche.descendants().find(el => el.tag === 'strong');
        expect(bandeau).toMatchObject({ className: 'nom-interlocuteur' });
        expect(bandeau?.textContent).toContain(nom);
        expect(fiche.descendants().some(el => el.dataset.sprite === 'panneau-dialogue')).toBe(true);
    }
});


it('les trois fiches sont des modales à cadre bois avec leurs commandes et contenus propres', () => {
    const { panel, fiche } = interfaceTemoin();
    for (const id of ['inventaire', 'recrutement', 'victoire'] as const) {
        const { state, cible } = rejeu(id, data);
        panel.ouvrir(id, state, data, cible);
        expect(fiche.attributes).toMatchObject({ 'data-modale': '', role: 'dialog', 'aria-modal': 'true' });
        const contenu = fiche.descendants();
        expect(fiche.className.split(/\s+/u)).toContain('panneau-bois');
        if (id === 'recrutement') {
            expect(contenu.filter(el => el.tag === 'button').map(el => el.attributes['data-recruter'])).toEqual(['oui', 'non']);
            expect(contenu.flatMap(el => el.dataset.sprite ?? [])).toEqual(expect.arrayContaining(['bouton-oui', 'bouton-non']));
        } else {
            expect(contenu.some(el => el.tag === 'button' && el.textContent === 'Fermer')).toBe(true);
            const liste = contenu.find(el => el.tag === 'ul');
            if (id === 'inventaire') expect(liste?.childElementCount).toBeGreaterThan(7);
            else {
                // Planche Elements 04 (25/11) : l'expérience sur sa ligne « EXP », les objets en cases.
                expect(liste?.children.map(el => el.textContent)).toEqual(['Première flamme']);
                expect(contenu.find(el => el.className === 'gains')?.textContent).toContain('180');
            }
        }
    }
});

it('la victoire affiche les cristaux lorsque la récompense en contient', () => {
    const { panel, fiche } = interfaceTemoin();
    const { state } = rejeu('victoire', data);
    const mvp = data.mvpQuest?.id === state.quest.questId ? data.mvpQuest : undefined;
    panel.ouvrir('victoire', state, mvp
        ? { ...data, mvpQuest: { ...mvp, rewards: { ...mvp.rewards, gold: 3 } } }
        : { ...data, quest: { ...data.quest, rewards: { ...data.quest.rewards, gold: 3 } } });
    expect(fiche.descendants().find(el => el.className === 'recompenses')?.children.map(el => el.textContent))
        .toEqual(['Première flamme']);
    expect(fiche.descendants().find(el => el.className === 'gains')?.textContent.replace(/\s+/gu, ' ').trim()).toBe('180 · 3');
});


it('affiche une seule réplique et la flèche avance sans conserver la précédente', () => {
    const { panel, fiche } = interfaceTemoin();
    const { state } = rejeu('dialogue', data);
    panel.ouvrir('dialogue', state, data);
    const lignes = () => fiche.descendants().filter(el => el.tag === 'p').map(el => el.textContent);
    const suivante = () => fiche.descendants().find(el => el.attributes['data-replique'] === 'suivante')!;
    expect(lignes()).toHaveLength(1);
    expect(lignes()[0]).toContain('Les Sept Flammes');
    expect(suivante().textContent).toBe('▼');
    suivante().addEventListener.mock.calls[0]![1]();
    expect(lignes()).toHaveLength(1);
    expect(lignes()[0]).toContain('Une luciole');
    panel.ouvrir('dialogue', state, data);
    expect(lignes()[0]).toContain('Les Sept Flammes');
});


const expressions = [
    ['[E1500]', 'joie'], ['[E1501]', 'mefiance'], ['[E1502]', 'surprise'],
    ['[E1503]', 'colere'], ['[E1504]', 'bouderie'], ['[E1505]', 'sommeil']
] as const;

it.each(expressions)('%s affiche le cadre de Pestouille correspondant au ton %s', (_, ton) => {
    const cadrer = vi.fn();
    const { panel, fiche } = interfaceTemoin(() => [], cadrer);
    const { state } = rejeu('dialogue-pestouille', data);
    const index = repliqueExpressive(state, data);
    const { event } = currentDialogue(state, data);
    const line = event && 'lines' in event ? event.lines[index] : undefined;
    expect(line).toMatch(/^Pestouille/u);
    panel.ouvrir('dialogue', state, { ...data, dialogueTones: { [line!]: ton } }, undefined, undefined, index);
    const portrait = fiche.descendants().find(el => el.dataset.expression);
    expect(cadrer).toHaveBeenCalledWith(undefined);
    expect(fiche.descendants().find(el => el.className === 'portrait-dialogue')?.hidden).toBe(false);
    expect(portrait?.dataset.expression).toBe(ton);
    expect(portrait?.descendants().find(el => el.dataset.sprite)?.dataset.cadre)
        .toBe(`p02-pestouille/sprite-pestouille-expression-${ton}`);
});

it('affiche la joie par défaut et rétablit le portrait de l’interlocuteur à la réplique suivante', () => {
    const { panel, fiche } = interfaceTemoin();
    const { state } = rejeu('dialogue-pestouille', data);
    const index = repliqueExpressive(state, data);
    panel.ouvrir('dialogue', state, { ...data, dialogueTones: {} }, undefined, undefined, index);
    expect(fiche.descendants().find(el => el.dataset.expression)?.dataset.expression).toBe('joie');
    fiche.descendants().find(el => el.attributes['data-replique'] === 'suivante')?.addEventListener.mock.calls[0]![1]();
    expect(fiche.descendants().some(el => el.dataset.expression)).toBe(false);
});

it.each([false, true])('relève le cadre de surprise dans le DOM et les cadres Phaser, portrait masqué = %s', masque => {
    const { panel, fiche } = interfaceTemoin();
    const { state } = rejeu('dialogue-pestouille', data);
    panel.ouvrir('dialogue', state, data, undefined, undefined, repliqueExpressive(state, data));
    const portrait = fiche.descendants().find(el => el.dataset.sprite === 'pestouille-expression-surprise')!;
    portrait.hidden = masque;
    vi.stubGlobal('window', { innerWidth: 390, innerHeight: 844 });
    const dom = { querySelectorAll: () => [portrait] } as unknown as Document;
    const scene = ['redessine/eglantine-terrain', 'pestouille-east/sprite-pestouille-east-walk-01'];
    if (masque) expect(cadresVisibles(dom, scene)).toEqual([...scene].sort());
    else expect(cadresVisibles(dom, scene)).toEqual([...scene, 'p02-pestouille/sprite-pestouille-expression-surprise'].sort());
});

it('les tons des répliques sont contrôlés par le schéma et visent bien une réplique de Pestouille', () => {
    expect(sceneContentErrors(scene, { ...dialogues, appel_eglantine: { ...dialogues.appel_eglantine, tons: { '1': 'neutre' } } }))
        .toContainEqual(expect.stringContaining('dialogues/appel_eglantine/tons/1'));
    expect(sceneContentErrors(scene, { ...dialogues, appel_eglantine: { ...dialogues.appel_eglantine, tons: { '0': 'surprise' } } }))
        .toContain('dialogues/appel_eglantine/tons/0: réplique de Pestouille absente (fr)');
});

it.each(['case-inventaire', 'panneau-dialogue'] as const)('le cadre %s garde ses angles et ses quatre filets sans étirer la planche entière', nom => {
    interfaceTemoin();
    const cadre = cadreFenetre(nom);
    const morceaux = Array.from(cadre.children) as HTMLElement[];
    expect(morceaux.map(m => m.style.gridArea)).toEqual(['1 / 1', '1 / 2', '1 / 3', '2 / 1', '2 / 3', '3 / 1', '3 / 2', '3 / 3']);
    expect(new Set(morceaux.map(m => m.style.backgroundPosition)).size).toBe(8);
    for (const m of morceaux) expect(m.dataset.sprite).toBe(nom);
    for (const m of morceaux) expect(m.style.backgroundImage).toContain(nom === 'case-inventaire' ? 'e03-interface.webp' : 'm01-fonds.webp');
});

it('au camp, annuler préserve la créature et confirmer transmet son identifiant', () => {
    const { state } = playSlice('graine-1');
    const moussin = state.reserve[0]!;
    const { panel, fiche, act } = interfaceTemoin();
    const confirmer = vi.fn().mockReturnValueOnce(false).mockReturnValueOnce(true);
    vi.stubGlobal('confirm', confirmer);
    panel.ouvrir('camp', { ...state, node: 'forest.camp' }, data);
    const bouton = fiche.descendants().find(e => e.tag === 'button' && e.textContent === `Relâcher ${moussin.name}`)!;
    bouton.click();
    expect(confirmer).toHaveBeenCalledWith(`Relâcher définitivement ${moussin.name} (niveau ${moussin.level}) ?`);
    expect(act).not.toHaveBeenCalled();
    bouton.click();
    expect(act).toHaveBeenCalledExactlyOnceWith({ type: 'release', reserveId: moussin.id });
});
