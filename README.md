# Squirrel server

The image host behind [Squirrel](https://github.com/SquirrelScreenshot/squirrel), the screenshot app. Run it as a public server anyone with the app can upload to, or lock it to just you with a key.

The [self-hosting guide](https://docs.sqrl.abdullahcxd.org/self-host/run/) covers setup step by step, including Cloudflare. Questions about hosting: ask on [Discord](https://discord.gg/N5qhJW4G9T).

## Run it

With [Bun](https://bun.sh):

```sh
bun install
bun start
```

With Docker, using the image published on each release:

```sh
docker run -d -p 3000:3000 -v squirrel-data:/data ghcr.io/squirrelscreenshot/squirrel-server:latest
```

Then set `server` in the app's settings to this server's address.

## Configuration

Set these as environment variables or in a `.env` file (see `.env.example`). All are optional.

| Variable | Default | |
|---|---|---|
| `PORT` | `3000` | |
| `UPLOAD_PATH` | `uploads` | Where screenshots are stored (`/data` in Docker) |
| `PUBLIC_URL` | taken from each request | Your public address. Set it behind a reverse proxy. |
| `UPLOAD_KEY` | empty | Empty: anyone can upload. Set: only apps with the same `uploadKey` can. |
| `MAX_UPLOAD_MB` | `10` | Largest accepted upload |
| `UPLOADS_PER_HOUR` | `30` | Uploads per visitor address per hour; `0` means unlimited |
| `TRUST_PROXY` | off | Behind a reverse proxy, a hop count such as `1`, or `loopback`. Without it, every visitor shares the proxy's rate limit. |
| `PROJECT_URL` | empty | Adds a "Get the app" link to the homepage |

Put it behind HTTPS (Caddy, nginx or Cloudflare): the app refuses plain `http://` except for `localhost`.

### Behind Cloudflare

Cloudflare only forwards to standard ports. If your server listens on another port, add an **Origin Rule** for its hostname with a destination port override. Then set `PUBLIC_URL` to your address, and set `TRUST_PROXY` to Cloudflare's IP ranges (from [cloudflare.com/ips](https://www.cloudflare.com/ips/), comma-separated). Rate limits then see each visitor's real address, and someone connecting to your server directly can't fake theirs.

## How it stays safe without accounts

- **No API keys for users:** a public server accepts uploads from anyone, limited per address by `UPLOADS_PER_HOUR` and per file by `MAX_UPLOAD_MB`.
- **Only clean PNGs are stored:** each upload must be a valid PNG and is rebuilt from its image data alone. That removes hidden metadata (EXIF, GPS, text) and anything appended after the image, so the server can't be used to host other file types.
- **Server-chosen names:** the server picks a random 16-character ID. Nothing the uploader sends becomes a file name.
- **Unguessable, unlisted links:** nothing is listed or indexed, and responses carry `X-Robots-Tag: noindex`. Unknown addresses and wrong tokens all return the same 404 page.
- **Deleting without accounts:** each upload returns a delete token. Only its SHA-256 hash is stored, so even someone with a copy of the uploads folder can't delete things.
- **Hardened responses:** images are served with `Content-Security-Policy: default-src 'none'` and `nosniff`. There's no `X-Powered-By` header, and errors never include stack traces.

If you run a public server, you're the host of what people upload. Watch the logs, and delete anything abusive by removing its `<id>.png` and `<id>.json` from the uploads folder.

## API

Other apps can use it too.

| Request | Response |
|---|---|
| `POST /api/upload` with a PNG body and `Content-Type: image/png` (plus `Authorization: Bearer <UPLOAD_KEY>` on private servers) | `201` with `{ id, url, image, deleteToken }` |
| `DELETE /api/upload/<id>` with `Authorization: Bearer <deleteToken>` | `204`, or `404` if the token is wrong |
| `GET /i/<id>` | Share page with link-preview tags (Discord, Slack, X) |
| `GET /i/<id>.png` | The image |

## Develop

```sh
bun test
bun run typecheck
```

To release, push a tag such as `v0.2.0`. GitHub Actions tests the code and publishes `ghcr.io/squirrelscreenshot/squirrel-server:0.2.0` and `:latest`.

## License

MIT
