# Contributing to squirrel-server

Thanks for helping. Bug reports, ideas and pull requests are all welcome.

For anything bigger than a small fix, open an issue first so we can agree on the approach. This server is open to the internet, so changes are reviewed with security in mind first.

## Set up

You need [Bun](https://bun.sh).

```sh
bun install
bun start          # http://localhost:3000
```

## Checks

CI runs all of these on every pull request:

| Check | Command |
|---|---|
| Types | `bun run typecheck` |
| Unit tests | `bun test` |
| Dependency audit | `bun audit` |
| Smoke test, against a running server | start one with `UPLOADS_PER_HOUR=5 bun start`, then `bun run smoke` |
| Private mode | start one with `UPLOAD_KEY=secret bun start`, then `SMOKE_UPLOAD_KEY=secret bun run smoke` |
| Docker image | `docker build -t squirrel-server .` |
| Code scanning | CodeQL, automatically |

## Pull requests

- Keep each pull request to one change.
- Treat every request as coming from a stranger: validate input, and don't let it pick file names, paths or headers.
- New logic gets a test, and new behaviour visible over HTTP gets a smoke-test check.
- Never commit a `.env` file or anything from an uploads folder.

By contributing, you agree that your work is released under the MIT license.
