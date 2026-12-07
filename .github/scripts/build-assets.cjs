#!/usr/bin/env node
/**
 * Renders the profile README images (banner, buttons, icons, repo cards) into ./assets.
 *
 * Every image is plain HTML/CSS screenshotted with Playwright at 2x, so a text or
 * colour change is an edit here followed by one run:
 *
 *   npm i --no-save playwright && npx playwright install chromium
 *   node .github/scripts/build-assets.cjs
 *
 * Needs network access once, for the Inter and JetBrains Mono web fonts.
 */
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('playwright');

const OUT = path.resolve(__dirname, '..', '..', 'assets');

// Brand colours. Everything else is a shade derived from these three.
const SLATE = '#4e4a59';
const SAGE = '#7cae7a';
const YELLOW = '#fff9a5';

const THEMES = {
    light: {
        bg: '#fbfaf5',
        border: '#e4e2da',
        title: SLATE,
        text: '#666270',
        link: '#47774a',
        terminal: SLATE,
        chipBg: YELLOW,
        chipText: SLATE,
        markBg: YELLOW,
        markText: SLATE,
        markPad: '2px 8px',
    },
    dark: {
        bg: SLATE,
        border: '#686475',
        title: '#ffffff',
        text: '#dedbe6',
        link: YELLOW,
        terminal: '#34313c',
        chipBg: 'rgba(255, 249, 165, 0.14)',
        chipText: YELLOW,
        markBg: 'transparent',
        markText: YELLOW,
        markPad: '0',
    },
};

// 24x24 line icons, drawn with currentColor.
const ICONS = {
    globe: '<circle cx="12" cy="12" r="9"/><ellipse cx="12" cy="12" rx="4" ry="9"/><path d="M3 12h18"/>',
    doc: '<path d="M6 3h8l4 4v14H6z"/><path d="M14 3v4h4M9 12h6M9 16h6"/>',
    flag: '<path d="M5 21V4M5 4h13l-3 4.5 3 4.5H5"/>',
    play: '<rect x="3" y="6" width="18" height="12" rx="4"/><path d="M10.2 9.4 15 12l-4.8 2.6z" fill="currentColor"/>',
    mic: '<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3"/>',
    linkedin:
        '<rect x="3" y="3" width="18" height="18" rx="3"/><path d="M8 11v5M8 7.6v.1M12 16v-5M12 13.4c0-1.5 1-2.4 2.1-2.4s1.9.9 1.9 2.4V16"/>',
    coffee: '<path d="M5 9h12v5a5 5 0 0 1-5 5h-2a5 5 0 0 1-5-5z"/><path d="M17 10h1.5a2.5 2.5 0 0 1 0 5H17M9 3v3M13 3v3"/>',
    calendar: '<rect x="4" y="5" width="16" height="15" rx="2"/><path d="M4 10h16M8 3v4M16 3v4"/>',
    terminal: '<rect x="3" y="4" width="18" height="16" rx="2"/><path d="m7 10 3 2.5L7 15M12.5 15H17"/>',
    book: '<rect x="5" y="3" width="14" height="18" rx="2"/><path d="M9 3v18M12.5 8H16"/>',
    target: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="4.5"/><circle cx="12" cy="12" r="1" fill="currentColor"/>',
    briefcase:
        '<rect x="3" y="7" width="18" height="13" rx="2"/><path d="M9 7V5a2 2 0 0 1 2-2h2a2 2 0 0 1 2 2v2M3 13h18"/>',
    nodes: '<circle cx="12" cy="5.5" r="2.5"/><circle cx="5.5" cy="18" r="2.5"/><circle cx="18.5" cy="18" r="2.5"/><path d="M10.8 7.7 6.7 15.8M13.2 7.7l4.1 8.1M8 18h8"/>',
    layers: '<path d="m12 3 9 5-9 5-9-5zM3 12.5l9 5 9-5M3 17l9 5 9-5"/>',
    cap: '<path d="m12 4 10 5-10 5L2 9zM6 11.5V16c0 1.5 3 3 6 3s6-1.5 6-3v-4.5M22 9v5"/>',
    arrow: '<path d="M4 12h16M14 6l6 6-6 6"/>',
};

const GITHUB_MARK =
    '<svg viewBox="0 0 16 16" width="18" height="18" fill="currentColor"><path d="M8 0C3.58 0 0 3.58 0 8c0 3.54 2.29 6.53 5.47 7.59.4.07.55-.17.55-.38 0-.19-.01-.82-.01-1.49-2.01.37-2.53-.49-2.69-.94-.09-.23-.48-.94-.82-1.13-.28-.15-.68-.52-.01-.53.63-.01 1.08.58 1.23.82.72 1.21 1.87.87 2.33.66.07-.52.28-.87.51-1.07-1.78-.2-3.64-.89-3.64-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.21 2.2.82.64-.18 1.32-.27 2-.27s1.36.09 2 .27c1.53-1.04 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.27.82 2.15 0 3.07-1.87 3.75-3.65 3.95.29.25.54.73.54 1.48 0 1.07-.01 1.93-.01 2.2 0 .21.15.46.55.38A8.01 8.01 0 0 0 16 8c0-4.42-3.58-8-8-8"/></svg>';

const icon = (name, size) =>
    `<svg viewBox="0 0 24 24" width="${size}" height="${size}" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${ICONS[name]}</svg>`;

const BUTTONS = [
    { file: 'blog', icon: 'doc', label: 'Blog' },
    { file: 'roadmap', icon: 'flag', label: 'Roadmap' },
    { file: 'youtube', icon: 'play', label: 'YouTube' },
    { file: 'podcast', icon: 'mic', label: 'Podcast' },
    { file: 'linkedin', icon: 'linkedin', label: 'LinkedIn' },
    { file: 'coffee', icon: 'coffee', label: 'Buy me a coffee' },
    { file: 'more-posts', icon: 'arrow', label: 'More posts on idavidov.eu' },
    { file: 'all-playlists', icon: 'arrow', label: 'All playlists on YouTube' },
    { file: 'get-in-touch', icon: 'arrow', label: 'Get in touch on LinkedIn' },
    { file: 'reserve-seat', icon: 'calendar', label: 'Reserve your seat', primary: true },
];

const HEAD_ICONS = {
    'head-workshop': 'calendar',
    'head-work': 'target',
    'head-start': 'terminal',
    'head-repos': 'book',
    'head-blog': 'doc',
    'head-videos': 'play',
    'head-hire': 'briefcase',
};

const THEME_ICONS = {
    'theme-agents': 'nodes',
    'theme-architecture': 'layers',
    'theme-teaching': 'cap',
};

const REPOS = [
    {
        file: 'agentic-playwright',
        name: 'agentic-playwright',
        description: 'Playwright + TypeScript scaffold for agentic testing. The AI harness is baked in.',
        chip: 'Agentic testing',
        meta: 'TypeScript',
    },
    {
        file: 'playwright-scaffold-ai',
        name: 'Playwright-Scaffold-AI-Assisted-Development-Public',
        description: 'The rules, skills and structure behind AI-assisted test automation.',
        chip: 'AI-assisted',
        meta: 'Docs',
    },
    {
        file: 'playwright-framework',
        name: 'Playwright-Framework',
        description: 'Page objects, custom fixtures, API testing and mocking, Zod schemas, CI.',
        chip: 'Framework',
        meta: 'TypeScript',
    },
    {
        file: 'pw-framework-step-by-step',
        name: 'PW-Framework-Step-By-Step',
        description: 'A Playwright framework built from scratch. Every commit explains one step.',
        chip: 'Learning',
        meta: 'TypeScript',
    },
];

const css = `
* { box-sizing: border-box; margin: 0; padding: 0; }
html, body { background: transparent; }
body { font-family: Inter, sans-serif; padding: 24px; display: flex; flex-direction: column; gap: 24px; align-items: flex-start; -webkit-font-smoothing: antialiased; }

.banner { width: 1280px; height: 320px; border-radius: 20px; border: 1.5px solid var(--border); background: var(--bg); padding: 0 76px; display: flex; align-items: center; justify-content: space-between; overflow: hidden; }
.banner .bar { width: 64px; height: 8px; border-radius: 4px; background: ${SAGE}; margin-bottom: 22px; }
.banner h1 { font-size: 72px; line-height: 1; font-weight: 800; letter-spacing: -0.035em; color: var(--title); }
.banner .sub { margin-top: 26px; font-size: 27px; font-weight: 500; letter-spacing: -0.01em; color: var(--text); white-space: nowrap; }
.banner .sub.second { margin-top: 16px; }
.banner .sub mark { background: var(--mark-bg); color: var(--mark-text); font-weight: 700; padding: var(--mark-pad); border-radius: 6px; }
.banner .sub i { font-style: normal; color: ${SAGE}; padding: 0 6px; }
.banner .url { font-weight: 700; color: var(--link); }

.term-wrap { position: relative; flex: none; margin-right: 10px; }
.term-wrap::before { content: ""; position: absolute; inset: 0; transform: translate(12px, 12px); border-radius: 14px; background: ${SAGE}; }
.term { position: relative; width: 410px; border-radius: 14px; background: var(--terminal); padding: 20px 24px 26px; font-family: "JetBrains Mono", monospace; font-size: 16.5px; line-height: 1; color: #ffffff; }
.term .dots { display: flex; gap: 8px; margin-bottom: 22px; }
.term .dots span { width: 11px; height: 11px; border-radius: 50%; background: rgba(255, 255, 255, 0.28); }
.term .dots span:nth-child(1) { background: ${SAGE}; }
.term .dots span:nth-child(2) { background: ${YELLOW}; }
.term p { white-space: nowrap; margin-top: 15px; color: rgba(255, 255, 255, 0.82); }
.term p.cmd { color: #ffffff; font-weight: 500; }
.term p.cmd b { color: ${YELLOW}; font-weight: 700; }
.term p b { color: ${SAGE}; font-weight: 700; padding-right: 6px; }

.btn { height: 34px; padding: 0 14px 0 11px; border-radius: 9px; display: inline-flex; align-items: center; gap: 8px; font-size: 14.5px; font-weight: 600; white-space: nowrap; background: ${SLATE}; border: 1px solid #6c6879; color: #ffffff; }
.btn svg { color: ${YELLOW}; }
.btn.primary { background: ${SAGE}; border-color: ${SAGE}; color: #26232c; font-weight: 700; }
.btn.primary svg { color: #26232c; }

.tile { display: inline-flex; align-items: center; justify-content: center; }
.tile.head { width: 28px; height: 28px; border-radius: 8px; background: ${YELLOW}; color: ${SLATE}; }
.tile.theme { width: 56px; height: 56px; border-radius: 15px; background: ${SAGE}; color: #26232c; }

.repo { width: 420px; height: 196px; border-radius: 14px; border: 1.5px solid var(--border); background: var(--bg); padding: 22px 24px; display: flex; flex-direction: column; }
.repo .owner { display: flex; align-items: center; gap: 8px; font-size: 14px; font-weight: 500; color: var(--text); }
.repo h2 { margin-top: 9px; font-size: 22px; line-height: 1.18; font-weight: 800; letter-spacing: -0.02em; color: var(--title); }
.repo h2.long { font-size: 17.5px; letter-spacing: -0.015em; }
.repo .desc { margin-top: 8px; font-size: 14px; line-height: 1.42; color: var(--text); }
.repo .foot { margin-top: auto; display: flex; align-items: center; gap: 14px; font-size: 13.5px; font-weight: 500; color: var(--text); }
.repo .chip { padding: 5px 11px; border-radius: 999px; font-weight: 700; font-size: 13px; background: var(--chip-bg); color: var(--chip-text); }
.repo .lang { display: inline-flex; align-items: center; gap: 7px; }
.repo .lang::before { content: ""; width: 10px; height: 10px; border-radius: 50%; background: ${SAGE}; }
`;

const themeVars = (t) =>
    `--bg:${t.bg};--border:${t.border};--title:${t.title};--text:${t.text};--link:${t.link};--terminal:${t.terminal};--chip-bg:${t.chipBg};--chip-text:${t.chipText};--mark-bg:${t.markBg};--mark-text:${t.markText};--mark-pad:${t.markPad}`;

const banner = (theme) => `
<div class="banner shot" data-file="banner-${theme}.png" style="${themeVars(THEMES[theme])}">
  <div>
    <div class="bar"></div>
    <h1>Ivan Davidov</h1>
    <p class="sub">Creator of the <mark>Agentic Playwright</mark> Scaffold</p>
    <p class="sub second">Agentic Quality Engineer <i>·</i> <span class="url">idavidov.eu</span></p>
  </div>
  <div class="term-wrap"><div class="term">
    <div class="dots"><span></span><span></span><span></span></div>
    <p class="cmd"><b>$</b>npm create agentic-playwright .</p>
    <p><b>✓</b>Framework scaffolded</p>
    <p><b>✓</b>AI rules loaded</p>
    <p><b>✓</b>Smoke test green</p>
  </div></div>
</div>`;

const repo = (r, theme) => `
<div class="repo shot" data-file="repos/${r.file}-${theme}.png" style="${themeVars(THEMES[theme])}">
  <div class="owner">${GITHUB_MARK}<span>idavidov13 /</span></div>
  <h2 class="${r.name.length > 28 ? 'long' : ''}">${r.name}</h2>
  <p class="desc">${r.description}</p>
  <div class="foot"><span class="chip">${r.chip}</span><span class="lang">${r.meta}</span></div>
</div>`;

const html = `<!doctype html><html><head><meta charset="utf-8">
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700;800&family=JetBrains+Mono:wght@400;500;700&display=block">
<style>${css}</style></head><body>
${banner('light')}${banner('dark')}
${BUTTONS.map((b) => `<div class="btn shot${b.primary ? ' primary' : ''}" data-file="buttons/${b.file}.png">${icon(b.icon, 17)}<span>${b.label}</span></div>`).join('\n')}
${Object.entries(HEAD_ICONS).map(([file, name]) => `<div class="tile head shot" data-file="icons/${file}.png">${icon(name, 17)}</div>`).join('\n')}
${Object.entries(THEME_ICONS).map(([file, name]) => `<div class="tile theme shot" data-file="icons/${file}.png">${icon(name, 30)}</div>`).join('\n')}
${REPOS.flatMap((r) => [repo(r, 'light'), repo(r, 'dark')]).join('\n')}
</body></html>`;

(async () => {
    const browser = await chromium.launch();
    const page = await browser.newPage({ viewport: { width: 1400, height: 900 }, deviceScaleFactor: 2 });
    await page.setContent(html, { waitUntil: 'networkidle' });
    await page.evaluate(() => document.fonts.ready);
    const loaded = await page.evaluate(() => document.fonts.check('800 20px Inter') && document.fonts.check('500 20px "JetBrains Mono"'));
    if (!loaded) throw new Error('Web fonts did not load, refusing to render with fallback fonts');

    for (const el of await page.locator('.shot').all()) {
        const file = path.join(OUT, await el.getAttribute('data-file'));
        fs.mkdirSync(path.dirname(file), { recursive: true });
        await el.screenshot({ path: file, omitBackground: true });
        console.log(path.relative(process.cwd(), file));
    }
    await browser.close();
})();
