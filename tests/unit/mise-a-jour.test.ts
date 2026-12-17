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
