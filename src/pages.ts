import { COLORS, squirrelSvg } from "./logo";

const escapeHtml = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

// Pine forest palette; russet is the squirrel's fur and the capture marquee.
const css = `
:root {
  --pine: #1f3a2b; --needle: #2d5240; --lichen: #e4ead4; --moss: #a9bb94; --russet: ${COLORS.R};
  --x: clamp(1.25rem, 6vw, 6rem);
}
* { box-sizing: border-box; }
html { background: var(--pine); color: var(--lichen); font: 400 1.125rem/1.6 "Segoe UI Variable Text", "SF Pro Text", system-ui, sans-serif; }
body { margin: 0; min-height: 100svh; padding: clamp(2.5rem, 10svh, 7rem) var(--x) 3rem; }
main { max-width: 68rem; display: grid; grid-template-columns: auto minmax(0, 1fr); gap: clamp(2rem, 6vw, 5rem); align-items: center; }
.marquee { position: relative; width: clamp(11rem, 28vw, 22rem); aspect-ratio: 1; border: 2px solid var(--russet); animation: drag .8s cubic-bezier(.2, .7, .2, 1) .1s both; }
.marquee svg { display: block; width: 100%; height: 100%; }
.marquee i { position: absolute; width: 10px; height: 10px; background: var(--russet); translate: -6px -6px; }
.marquee i:nth-of-type(1) { top: 0; left: 0; } .marquee i:nth-of-type(2) { top: 0; left: 100%; }
.marquee i:nth-of-type(3) { top: 100%; left: 0; } .marquee i:nth-of-type(4) { top: 100%; left: 100%; }
.empty { background: repeating-linear-gradient(45deg, transparent 0 12px, var(--needle) 12px 14px); }
h1 { font: 800 clamp(3rem, 8vw, 6rem)/.95 "Segoe UI Variable Display", "SF Pro Display", system-ui, sans-serif; letter-spacing: -.035em; margin: 0 0 1.25rem; }
.lead { font-size: 1.3rem; max-width: 30em; margin: 0; }
kbd { font: inherit; font-weight: 650; padding: 0 .35em; border: 1px solid var(--moss); border-radius: 4px; }
.more { grid-column: 1 / -1; display: grid; grid-template-columns: repeat(auto-fit, minmax(16rem, 1fr)); gap: 2rem 3.5rem; padding-top: 2.5rem; border-top: 1px solid var(--needle); }
.more h2 { font-size: 1.125rem; font-weight: 650; margin: 0 0 .4rem; }
.more p { margin: 0; color: var(--moss); max-width: 34em; }
a { color: var(--lichen); text-decoration-color: var(--russet); text-decoration-thickness: 2px; text-underline-offset: 3px; }
a:hover { color: #fff; }
a:focus-visible { outline: 2px solid var(--russet); outline-offset: 3px; border-radius: 2px; }
footer { max-width: 68rem; margin-top: 3.5rem; font-size: .9rem; color: var(--moss); }
@keyframes drag { from { clip-path: inset(0 100% 100% 0); } to { clip-path: inset(-8px); } }
@media (max-width: 40rem) { main { grid-template-columns: 1fr; } }
@media (prefers-reduced-motion: reduce) { .marquee { animation: none; } }
`;

export const favicons = `<link rel="icon" href="/favicon.ico" sizes="16x16 32x32 48x48">
<link rel="icon" href="/favicon.svg" type="image/svg+xml">`;

const page = (title: string, body: string) => `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${title}</title>
<meta name="theme-color" content="#1f3a2b">
${favicons}
<style>${css}</style>
</head>
<body>
${body}
</body>
</html>`;

const handles = `<i aria-hidden="true"></i><i aria-hidden="true"></i><i aria-hidden="true"></i><i aria-hidden="true"></i>`;

export function homePage(projectUrl?: string) {
    const get = projectUrl
        ? `<p>Squirrel is free and open source. <a href="${escapeHtml(projectUrl)}">Get the app</a>, or run a server like this one yourself and point the app at it.</p>`
        : `<p>Squirrel is free and open source. Install the app, or run a server like this one yourself and point the app at it.</p>`;
    return page("Squirrel", `
<main>
  <div class="marquee" role="img" aria-label="A pixel-art squirrel inside a screenshot selection">${squirrelSvg({ tile: false })}${handles}</div>
  <div>
    <h1>Squirrel</h1>
    <p class="lead">Screenshots, stashed. Press <kbd>Ctrl</kbd>+<kbd>Shift</kbd>+<kbd>S</kbd>, drag over what you want to share, and its link is on your clipboard.</p>
  </div>
  <section class="more">
    <div>
      <h2>Got a link?</h2>
      <p>Open it as it is. Every screenshot has its own long, random address, and that address is the only way to reach it. Nothing here is listed or searchable.</p>
    </div>
    <div>
      <h2>Want your own?</h2>
      ${get}
    </div>
  </section>
</main>
<footer>Screenshots are stored as plain images with their hidden metadata removed, and whoever uploaded one can delete it at any time.</footer>`);
}

export const notFoundPage = page("Page not found", `
<main>
  <div class="marquee empty" aria-hidden="true">${handles}</div>
  <div>
    <h1>Nothing stashed here</h1>
    <p class="lead">This address doesn't lead to a screenshot. It may have been deleted by whoever uploaded it, or the link was cut short when it was copied.</p>
  </div>
</main>`);

export function sharePage(imageUrl: string) {
    const image = escapeHtml(imageUrl);
    return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Squirrel</title>
${favicons}
<meta property="og:title" content="Squirrel">
<meta property="og:site_name" content="Squirrel">
<meta property="og:type" content="website">
<meta property="og:image" content="${image}">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:image" content="${image}">
<meta name="theme-color" content="${COLORS.R}">
<style>html,body{margin:0;height:100%;background:#1f3a2b;display:grid;place-items:center}img{max-width:100%;max-height:100vh}</style>
</head>
<body><img src="${image}" alt="Screenshot"></body>
</html>`;
}
