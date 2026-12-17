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
    let enAttente: ServiceWorker | undefined;
    const verifier = (): void => {
        if (recharge || !pointSur()) return;
        if (miseAJour) {
            recharge = true;
            recharger();
        } else if (enAttente?.state === 'installed' && sw?.controller) {
            const worker = enAttente;
            enAttente = undefined;
            worker.postMessage({ type: 'SKIP_WAITING' });
        }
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
        const installer = (): void => {
            if (w.state !== 'installed') return;
            enAttente = w;
            verifier();
        };
        if (w.state === 'installed') installer();
        else w.addEventListener('statechange', installer);
    };
    activer(reg.waiting ?? reg.installing);
    reg.addEventListener('updatefound', () => { activer(reg.installing); });
    return verifier;
}
