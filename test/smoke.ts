// Smoke test for a running server: what a visitor, an uploader and an attacker each see.
//   bun test/smoke.ts http://localhost:3000
// Start the server with UPLOADS_PER_HOUR=5 so the rate-limit check can trigger. For a private server,
// set SMOKE_UPLOAD_KEY to its UPLOAD_KEY to also check that uploads without the key are refused.
import { crc32 } from "../src/png";

const base = (process.argv[2] ?? "http://localhost:3000").replace(/\/+$/, "");
const key = process.env.SMOKE_UPLOAD_KEY;
let failures = 0;
function check(ok: boolean, what: string) {
    console.log(`${ok ? "  ok  " : "  FAIL"}  ${what}`);
    if (!ok) failures++;
}

function chunk(type: string, data = Buffer.alloc(0)) {
    const head = Buffer.alloc(8);
    head.writeUInt32BE(data.length, 0);
    head.write(type, 4, "latin1");
    const crc = Buffer.alloc(4);
    crc.writeUInt32BE(crc32(Buffer.concat([head.subarray(4), data])));
    return Buffer.concat([head, data, crc]);
}
const ihdr = Buffer.alloc(13);
ihdr.writeUInt32BE(1, 0); ihdr.writeUInt32BE(1, 4); ihdr[8] = 8; ihdr[9] = 2;
const signature = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
const clean = Buffer.concat([signature, chunk("IHDR", ihdr), chunk("IDAT", Buffer.from([0x78, 0x9c, 0x63, 0x60, 0x60, 0x60, 0, 0, 0, 4, 0, 1])), chunk("IEND")]);
// The same image with a hidden text chunk that the server must strip.
const withMetadata = Buffer.concat([clean.subarray(0, 33), chunk("tEXt", Buffer.from("Comment\0private")), clean.subarray(33)]);

const upload = (body: Uint8Array, headers: Record<string, string> = {}) =>
    fetch(`${base}/api/upload`, { method: "POST", body: Uint8Array.from(body), headers: { "Content-Type": "image/png", ...headers } });
const auth = key ? { Authorization: `Bearer ${key}` } : {};

// Wrapped in a function: the project compiles as CommonJS, which has no top-level await.
async function main() {
    console.log(`Smoke testing ${base}${key ? " (private mode)" : ""}`);

    const home = await fetch(`${base}/`);
    check(home.status === 200 && (await home.text()).includes("Squirrel"), "homepage loads");
    check(!!home.headers.get("content-security-policy"), "homepage has a Content-Security-Policy");
    check(!home.headers.has("x-powered-by"), "no X-Powered-By header");
    check((await fetch(`${base}/favicon.svg`)).status === 200, "favicon is served");
    for (const path of ["/upload", "/admin", "/i/../package.json", "/i/AAAAAAAAAAAAAAAA.png"]) {
        check((await fetch(`${base}${path}`)).status === 404, `GET ${path} is 404`);
    }

    if (key) {
        check((await upload(clean)).status === 404, "upload without the key looks like a missing route");
        check((await upload(clean, { Authorization: "Bearer wrong" })).status === 404, "upload with a wrong key is refused");
    }

    const res = await upload(withMetadata, auth);
    check(res.status === 201, "a valid PNG uploads");
    const up = (await res.json().catch(() => ({}))) as { id?: string; url?: string; image?: string; deleteToken?: string };
    check(/^[A-Za-z0-9_-]{16}$/.test(up.id ?? ""), "server picks a 16-character id");
    const image = up.image ? await fetch(up.image) : null;
    check(image?.status === 200 && image.headers.get("content-type") === "image/png", "image is served as image/png");
    check(Buffer.from(await image!.arrayBuffer()).equals(clean), "hidden metadata was stripped");
    check(image?.headers.get("x-robots-tag") === "noindex", "image is kept out of search engines");
    const page = up.url ? await (await fetch(up.url)).text() : "";
    check(page.includes(`property="og:image" content="${up.image}"`), "share page has a link preview");

    check((await upload(Buffer.from("<script>alert(1)</script>"), auth)).status === 400, "non-PNG upload is rejected");
    check((await upload(Buffer.concat([clean, Buffer.from("trailing")]), auth)).status === 400, "PNG with appended data is rejected");
    const sneaky = await fetch(`${base}/api/upload`, { method: "POST", body: Uint8Array.from(clean), headers: { "Content-Type": "text/html", ...auth } });
    check(sneaky.status === 400, "upload with the wrong content type is rejected");

    const del = (token: string) => fetch(`${base}/api/upload/${up.id}`, { method: "DELETE", headers: { Authorization: `Bearer ${token}` } });
    check((await del("not-the-token")).status === 404, "delete with a wrong token is refused");
    check((await del(up.deleteToken ?? "")).status === 204, "delete with the token works");
    check((await fetch(up.image ?? `${base}/i/x.png`)).status === 404, "deleted image is gone");

    if (!key) {
        let limited = false;
        for (let i = 0; i < 10 && !limited; i++) limited = (await upload(Buffer.from("x"))).status === 429;
        check(limited, "uploads are rate limited (needs UPLOADS_PER_HOUR=5)");
    }

    console.log(failures ? `${failures} check(s) failed` : "All smoke checks passed.");
    process.exit(failures ? 1 : 0);
}

main();
