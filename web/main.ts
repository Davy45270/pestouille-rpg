import Phaser from 'phaser';
import { deserialize, newGame, SaveError, serialize, step, type BattleEvent, type GameAction, type GameState } from '@pestouille/engine';
import { verifierAnimations, type AnimationChecks } from './animation-check';
import { data } from './content';
import { HEIGHT, WIDTH } from './layout';
import { brancherManette } from './manette';
import { narrate } from './narrate';
import { defaults, directionPour, lireOptions, sauverOptions, type Options } from './options';
import { graineSlice, lireEtape, rejeu } from './rejeu';
import { heroIds, heroes, spriteImage } from './sprites';
import { clearSave, loadSave, writeSave } from './store';
import { Panel } from './ui';
import { GameView } from './view';
import './style.css';

const params = new URLSearchParams(location.search);
const etape = lireEtape(params.get('rejeu'));
const seed = (): string => params.get('graine') === 'slice' ? graineSlice : `partie-${Date.now().toString(36)}`;
let state: GameState | undefined;
let ready = false;
let animationChecks: AnimationChecks | undefined;
let options = { ...defaults, mouvementReduit: matchMedia('(prefers-reduced-motion: reduce)').matches };
if (!etape) {
    try { options = lireOptions(localStorage, options.mouvementReduit); } catch { /* Stockage bloqué par le navigateur. */ }
}
let pending = Promise.resolve();
let saveVersion = 0;

const view = new GameView(() => {
    ready = true;
    view.game.canvas.setAttribute('aria-hidden', 'true');
    view.render(state);
    if (params.get('animations') === '1') animationChecks = verifierAnimations(view);
    document.body.dataset.pret = 'oui';
});
const panel = new Panel(document.querySelector<HTMLElement>('#panneau')!, apply, restart, options, configure);

function configure(next: Options): void {
    options = next;
    document.documentElement.style.setProperty('--taille-texte', `${next.taille}px`);
    document.documentElement.dataset.contraste = String(next.contraste);
    document.documentElement.dataset.mouvementReduit = String(next.mouvementReduit);
    view.reduced = next.mouvementReduit;
    if (ready) view.render(state);
    if (!etape && state) {
        try { sauverOptions(localStorage, next); } catch { /* Réglage valable pour cette session. */ }
    }
}

function draw(action?: GameAction, events?: readonly BattleEvent[]): void {
    if (!state) return;
    if (ready) view.render(state, action, events);
    panel.render(state, data);
}

function apply(action: GameAction): void {
    if (!state) return;
    const wasFinished = state.finished;
    const r = step(state, data, action);
    state = r.state;
    panel.log([...narrate(r.events, data), ...r.lines]);
    draw(action, r.events);
    if (!wasFinished && state.finished) panel.ouvrir('victoire', state, data);
    if (etape) return;
    const snapshot = serialize(r.state);
    const version = ++saveVersion;
    document.body.dataset.sauvegarde = 'en-cours';
    pending = pending.then(async () => {
        const ok = await writeSave(snapshot);
        if (version !== saveVersion) return;
        document.body.dataset.sauvegarde = ok ? 'ok' : 'indisponible';
        panel.saveStatus(ok);
    });
}

function restart(): void {
    if (!etape) {
        saveVersion++;
        delete document.body.dataset.sauvegarde;
        panel.saveStatus(true);
        pending = pending.then(clearSave);
    }
    panel.resetDraft();
    state = newGame(data, seed());
    panel.log(['Nouvelle partie.', data.nodes[state.node]?.name ?? state.node]);
    draw();
}

async function boot(): Promise<void> {
    configure(options);
    const title = document.querySelector<HTMLElement>('#titre')!;
    const start = document.querySelector<HTMLButtonElement>('#jouer')!;
    const resume = document.querySelector<HTMLButtonElement>('#continuer')!;

    if (etape) {
        const replay = rejeu(etape, data);
        state = replay.state;
        draw();
        switch (etape) {
            case 'dialogue': case 'inventaire': case 'carte': case 'victoire':
                panel.ouvrir(etape, state, data);
                break;
            case 'recrutement': {
                const action = replay.action;
                panel.ouvrir(etape, state, data, replay.cible, action ? () => { apply(action); } : undefined);
                break;
            }
            default: break;
        }
    } else {
        document.querySelector('#embleme')?.append(spriteImage('logo', 'Pestouille RPG — Les Chroniques des Sept Flammes'));
        document.querySelector('#portraits')?.append(...heroIds.map(id => spriteImage(heroes[id].portrait, data.heroes[id]?.name ?? id)));
        const saved = await loadSave();
        title.hidden = false;
        resume.disabled = saved === null;
        start.addEventListener('click', () => { title.hidden = true; restart(); document.querySelector<HTMLElement>('#actions button')?.focus(); });
        resume.addEventListener('click', () => {
            if (!saved) return;
            try { state = deserialize(saved); panel.log(['Partie reprise.']); }
            catch (error) {
                state = newGame(data, seed());
                panel.log([error instanceof SaveError ? `Sauvegarde refusée : ${error.message}.` : 'Sauvegarde illisible.']);
            }
            title.hidden = true;
            draw();
            document.querySelector<HTMLElement>('#actions button')?.focus();
        });
    }
    new Phaser.Game({
        type: Phaser.AUTO, parent: 'scene', width: WIDTH, height: HEIGHT, backgroundColor: '#131f33', pixelArt: true, audio: { noAudio: true },
        scale: { mode: Phaser.Scale.FIT, autoCenter: Phaser.Scale.CENTER_HORIZONTALLY }, scene: [view]
    });
}

Object.defineProperty(window, '__PESTOUILLE_RPG_TEST__', { value: Object.freeze({
    largeurLogique: WIDTH, sprites: () => ready ? view.visibleSprites() : [], textes: () => [],
    animations: () => structuredClone(animationChecks)
}) });

document.addEventListener('keydown', event => {
    if (event.key === 'Escape' && panel.fermerFiche()) { event.preventDefault(); return; }
    if (state?.puzzle?.kind !== 'blocks' || event.target instanceof HTMLInputElement || event.target instanceof HTMLSelectElement) return;
    const dir = directionPour(options, event.key);
    if (dir) { event.preventDefault(); apply({ type: 'push', dir }); }
});
brancherManette();
void boot();
