import Express from "express";
import { config } from "dotenv";
import { randomBytes } from "node:crypto";
import { mkdirSync } from "node:fs";
import { readFile, unlink, writeFile } from "node:fs/promises";
import path from "node:path";
import { hashToken, loadConfig, secretEquals, trustProxySetting } from "./config";
import { log, printMotd, requestLogger } from "./log";
import { squirrelSvg } from "./logo";
import { homePage, notFoundPage, sharePage } from "./pages";
import { sanitizePng } from "./png";
import { rateLimiter } from "./ratelimit";

config({ quiet: true });
const cfg = loadConfig();
const uploads = path.resolve(cfg.UPLOAD_PATH);
const ID = /^[A-Za-z0-9_-]{16}$/; // 12 random bytes, base64url

const app = Express();
app.disable("x-powered-by");
app.set("trust proxy", trustProxySetting(cfg.TRUST_PROXY)); // so req.ip is the visitor, not your reverse proxy

const pageCsp = "default-src 'none'; img-src 'self'; style-src 'unsafe-inline'";
const sendPage = (res: Express.Response, status: number, html: string) =>
    res.status(status).set("Content-Security-Policy", pageCsp).type("html").send(html);
const notFound = (res: Express.Response) => sendPage(res, 404, notFoundPage);
const baseUrl = (req: Express.Request) => (cfg.PUBLIC_URL ?? `${req.protocol}://${req.get("host")}`).replace(/\/+$/, "");

app.use(requestLogger);
app.use((req, res, next) => {
    res.set({ "X-Content-Type-Options": "nosniff", "Referrer-Policy": "no-referrer", "X-Frame-Options": "DENY" });
    if (req.path !== "/") res.set("X-Robots-Tag", "noindex"); // screenshots are shared by link, never by search
    next();
});

const home = homePage(cfg.PROJECT_URL);
const favicon = squirrelSvg({ tile: true });
app.get("/", (_req, res) => sendPage(res, 200, home));
app.get("/favicon.svg", (_req, res) => res.type("svg").set("Cache-Control", "public, max-age=604800").send(favicon));
app.get("/favicon.ico", (_req, res) => res.sendFile("favicon.ico", { root: path.join(__dirname, "..", "assets"), maxAge: "7d" }));

// Private servers can require a key; public ones leave UPLOAD_KEY unset. A wrong key looks like a missing route.
const requireKey: Express.RequestHandler = (req, res, next) => {
    if (!cfg.UPLOAD_KEY) return next();
    const given = req.headers.authorization?.match(/^Bearer (.+)$/)?.[1] ?? "";
    if (!secretEquals(given, cfg.UPLOAD_KEY)) return notFound(res);
    next();
};
const allowUpload = rateLimiter(cfg.UPLOADS_PER_HOUR, 60 * 60 * 1000);
const limitUploads: Express.RequestHandler = (req, res, next) => {
    if (allowUpload(req.ip ?? "unknown")) return next();
    res.status(429).set("Retry-After", "3600").json({ error: "Too many uploads from your address. Try again later." });
};

// Key and rate limit are checked before the body is read, so rejected requests cost almost nothing.
app.post("/api/upload", requireKey, limitUploads, Express.raw({ type: "image/png", limit: `${cfg.MAX_UPLOAD_MB}mb` }), async (req, res) => {
    const png = Buffer.isBuffer(req.body) ? sanitizePng(req.body) : null;
    if (!png) return res.status(400).json({ error: "Upload must be a PNG image sent as image/png." });

    const id = randomBytes(12).toString("base64url");
    const deleteToken = randomBytes(24).toString("base64url");
    // Only a hash of the delete token is stored, so a leaked uploads folder can't be used to delete anything.
    await writeFile(path.join(uploads, `${id}.json`), JSON.stringify({ deleteHash: hashToken(deleteToken), created: new Date().toISOString() }), { flag: "wx" });
    await writeFile(path.join(uploads, `${id}.png`), png, { flag: "wx" });
    log.info(`Uploaded ${id}.png ${Math.max(1, Math.round(png.length / 1024))} KB`);

    const base = baseUrl(req);
    res.status(201).json({ id, url: `${base}/i/${id}`, image: `${base}/i/${id}.png`, deleteToken });
});

app.delete("/api/upload/:id", async (req, res) => {
    const id = req.params.id;
    const token = req.headers.authorization?.match(/^Bearer (.+)$/)?.[1] ?? "";
    const meta = ID.test(id) ? await readFile(path.join(uploads, `${id}.json`), "utf8").then(JSON.parse, () => null) : null;
    // Unknown id and wrong token answer the same, so this can't be used to probe which ids exist.
    if (!meta || !secretEquals(hashToken(token), meta.deleteHash)) return notFound(res);
    await unlink(path.join(uploads, `${id}.png`)).catch(() => {});
    await unlink(path.join(uploads, `${id}.json`));
    log.info(`Deleted ${id}.png`);
    res.status(204).end();
});

// /i/<id> is the share page (link previews); /i/<id>.png is the image itself.
app.get("/i/:file", (req, res) => {
    const [, id, ext] = req.params.file.match(/^([^.]+)(\.png)?$/) ?? [];
    if (!id || !ID.test(id)) return notFound(res);
    if (ext) {
        return res.sendFile(`${id}.png`, {
            root: uploads,
            headers: { "Content-Security-Policy": "default-src 'none'", "Cache-Control": "public, max-age=86400" },
        }, (err) => { if (err && !res.headersSent) notFound(res); });
    }
    readFile(path.join(uploads, `${id}.json`)).then(
        () => sendPage(res, 200, sharePage(`${baseUrl(req)}/i/${id}.png`)),
        () => notFound(res),
    );
});

// Everything else looks like it doesn't exist.
app.use((_req, res) => notFound(res));

// Express's default error page includes a stack trace outside production.
app.use((err: Error & { status?: number }, _req: Express.Request, res: Express.Response, _next: Express.NextFunction) => {
    const status = err.status && err.status >= 400 && err.status < 500 ? err.status : 500;
    if (status === 500) log.error("Request failed", err);
    res.status(status).json({ error: status === 413 ? `Uploads are limited to ${cfg.MAX_UPLOAD_MB} MB.` : status === 500 ? "Something went wrong." : "Bad request." });
});

app.listen(cfg.PORT, (err) => {
    if (err) { // Express 5 hands listen errors (e.g. port already in use) to this callback
        log.error(`Couldn't start on port ${cfg.PORT}: ${err.message}`);
        process.exit(1);
    }
    mkdirSync(uploads, { recursive: true });
    printMotd([
        ["Local", `http://localhost:${cfg.PORT}`],
        ["Public", cfg.PUBLIC_URL ?? "not set (taken from each request)"],
        ["Uploads", uploads],
        ["Access", cfg.UPLOAD_KEY ? "private (UPLOAD_KEY required)" : `public, ${cfg.UPLOADS_PER_HOUR || "unlimited"} uploads/hour per address`],
    ]);
});
