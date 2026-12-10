// Shared glue for the design prototypes. The glass comes only from the skill's engine, imported in place.
import { configureGlass, mountGlass } from '/skills/liquid-glass-design/assets/vanilla/liquid-glass.mjs';
import { glassTabs, glassDraggable, glassButton } from '/skills/liquid-glass-design/assets/vanilla/components.mjs';

export { mountGlass, glassTabs, glassDraggable, glassButton };

// Live-backdrop refraction (SVG Backdrop) renders only in Blink. Prototype only: these comps were checked with
// real pixels in Chromium; the production site keeps the skill's pixel-verification step. ?fallback forces the
// shared fallback everywhere so both modes can be compared.
const params = new URLSearchParams(location.search);
const blink = Boolean(navigator.userAgentData?.brands?.some((b) => /Chromium/.test(b.brand)));
configureGlass({ backdropVerified: blink && !params.has('fallback'), ...(params.has('fallback') ? { mode: 'blur' } : {}) });

// Copy-to-clipboard buttons: <button data-copy="#id-of-text">.
export function wireCopy(root = document) {
  for (const button of root.querySelectorAll('[data-copy]')) {
    const label = button.textContent;
    button.addEventListener('click', async () => {
      const text = document.querySelector(button.dataset.copy)?.textContent.trim() ?? '';
      try {
        await navigator.clipboard.writeText(text);
        button.textContent = 'Copied';
      } catch {
        button.textContent = 'Select and copy';
      }
      setTimeout(() => { button.textContent = label; }, 1600);
    });
  }
}

// Theme toggle: <button data-theme-toggle>; writes data-theme on <html>, which the engine's CSS honours.
export function wireTheme() {
  const button = document.querySelector('[data-theme-toggle]');
  if (!button) return;
  const apply = (theme) => {
    document.documentElement.dataset.theme = theme;
    button.setAttribute('aria-pressed', String(theme === 'dark'));
  };
  apply(document.documentElement.dataset.theme ?? (matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'));
  button.addEventListener('click', () => apply(document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark'));
}

// Report which backend each named surface landed on, so a reviewer sees optics vs fallback honestly.
export function reportModes(list) {
  const out = document.querySelector('[data-mode-report]');
  if (!out) return;
  const show = () => {
    out.textContent = list.map(([name, s]) => `${name}: ${s.inspect().mode}`).join(' · ');
  };
  setInterval(show, 1500);
}
