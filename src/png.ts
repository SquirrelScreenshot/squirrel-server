// Uploads are public, so the server only stores what it can vouch for: a structurally valid PNG
// rebuilt from its image chunks. That drops metadata (EXIF, GPS, text, timestamps) and anything
// hidden after the image, such as a second file glued on to make a polyglot.

const SIGNATURE = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
// Pixel data and the colour information needed to show it correctly; everything else is dropped.
const KEEP = new Set(["IHDR", "PLTE", "tRNS", "gAMA", "cHRM", "sRGB", "iCCP", "pHYs", "IDAT", "IEND"]);
export const MAX_DIMENSION = 16384;

const CRC_TABLE = Array.from({ length: 256 }, (_, n) => {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    return c >>> 0;
});
export function crc32(buf: Uint8Array): number {
    let c = 0xffffffff;
    for (const byte of buf) c = CRC_TABLE[(c ^ byte) & 0xff]! ^ (c >>> 8);
    return (c ^ 0xffffffff) >>> 0;
}

/** Returns a cleaned copy of the PNG, or null if it isn't one we accept. */
export function sanitizePng(input: Buffer): Buffer | null {
    if (input.length < 8 || !input.subarray(0, 8).equals(SIGNATURE)) return null;
    const out: Buffer[] = [SIGNATURE];
    let pos = 8;
    let sawData = false;
    while (pos + 12 <= input.length) {
        const length = input.readUInt32BE(pos);
        const type = input.toString("latin1", pos + 4, pos + 8);
        const end = pos + 12 + length;
        if (length > 0x7fffffff || end > input.length) return null;
        if (input.readUInt32BE(end - 4) !== crc32(input.subarray(pos + 4, end - 4))) return null;

        if (pos === 8) {
            if (type !== "IHDR" || length !== 13) return null;
            const width = input.readUInt32BE(pos + 8), height = input.readUInt32BE(pos + 12);
            if (!width || !height || width > MAX_DIMENSION || height > MAX_DIMENSION) return null;
        }
        // Chunk types starting with a capital letter are "critical": a viewer can't skip them, so neither can we.
        if (!KEEP.has(type) && /^[A-Z]/.test(type)) return null;
        if (KEEP.has(type)) out.push(input.subarray(pos, end));
        if (type === "IDAT") sawData = true;
        pos = end;
        if (type === "IEND") return pos === input.length && sawData ? Buffer.concat(out) : null;
    }
    return null; // ran out of bytes before IEND
}
