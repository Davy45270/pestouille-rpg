// Le changement de contrôleur peut aussi venir d’un autre onglet.
// On attend le titre ou la confirmation de la dernière écriture hors combat.
type Conteneur = Pick<ServiceWorkerContainer, 'controller' | 'register' | 'addEventListener'>;

export async function suivreLesMisesAJour(
    sw: Conteneur | undefined = typeof navigator === 'undefined' ? undefined : navigator.serviceWorker,
    recharger: () => void = () => { location.reload(); },
    pointSur: () => boolean = () => false
): Promise<() => void> {
    let miseAJour = false;
    let recharge = false;
    const verifier = (): void => {
        if (!miseAJour || recharge || !pointSur()) return;
        recharge = true;
        recharger();
    };
    if (!sw) return verifier;
    let avaitUnControleur = Boolean(sw.controller);
    sw.addEventListener('controllerchange', () => {
        const premiereInstallation = !avaitUnControleur;
        avaitUnControleur = Boolean(sw.controller);
        if (premiereInstallation || !avaitUnControleur) return;
        miseAJour = true;
        verifier();
    });
    const reg = await sw.register('./sw.js', { scope: './' });
    const activer = (w: ServiceWorker | null): void => {
        if (!w || !avaitUnControleur) return;
        if (w.state === 'installed') { w.postMessage({ type: 'SKIP_WAITING' }); return; }
        w.addEventListener('statechange', () => { if (w.state === 'installed') w.postMessage({ type: 'SKIP_WAITING' }); });
    };
    activer(reg.waiting ?? reg.installing);
    reg.addEventListener('updatefound', () => { activer(reg.installing); });
    return verifier;
}
