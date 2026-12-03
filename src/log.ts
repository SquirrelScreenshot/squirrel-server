import chalk from "chalk";
import type { RequestHandler } from "express";
import { COLORS, MAP } from "./logo";

const russet = chalk.hex(COLORS.R!);
const time = () => chalk.dim(new Date().toLocaleTimeString("en-GB"));
// Request paths come from strangers: drop control characters so they can't inject terminal escape codes.
const clean = (s: string) => s.replace(/[\x00-\x1f\x7f-\x9f]/g, "");

export const log = {
    info: (msg: string) => console.log(`${time()}  ${russet("info ")}  ${msg}`),
    warn: (msg: string) => console.warn(`${time()}  ${chalk.yellow("warn ")}  ${msg}`),
    error: (msg: string, err?: unknown) => console.error(`${time()}  ${chalk.red("error")}  ${msg}`, err ?? ""),
};

const statusColor = (s: number) => s >= 500 ? chalk.red : s >= 400 ? chalk.yellow : s >= 300 ? chalk.cyan : chalk.green;

export const requestLogger: RequestHandler = (req, res, next) => {
    const start = performance.now();
    res.on("finish", () => {
        const ms = Math.round(performance.now() - start);
        console.log(`${time()}  ${chalk.bold(req.method.padEnd(6))} ${statusColor(res.statusCode)(res.statusCode)}  ${clean(req.originalUrl)} ${chalk.dim(`${ms}ms`)}`);
    });
    next();
};

/** The ASCII logo map in colour: half blocks put two pixels in each character cell, so 16×16 becomes 16×8. */
function logoRows(): string[] {
    const rows: string[] = [];
    for (let y = 0; y < MAP.length; y += 2) {
        let line = "";
        for (let x = 0; x < 16; x++) {
            const top = COLORS[MAP[y]![x]!], bottom = COLORS[MAP[y + 1]![x]!];
            if (!top && !bottom) line += " ";
            else if (!bottom) line += chalk.hex(top!)("▀");
            else if (!top) line += chalk.hex(bottom)("▄");
            else line += chalk.hex(top).bgHex(bottom)("▀");
        }
        rows.push(line);
    }
    return rows;
}

// figlet -f Standard Squirrel, pasted in so it isn't a dependency.
const banner = String.raw`
  ____              _               _
 / ___|  __ _ _   _(_)_ __ _ __ ___| |
 \___ \ / _${"`"} | | | | | '__| '__/ _ \ |
  ___) | (_| | |_| | | |  | | |  __/ |
 |____/ \__, |\__,_|_|_|  |_|  \___|_|
           |_|`.slice(1).split("\n").map((line) => russet.bold(line));

export function printMotd(details: [label: string, value: string][]) {
    const logo = logoRows();
    const top = Math.floor((logo.length - banner.length) / 2); // centre the banner beside the logo
    console.log();
    logo.forEach((l, i) => console.log(`  ${l}   ${banner[i - top] ?? ""}`));
    console.log();
    for (const [label, value] of details) console.log(`  ${russet("➜")}  ${chalk.bold(label.padEnd(12))} ${value}`);
    console.log();
}
