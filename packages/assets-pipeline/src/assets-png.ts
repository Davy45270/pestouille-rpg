import { inflateSync } from 'node:zlib';

// Lit seulement le canal alpha des PNG RGBA 8 bits non entrelacés produits par la chaîne.
export function pngAlpha(file: Buffer, opaque = false) {
    const signature = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
    if (!file.subarray(0, 8).equals(signature) || file.toString('ascii', 12, 16) !== 'IHDR') throw new Error('PNG invalide');
    if (file[24] !== 8 || file[25] !== 6 || file[28] !== 0) throw new Error('PNG RGBA 8 bits non entrelacé attendu (canal alpha)');
    const width = file.readUInt32BE(16), height = file.readUInt32BE(20);
    if (!width || !height || width * height > 16_777_216) throw new Error('Dimensions PNG invalides');
    const chunks: Buffer[] = [];
    for (let pos = 8; pos + 12 <= file.length;) {
        const size = file.readUInt32BE(pos);
        if (pos + size + 12 > file.length) throw new Error('Bloc PNG tronqué');
        if (file.toString('ascii', pos + 4, pos + 8) === 'IDAT') chunks.push(file.subarray(pos + 8, pos + 8 + size));
        pos += size + 12;
    }
    const stride = width * 4 + 1;
    const data = inflateSync(Buffer.concat(chunks), { maxOutputLength: stride * height });
    if (data.length !== stride * height) throw new Error('Données PNG tronquées');
    const alpha = new Uint8Array(width * height);
    const paeth = (a: number, b: number, c: number): number => {
        const da = Math.abs(b - c), db = Math.abs(a - c), dc = Math.abs(a + b - 2 * c);
        return da <= db && da <= dc ? a : db <= dc ? b : c;
    };
    for (let y = 0; y < height; y++) {
        const filter = data[y * stride];
        for (let x = 0; x < width; x++) {
            const index = y * width + x;
            const a = x ? alpha[index - 1] ?? 0 : 0;
            const b = alpha[index - width] ?? 0;
            const c = x ? alpha[index - width - 1] ?? 0 : 0;
            const filtered = data[y * stride + x * 4 + 4] ?? 0;
            switch (filter) {
                case 0: alpha[index] = filtered; break;
                case 1: alpha[index] = filtered + a; break;
                case 2: alpha[index] = filtered + b; break;
                case 3: alpha[index] = filtered + Math.floor((a + b) / 2); break;
                case 4: alpha[index] = filtered + paeth(a, b, c); break;
                default: throw new Error('Filtre PNG invalide');
            }
        }
    }
    if (opaque ? alpha.some(value => value !== 255) : !alpha.includes(0)) {
        throw new Error(opaque ? 'Planche de sol non opaque' : 'Atlas sans pixel transparent');
    }
    return { width, height, alpha };
}
