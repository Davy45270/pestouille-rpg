import { Buffer } from 'node:buffer';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { decoderCarte, encoderCarte } from '../../apps/web/carte-url';
import { brancherGestes } from '../../apps/web/scene-gestes';

// P8 (barrière du 25/11) : deux mutations survivaient faute de test qui les distingue.
describe('adresse d’une carte éditée', () => {
    it('refuse une graine décimale, accepte une graine entière', () => {
        const carte = { nom: 'Village', base: 'village_lucioles_overworld', lignes: ['#.-'] };
        expect(decoderCarte(encoderCarte({ ...carte, graine: 7 }))).toEqual({ ...carte, graine: 7 });
        expect(decoderCarte(encoderCarte({ ...carte, graine: 1.5 }))).toBeUndefined();
    });

    it('refuse un octet invalide dans le nom encodé', () => {
        const json = Buffer.from('{"nom":"\xff","base":"village_lucioles_overworld","lignes":["#.-"]}', 'latin1');
        expect(decoderCarte(json.toString('base64url'))).toBeUndefined();
    });
});

describe('gestes sur la scène', () => {
    afterEach(() => { vi.unstubAllGlobals(); });
    const pointeur = (type: string, x: number, y: number, pointerId = 1): Event =>
        Object.assign(new Event(type), { pointerId, clientX: x, clientY: y, button: 0 });

    it('un appui long demande une sélection précise au lieu de marcher immédiatement', () => {
        vi.stubGlobal('document', { body: { dataset: {} } });
        const scene = Object.assign(new EventTarget(), { setPointerCapture: vi.fn() }) as unknown as HTMLElement;
        const toucher = vi.fn();
        brancherGestes(scene, () => true, toucher, vi.fn());
        scene.dispatchEvent(pointeur('pointerdown', 100, 100));
        scene.dispatchEvent(Object.defineProperty(pointeur('pointerup', 100, 100), 'timeStamp', { value: 100000 }));
        expect(toucher).toHaveBeenCalledWith({ x: 100, y: 100 }, true);
    });

    it.each([
        ['une capture perdue', 'lostpointercapture'],
        ['une annulation du pointeur', 'pointercancel']
    ])('%s en plein glissé arrête la marche et libère le geste', (_, type) => {
        const body = { dataset: {} as Record<string, string> };
        vi.stubGlobal('document', { body });
        const scene = Object.assign(new EventTarget(), { setPointerCapture: vi.fn() }) as unknown as HTMLElement;
        const glisser = vi.fn();
        brancherGestes(scene, () => true, vi.fn(), glisser);
        scene.dispatchEvent(pointeur('pointerdown', 100, 100));
        scene.dispatchEvent(pointeur('pointermove', 180, 100));
        expect(glisser).toHaveBeenLastCalledWith('right');
        expect(body.dataset.geste).toBe('oui');
        scene.dispatchEvent(pointeur(type, 180, 100));
        expect(glisser).toHaveBeenLastCalledWith();
        expect(body.dataset.geste).toBeUndefined();
    });
});
