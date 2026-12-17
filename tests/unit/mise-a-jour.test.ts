import { expect, it, vi } from 'vitest';
import { suivreLesMisesAJour } from '../../apps/web/mise-a-jour';

it('un changement de contrôleur attend un point sûr et ne recharge qu’une fois', async () => {
    const sw = Object.assign(new EventTarget(), {
        controller: {},
        register: () => Promise.resolve(new EventTarget())
    });
    const recharger = vi.fn();
    let sur = false;
    const verifier = await suivreLesMisesAJour(sw as unknown as ServiceWorkerContainer, recharger, () => sur);
    sw.dispatchEvent(new Event('controllerchange'));
    expect(recharger).not.toHaveBeenCalled();
    verifier();
    expect(recharger).not.toHaveBeenCalled();
    sur = true;
    verifier();
    sw.dispatchEvent(new Event('controllerchange'));
    expect(recharger).toHaveBeenCalledOnce();
});

it('sans point sûr déclaré, l’éditeur ne perd pas la carte en cours', async () => {
    const sw = Object.assign(new EventTarget(), {
        controller: {},
        register: () => Promise.resolve(new EventTarget())
    });
    const recharger = vi.fn();
    const verifier = await suivreLesMisesAJour(sw as unknown as ServiceWorkerContainer, recharger);
    sw.dispatchEvent(new Event('controllerchange'));
    verifier();
    expect(recharger).not.toHaveBeenCalled();
});

it('après la première prise de contrôle, traite la mise à jour dans la même session', async () => {
    const reg = Object.assign(new EventTarget(), { installing: { state: 'installed', postMessage: vi.fn() } });
    const sw = Object.assign(new EventTarget(), {
        controller: null as object | null,
        register: () => Promise.resolve(reg)
    });
    const recharger = vi.fn();
    await suivreLesMisesAJour(sw as unknown as ServiceWorkerContainer, recharger, () => true);
    expect(reg.installing.postMessage).not.toHaveBeenCalled();
    sw.controller = {};
    sw.dispatchEvent(new Event('controllerchange'));
    expect(recharger).not.toHaveBeenCalled();
    reg.installing = { state: 'installed', postMessage: vi.fn() };
    reg.dispatchEvent(new Event('updatefound'));
    expect.soft(reg.installing.postMessage).toHaveBeenCalledWith({ type: 'SKIP_WAITING' });
    sw.controller = {};
    sw.dispatchEvent(new Event('controllerchange'));
    expect(recharger).toHaveBeenCalledOnce();
});

it.each(['installed', 'installing'])('diffère aussi l’activation du worker %s jusqu’au point sûr', async etat => {
    const worker = Object.assign(new EventTarget(), { state: etat, postMessage: vi.fn() });
    const reg = Object.assign(new EventTarget(), etat === 'installed' ? { waiting: worker } : { installing: worker });
    const sw = Object.assign(new EventTarget(), { controller: {}, register: () => Promise.resolve(reg) });
    let sur = false;
    const recharger = vi.fn();
    const verifier = await suivreLesMisesAJour(sw as unknown as ServiceWorkerContainer, recharger, () => sur);
    if (etat === 'installing') {
        worker.state = 'installed';
        worker.dispatchEvent(new Event('statechange'));
    }
    verifier();
    expect(worker.postMessage).not.toHaveBeenCalled();
    sur = true;
    verifier();
    verifier();
    expect(worker.postMessage).toHaveBeenCalledExactlyOnceWith({ type: 'SKIP_WAITING' });
    expect(recharger).not.toHaveBeenCalled();
    sur = false;
    sw.dispatchEvent(new Event('controllerchange'));
    expect(recharger).not.toHaveBeenCalled();
    sur = true;
    verifier();
    expect(recharger).toHaveBeenCalledOnce();
});
