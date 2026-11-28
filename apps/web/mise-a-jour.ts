// Mise à jour du jeu sur le téléphone : une nouvelle version s'affiche dès le premier rechargement.
//
// Avant, le service worker (registerType 'autoUpdate', registerSW.js injecté) s'activait seul pendant que l'ancienne
// version était déjà affichée, servie par l'ancien précache : il fallait recharger une deuxième fois. Désormais la page
// enregistre elle-même le service worker (injectRegister: false, registerType 'prompt') : la nouvelle version attend
// (« waiting ») tant que la page ne l'a pas vue, ce qui supprime toute course ; la page lui demande alors de prendre la
// main (SKIP_WAITING) et se recharge une fois, quand elle change de contrôleur, sur la nouvelle version.
// Premier chargement (aucun contrôleur) : le service worker s'installe et prend la main sans recharger la page.

type Conteneur = Pick<ServiceWorkerContainer, 'controller' | 'register' | 'addEventListener'>;

export async function suivreLesMisesAJour(
    sw: Conteneur | undefined = typeof navigator === 'undefined' ? undefined : navigator.serviceWorker,
    recharger: () => void = () => { location.reload(); }
): Promise<void> {
    if (!sw) return;
    const avaitUnControleur = Boolean(sw.controller);
    let recharge = false;
    sw.addEventListener('controllerchange', () => {
        if (!avaitUnControleur || recharge) return;
        recharge = true;
        recharger();
    });
    const reg = await sw.register('./sw.js', { scope: './' });
    const activer = (w: ServiceWorker | null): void => {
        if (!w || !avaitUnControleur) return;
        if (w.state === 'installed') { w.postMessage({ type: 'SKIP_WAITING' }); return; }
        w.addEventListener('statechange', () => { if (w.state === 'installed') w.postMessage({ type: 'SKIP_WAITING' }); });
    };
    activer(reg.waiting ?? reg.installing);
    reg.addEventListener('updatefound', () => { activer(reg.installing); });
}
