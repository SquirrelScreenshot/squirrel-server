import { describe, expect, test } from "bun:test";
import { crc32, MAX_DIMENSION, sanitizePng } from "./png";

const SIGNATURE = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
function chunk(type: string, data: Buffer = Buffer.alloc(0)) {
    const head = Buffer.alloc(8);
    head.writeUInt32BE(data.length, 0);
    head.write(type, 4, "latin1");
    const crc = Buffer.alloc(4);
    crc.writeUInt32BE(crc32(Buffer.concat([head.subarray(4), data])));
    return Buffer.concat([head, data, crc]);
}
function ihdr(width = 1, height = 1) {
    const d = Buffer.alloc(13);
    d.writeUInt32BE(width, 0); d.writeUInt32BE(height, 4); d[8] = 8; d[9] = 2;
    return chunk("IHDR", d);
}
const idat = chunk("IDAT", Buffer.from([0x78, 0x9c, 0x63, 0x60, 0x60, 0x60, 0, 0, 0, 4, 0, 1]));
const iend = chunk("IEND");
const png = (...chunks: Buffer[]) => Buffer.concat([SIGNATURE, ...chunks]);

describe("sanitizePng", () => {
    test("keeps a plain PNG byte for byte", () => {
        const input = png(ihdr(), idat, iend);
        expect(sanitizePng(input)?.equals(input)).toBe(true);
    });

    test("strips metadata chunks", () => {
        const withMeta = png(ihdr(), chunk("tEXt", Buffer.from("Comment\0secret")), chunk("eXIf", Buffer.from("gps")), idat, iend);
        expect(sanitizePng(withMeta)?.equals(png(ihdr(), idat, iend))).toBe(true);
    });

    test("rejects data hidden after the image", () => {
        expect(sanitizePng(Buffer.concat([png(ihdr(), idat, iend), Buffer.from("<script>")]))).toBeNull();
    });

    test("rejects corrupt, truncated and non-PNG input", () => {
        const bad = png(ihdr(), idat, iend);
        bad[bad.length - 20]! ^= 0xff; // flips a byte inside IDAT, so its CRC no longer matches
        expect(sanitizePng(bad)).toBeNull();
        expect(sanitizePng(png(ihdr(), idat))).toBeNull();
        expect(sanitizePng(png(ihdr(), iend))).toBeNull(); // no pixel data
        expect(sanitizePng(Buffer.from("GIF89a not a png"))).toBeNull();
        expect(sanitizePng(png(idat, ihdr(), iend))).toBeNull(); // IHDR must come first
    });

    test("rejects unknown critical chunks and absurd sizes", () => {
        expect(sanitizePng(png(ihdr(), chunk("ZZZZ"), idat, iend))).toBeNull();
        expect(sanitizePng(png(ihdr(MAX_DIMENSION + 1, 1), idat, iend))).toBeNull();
    });
});
