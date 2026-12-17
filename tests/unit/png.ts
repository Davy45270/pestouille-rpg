import { inflateSync } from 'node:zlib';

export interface Rgba { width: number; height: number; data: ArrayLike<number> }

/** PNG RGBA 8 bits non entrelacé (sortie de rsvg-convert puis oxipng), décodé en entier. */
export function decodePng(file: Buffer): Rgba {
    if (file.toString('ascii', 12, 16) !== 'IHDR' || file[24] !== 8 || file[25] !== 6 || file[28] !== 0) throw new Error('PNG RGBA 8 bits attendu');
    const width = file.readUInt32BE(16), height = file.readUInt32BE(20), chunks: Buffer[] = [];
    for (let pos = 8; pos + 12 <= file.length; pos += file.readUInt32BE(pos) + 12) {
        if (file.toString('ascii', pos + 4, pos + 8) === 'IDAT') chunks.push(file.subarray(pos + 8, pos + 8 + file.readUInt32BE(pos)));
    }
    const raw = inflateSync(Buffer.concat(chunks)), stride = width * 4, data = new Uint8Array(width * height * 4);
    for (let y = 0; y < height; y++) {
        const filter = raw[y * (stride + 1)];
        for (let x = 0; x < stride; x++) {
            const v = raw[y * (stride + 1) + 1 + x] ?? 0, i = y * stride + x;
            const a = x >= 4 ? data[i - 4]! : 0, b = y ? data[i - stride]! : 0, c = x >= 4 && y ? data[i - stride - 4]! : 0;
            const p = a + b - c, pa = Math.abs(p - a), pb = Math.abs(p - b), pc = Math.abs(p - c);
            data[i] = v + [0, a, b, (a + b) >> 1, pa <= pb && pa <= pc ? a : pb <= pc ? b : c][filter ?? 0]!;
        }
    }
    return { width, height, data };
}
