// Generates the animated SVGs used in README.md (light + dark variants).
// Fonts (Instrument Serif, Geist, Geist Mono) are subset from Google Fonts and
// embedded as base64, because GitHub renders SVGs as <img> and blocks external loads.
//
// Usage: node scripts/generate-images.mjs

import { writeFile, mkdir } from "node:fs/promises";

const OUT = new URL("../images/", import.meta.url);

// ---------------------------------------------------------------------------
// Tokens — mirrored from evertonafonso.vercel.app
// ---------------------------------------------------------------------------
const hsl = (h, s, l) => {
  s /= 100; l /= 100;
  const k = (n) => (n + h / 30) % 12;
  const a = s * Math.min(l, 1 - l);
  const f = (n) => l - a * Math.max(-1, Math.min(k(n) - 3, Math.min(9 - k(n), 1)));
  return "#" + [f(0), f(8), f(4)].map((x) => Math.round(x * 255).toString(16).padStart(2, "0")).join("");
};

const THEMES = {
  light: {
    bg: hsl(40, 23, 97), card: hsl(40, 30, 99), surface: hsl(40, 18, 94),
    fg: hsl(30, 10, 8), muted: hsl(30, 5, 38), border: hsl(35, 12, 86),
    accent: hsl(22, 100, 50), accentText: hsl(18, 90, 36), accentSoft: hsl(28, 100, 94),
    dot: hsl(35, 12, 80), track: hsl(40, 14, 90),
  },
  dark: {
    bg: hsl(30, 10, 7), card: hsl(30, 7, 11), surface: hsl(30, 8, 10),
    fg: hsl(40, 23, 96), muted: hsl(35, 6, 62), border: hsl(30, 6, 20),
    accent: hsl(22, 100, 50), accentText: hsl(22, 100, 62), accentSoft: hsl(22, 60, 14),
    dot: hsl(30, 6, 22), track: hsl(30, 6, 17),
  },
};

// Easing — emilkowalski/skills
const EASE_OUT = "cubic-bezier(0.23, 1, 0.32, 1)";
const EASE_IN_OUT = "cubic-bezier(0.77, 0, 0.175, 1)";

// ---------------------------------------------------------------------------
// Fonts
// ---------------------------------------------------------------------------
const UA = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0 Safari/537.36";
const fontCache = new Map();

async function embedFont(family, axes, text) {
  const chars = [...new Set(text)].sort().join("");
  const key = family + axes + chars;
  if (fontCache.has(key)) return fontCache.get(key);
  const url = `https://fonts.googleapis.com/css2?family=${family.replace(/ /g, "+")}${axes}&text=${encodeURIComponent(chars)}`;
  const css = await (await fetch(url, { headers: { "User-Agent": UA } })).text();
  const faces = [];
  for (const block of css.match(/@font-face\s*{[^}]+}/g) ?? []) {
    const src = block.match(/url\(([^)]+)\)/)[1];
    const buf = Buffer.from(await (await fetch(src)).arrayBuffer());
    faces.push(block.replace(/url\([^)]+\)\s*format\('[^']+'\)/, `url(data:font/woff2;base64,${buf.toString("base64")}) format('woff2')`));
  }
  const out = faces.join("\n");
  fontCache.set(key, out);
  return out;
}

const textOf = (...parts) => parts.flat(Infinity).join("");

// ---------------------------------------------------------------------------
// Shared CSS
// ---------------------------------------------------------------------------
const baseCss = (t) => `
  .serif { font-family: 'Instrument Serif', Georgia, serif; }
  .sans  { font-family: 'Geist', -apple-system, 'Segoe UI', Helvetica, Arial, sans-serif; }
  .mono  { font-family: 'Geist Mono', ui-monospace, SFMono-Regular, Menlo, Consolas, monospace; }
  .fg { fill: ${t.fg}; } .muted { fill: ${t.muted}; } .accent { fill: ${t.accent}; } .accent-text { fill: ${t.accentText}; }

  /* Enter: opacity + translateY, strong ease-out. Delay set per element via --d. */
  .in { opacity: 0; animation: rise 900ms ${EASE_OUT} var(--d, 0ms) both; }
  @keyframes rise { from { opacity: 0; transform: translateY(14px); } to { opacity: 1; transform: none; } }

  .fade { opacity: 0; animation: fade 1200ms ${EASE_OUT} var(--d, 0ms) both; }
  @keyframes fade { to { opacity: 1; } }

  /* Reduced motion: gentler, not zero — keep opacity, drop movement and loops. */
  @media (prefers-reduced-motion: reduce) {
    .in { animation-name: fade; animation-duration: 400ms; }
    .loop { animation: none !important; opacity: 0 !important; }
    .shrink { animation: none !important; transform: scaleX(0.8) !important; }
  }
`;

const svg = (w, h, title, fonts, css, body) => `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" role="img" aria-label="${esc(title)}">
<title>${esc(title)}</title>
<style><![CDATA[
${fonts}
${css}${process.env.STATIC ? " * { animation-delay: -10s !important; }" : ""}
]]></style>
${body}
</svg>
`;

const esc = (s) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/"/g, "&quot;");

// ---------------------------------------------------------------------------
// Header
// ---------------------------------------------------------------------------
const HERO = {
  status: "AVAILABLE FOR REMOTE WORK",
  first: "Everton",
  last: "Afonso",
  role: "Full Stack Developer",
  tagline: "I build fast, secure e-commerce storefronts for enterprise brands.",
  metrics: [
    { value: "5+", label: "YEARS IN E-COMMERCE" },
    { value: "25+", label: "STOREFRONTS SHIPPED" },
    { value: "−20%", label: "LCP & CLS AT SAMSUNG AR", accent: true },
    { value: "5", label: "VTEX ACCOUNTS OWNED" },
  ],
};

async function header(t) {
  const W = 1200, H = 470;
  const fonts = [
    await embedFont("Geist", ":wght@400;500;600", textOf(HERO.first, " ", HERO.last, HERO.role, HERO.tagline, HERO.status, HERO.metrics.map((m) => [m.value, m.label]))),
  ].join("\n");

  const css = baseCss(t) + `
  .pulse { transform-box: fill-box; transform-origin: center; animation: pulse 2400ms ${EASE_OUT} 1200ms infinite both; }
  @keyframes pulse { 0% { opacity: .55; transform: scale(1); } 70%, 100% { opacity: 0; transform: scale(3.2); } }
  .rule { transform-box: fill-box; transform-origin: left; animation: draw 1100ms ${EASE_IN_OUT} 420ms both; }
  @keyframes draw { from { transform: scaleX(0); } to { transform: scaleX(1); } }
  @media (prefers-reduced-motion: reduce) { .rule { animation: fade 400ms ease both; } }
  `;

  const colW = (W - 128) / HERO.metrics.length;
  const metricDelays = [300, 360, 410, 450]; // non-uniform stagger, 40–60ms apart
  const metrics = HERO.metrics.map((m, i) => {
    const x = 64 + i * colW;
    return `
<g class="in" style="--d:${metricDelays[i]}ms">
  <text x="${x}" y="412" class="sans ${m.accent ? "accent" : "fg"}" font-size="46" font-weight="500" letter-spacing="-1.5">${m.value}</text>
  <text x="${x + 2}" y="440" class="sans muted" font-size="13" font-weight="500" letter-spacing="1">${esc(m.label)}</text>
</g>`;
  }).join("");

  const body = `
<defs>
  <pattern id="dots" width="22" height="22" patternUnits="userSpaceOnUse"><circle cx="1.5" cy="1.5" r="1.5" fill="${t.dot}"/></pattern>
  <radialGradient id="fadeMask" cx="85%" cy="15%" r="75%"><stop offset="0" stop-color="#fff"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></radialGradient>
  <mask id="m"><rect width="${W}" height="${H}" fill="url(#fadeMask)"/></mask>
  <radialGradient id="glow" cx="88%" cy="8%" r="45%"><stop offset="0" stop-color="${t.accent}" stop-opacity=".16"/><stop offset="1" stop-color="${t.accent}" stop-opacity="0"/></radialGradient>
  <clipPath id="card"><rect x="1" y="1" width="${W - 2}" height="${H - 2}" rx="24"/></clipPath>
</defs>

<rect x="1" y="1" width="${W - 2}" height="${H - 2}" rx="24" fill="${t.card}" stroke="${t.border}" stroke-width="1.5"/>
<g clip-path="url(#card)">
  <rect class="fade" style="--d:200ms" width="${W}" height="${H}" fill="url(#dots)" mask="url(#m)"/>
  <rect class="fade" style="--d:300ms" width="${W}" height="${H}" fill="url(#glow)"/>
</g>

<g class="in" style="--d:0ms">
  <circle class="pulse loop" cx="70" cy="76" r="5" fill="${t.accent}"/>
  <circle cx="70" cy="76" r="5" fill="${t.accent}"/>
  <text x="88" y="81" class="sans muted" font-size="14" font-weight="500" letter-spacing="1.4">${HERO.status}</text>
</g>

<g class="in" style="--d:90ms">
  <text x="58" y="206" class="sans fg" font-size="112" font-weight="600" letter-spacing="-5">${HERO.first} <tspan class="accent">${HERO.last}</tspan></text>
</g>

<g class="in" style="--d:170ms">
  <text x="64" y="264" class="sans fg" font-size="30" font-weight="500" letter-spacing="-0.3">${HERO.role}</text>
  <text x="64" y="304" class="sans muted" font-size="23">${esc(HERO.tagline)}</text>
</g>

<rect class="rule" x="64" y="338" width="${W - 128}" height="1.5" fill="${t.border}"/>
${metrics}
`;
  const alt = `${HERO.first} ${HERO.last}, ${HERO.role}. ${HERO.tagline} ` + HERO.metrics.map((m) => `${m.value} ${m.label.toLowerCase()}`).join(", ") + ".";
  return svg(W, H, alt, fonts, css, body);
}

// ---------------------------------------------------------------------------
await mkdir(OUT, { recursive: true });
for (const [name, t] of Object.entries(THEMES)) {
  const content = await header(t);
  await writeFile(new URL(`header-${name}.svg`, OUT), content);
  console.log(`header-${name}.svg  ${(content.length / 1024).toFixed(1)} KB`);
}
