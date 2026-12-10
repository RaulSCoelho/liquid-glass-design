// Site shell for the Checkpoint 3 previews: floating glass bar, mobile menu, footer, theme, copy buttons.
// Each page sets <body data-page="home|components|playground|docs|performance">.
import { mountGlass, glassTabs, wireCopy, reportModes } from '../shared/proto.mjs';

const base = '/design/prototypes/site/';
const pages = [['home', 'Home', base], ['components', 'Components', `${base}components/`], ['playground', 'Playground', `${base}playground/`],
  ['docs', 'Docs', `${base}docs/`], ['performance', 'Performance', `${base}performance/`]];
const current = document.body.dataset.page;
const links = pages.map(([id, label, href]) => `<a href="${href}"${id === current ? ' aria-current="page"' : ''}>${label}</a>`).join('');
const icon = {
  moon: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5Z"/></svg>',
  github: '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 2a10 10 0 0 0-3.2 19.5c.5.1.7-.2.7-.5v-1.7c-2.8.6-3.4-1.3-3.4-1.3-.5-1.2-1.1-1.5-1.1-1.5-.9-.6.1-.6.1-.6 1 .1 1.5 1 1.5 1 .9 1.5 2.4 1.1 2.9.8.1-.6.4-1.1.6-1.3-2.2-.3-4.6-1.1-4.6-5a3.9 3.9 0 0 1 1-2.7c-.1-.3-.4-1.3.1-2.7 0 0 .8-.3 2.8 1a9.6 9.6 0 0 1 5 0c1.9-1.3 2.8-1 2.8-1 .5 1.4.2 2.4.1 2.7a3.9 3.9 0 0 1 1 2.7c0 3.9-2.3 4.7-4.6 5 .4.3.7.9.7 1.9V21c0 .3.2.6.7.5A10 10 0 0 0 12 2Z"/></svg>',
  menu: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><path d="M4 8h16M4 16h16"/></svg>',
};

document.body.insertAdjacentHTML('afterbegin', `
<div class="proto-note">Prototype · Checkpoint 3 · glass rendered by the skill’s engine · <span data-mode-report>measuring backends…</span> · <a href="?fallback">compare fallback</a></div>
<header class="bar" id="bar">
  <a class="brand" href="${base}"><img src="/design/brand/kit/svg/horizontal-color.svg" alt="Liquid Glass Design" data-logo></a>
  <nav aria-label="Main" id="nav">${links}</nav>
  <div class="tools">
    <button class="icon-btn" type="button" data-theme-toggle aria-label="Dark theme">${icon.moon}</button>
    <a class="icon-btn" href="https://github.com/RaulSCoelho/liquid-glass-design" aria-label="GitHub repository">${icon.github}</a>
    <button class="icon-btn menu-btn" type="button" popovertarget="menu" aria-label="Menu">${icon.menu}</button>
  </div>
</header>
<nav class="menu" id="menu" popover aria-label="Main">${links}</nav>`);
document.querySelector('.wrap').insertAdjacentHTML('beforeend', `
<footer class="site"><span>Liquid Glass Design · MIT · v1.0.0</span>
  <nav aria-label="Footer"><a href="https://github.com/RaulSCoelho/liquid-glass-design">GitHub</a><a href="${base}docs/">Docs</a><a href="https://github.com/RaulSCoelho/liquid-glass-design/blob/main/LICENSE">License</a></nav></footer>`);

// Theme: stored choice, else the system preference. The inline head script applied it before paint.
const root = document.documentElement, toggle = document.querySelector('[data-theme-toggle]'), logo = document.querySelector('[data-logo]');
const applyTheme = (theme) => {
  // Write only on change: the observer below reacts to this attribute, so an unconditional write loops forever.
  if (root.dataset.theme !== theme) root.dataset.theme = theme;
  toggle.setAttribute('aria-pressed', String(theme === 'dark'));
  logo.src = `/design/brand/kit/svg/horizontal-color${theme === 'dark' ? '-reversed' : ''}.svg`;
};
applyTheme(root.dataset.theme ?? 'light');
toggle.addEventListener('click', () => { const t = root.dataset.theme === 'dark' ? 'light' : 'dark'; localStorage.setItem('lgd-theme', t); applyTheme(t); });
new MutationObserver(() => applyTheme(root.dataset.theme)).observe(root, { attributes: true, attributeFilter: ['data-theme'] });

wireCopy();
export const bar = mountGlass(document.getElementById('bar'), { geometry: 'pill', material: 'frost' });
export const nav = glassTabs(document.getElementById('nav'), { items: ':scope > a', color: 'primary' });
mountGlass(document.getElementById('menu'), { geometry: { type: 'rounded', radius: 22 }, material: 'frost' });

// Pages register their surfaces so the prototype note reports each backend honestly.
const surfaces = [['bar', bar]];
export const track = (name, surface) => { if (surface) surfaces.push([name, surface]); return surface; };
reportModes(surfaces);
