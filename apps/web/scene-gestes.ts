import type { Dir, TilePoint } from '@pestouille/engine';
import { lireGeste } from './gestes';

export function brancherGestes(scene: HTMLElement, peutToucher: () => boolean,
    toucher: (point: TilePoint) => void, glisser: (direction?: Dir) => void): void {
    let geste: { id: number; depart: TilePoint; glisse: boolean } | undefined;
    const point = (event: PointerEvent): TilePoint => ({ x: event.clientX, y: event.clientY });
    const fin = (): void => { geste = undefined; delete document.body.dataset.geste; };
    scene.addEventListener('pointerdown', event => {
        // Un nouveau doigt posé alors qu'un geste n'a jamais reçu son lever (lever perdu pendant l'ouverture d'une
        // fiche, par exemple) : l'ancien geste est abandonné, sinon plus aucun toucher ne passerait.
        if (geste && geste.id !== event.pointerId) { fin(); glisser(); }
        if (geste || event.button !== 0 || !peutToucher()) return;
        geste = { id: event.pointerId, depart: point(event), glisse: false };
        document.body.dataset.geste = 'oui';
        scene.setPointerCapture(event.pointerId);
    });
    scene.addEventListener('pointermove', event => {
        if (geste?.id !== event.pointerId) return;
        const lecture = lireGeste(geste.depart, point(event), geste.glisse);
        geste.glisse = lecture.glisse;
        if (geste.glisse) glisser(lecture.direction);
    });
    scene.addEventListener('pointerup', event => {
        if (geste?.id !== event.pointerId) return;
        const lecture = lireGeste(geste.depart, point(event), geste.glisse);
        fin();
        glisser();
        if (!lecture.glisse && peutToucher()) toucher(point(event));
    });
    const annuler = (event: PointerEvent): void => {
        if (geste?.id !== event.pointerId) return;
        fin();
        glisser();
    };
    scene.addEventListener('pointercancel', annuler);
    scene.addEventListener('lostpointercapture', annuler);
}
