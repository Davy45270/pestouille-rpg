import type { Dir, TilePoint } from '@pestouille/engine';
import { lireGeste } from './gestes';

export function brancherGestes(scene: HTMLElement, peutToucher: () => boolean,
    toucher: (point: TilePoint) => void, glisser: (direction?: Dir) => void): void {
    let geste: { id: number; depart: TilePoint; glisse: boolean } | undefined;
    const point = (event: PointerEvent): TilePoint => ({ x: event.clientX, y: event.clientY });
    scene.addEventListener('pointerdown', event => {
        if (geste || event.button !== 0 || !peutToucher()) return;
        geste = { id: event.pointerId, depart: point(event), glisse: false };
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
        geste = undefined;
        glisser();
        if (!lecture.glisse && peutToucher()) toucher(point(event));
    });
    const annuler = (event: PointerEvent): void => {
        if (geste?.id !== event.pointerId) return;
        geste = undefined;
        glisser();
    };
    scene.addEventListener('pointercancel', annuler);
    scene.addEventListener('lostpointercapture', annuler);
}
