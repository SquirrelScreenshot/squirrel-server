// The Squirrel logo, as ASCII pixel art: one character per pixel on a rounded pine tile.
// The same map lives in squirrel/src/logo.rs (the app icon); keep them in step.
export const MAP = [
    "................",
    ".........DDD....",
    "........DRRRDD..",
    ".......DRRRRRRD.",
    "...DD..DRDDDRRD.",
    "..DRRD.DRD..DRD.",
    ".DRRRRDDD...DRD.",
    ".DKRRRRD...DRRD.",
    ".DRRRRRRD.DRRD..",
    "..DDLRRRRDRRRD..",
    "...DLLRRRRRRD...",
    "...DLLLRRRRD....",
    "...DLLLRRRRD....",
    "..DRLLRRDRRD....",
    "..DDDDDDDDD.....",
    "................",
];

export const TILE = "#23402f";
export const COLORS: Record<string, string> = { R: "#e06c22", D: "#7a3410", L: "#f6e3c0", K: "#161210" };

/** The squirrel as crisp SVG pixels, one rect per run of same-coloured pixels. */
export function squirrelSvg({ tile }: { tile: boolean }): string {
    const rects: string[] = [];
    MAP.forEach((row, y) => {
        for (const run of row.matchAll(/([^.])\1*/g)) {
            rects.push(`<rect x="${run.index}" y="${y}" width="${run[0].length}" height="1" fill="${COLORS[run[1]!]}"/>`);
        }
    });
    const background = tile ? `<rect width="16" height="16" rx="3" fill="${TILE}"/>` : "";
    // crispEdges only on the pixels: the tile's rounded corners still want antialiasing.
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 16 16">${background}<g shape-rendering="crispEdges">${rects.join("")}</g></svg>`;
}
