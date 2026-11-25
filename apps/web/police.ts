// Police embarquée (Nunito, SIL OFL 1.1) : le premier rendu mesuré attend qu'elle soit chargée, et le journal se cale
// sur la hauteur de ligne réelle au lieu d'un calcul en rem (D8, 25/11 : 19 px visibles sur 20 avec Noto Sans).

const FACES = ['400 1rem Nunito', '700 1rem Nunito'] as const;

/** Attend les deux faces de Nunito, au plus `delaiMs` (au-delà, le jeu démarre avec ce qui est chargé). */
export async function policesPretes(delaiMs = 1500): Promise<void> {
    const chargement = Promise.all(FACES.map(face => document.fonts.load(face))).then(() => document.fonts.ready);
    let minuterie: ReturnType<typeof setTimeout> | undefined;
    const delai = new Promise<void>(resolve => { minuterie = setTimeout(resolve, delaiMs); });
    try { await Promise.race([chargement, delai]); }
    catch { /* Police indisponible : le repli system-ui prend le relais, le journal se calera dessus. */ }
    finally { clearTimeout(minuterie); }
    document.documentElement.dataset.policePrete = 'oui';
}

/** Hauteur réelle d'une ligne du journal (police, taille et interligne calculés), mesurée sur deux paragraphes. */
export function hauteurLigneJournal(journal: HTMLElement): number {
    const style = getComputedStyle(journal);
    const sonde = document.createElement('div');
    sonde.setAttribute('aria-hidden', 'true');
    Object.assign(sonde.style, {
        position: 'absolute', left: '-10000px', top: '0', visibility: 'hidden', width: 'max-content',
        fontFamily: style.fontFamily, fontSize: style.fontSize, fontWeight: style.fontWeight, lineHeight: style.lineHeight,
        letterSpacing: style.letterSpacing
    });
    for (const texte of ['Ég', 'Ap']) {
        const ligne = document.createElement('p');
        ligne.style.margin = '0';
        ligne.textContent = texte;
        sonde.append(ligne);
    }
    document.body.append(sonde);
    const hauteur = sonde.getBoundingClientRect().height / 2;
    sonde.remove();
    return hauteur;
}

/** Le journal montre deux lignes entières, plus sa bordure de 4 px en haut et en bas. */
export function calerJournal(): void {
    const journal = document.querySelector<HTMLElement>('#journal');
    if (!journal) return;
    const ligne = hauteurLigneJournal(journal);
    if (ligne > 0) document.body.style.setProperty('--journal-hauteur', `${2 * ligne + 8}px`);
}
