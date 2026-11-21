import { stateHash, type GameState } from '@pestouille/engine';

export class Diagnostic {
    private chargementMs = 0;
    private erreurs = 0;

    measure(start: number): void {
        this.chargementMs = Math.round(performance.now() - start);
    }

    capture(): void {
        this.erreurs++;
    }

    snapshot(state: GameState) {
        return { chargementMs: this.chargementMs, erreurs: this.erreurs, hashRejeu: stateHash(state) };
    }

    download(state: GameState): void {
        const blob = new Blob([JSON.stringify(this.snapshot(state), null, 2)], { type: 'application/json' });
        const link = document.createElement('a');
        const url = URL.createObjectURL(blob);
        link.href = url;
        link.download = 'diagnostic-pestouille.json';
        document.body.append(link);
        link.click();
        link.remove();
        window.setTimeout(() => { URL.revokeObjectURL(url); }, 1_000);
    }
}
