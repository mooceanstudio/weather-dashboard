/**
 * Browser entry point.
 *
 * Collects the DOM anchors declared in index.html, boots the application, and
 * manages the light/dark theme toggle (persisted separately from app state so
 * it applies before the first paint via the inline script in index.html).
 *
 * @module main
 */

import { createApp } from './app.js';

const THEME_KEY = 'weather-dashboard.theme';

/**
 * Read DOM references, failing loudly if the markup is out of sync.
 * @returns {Record<string, HTMLElement>}
 */
function collectRefs() {
  const ids = {
    grid: 'city-grid',
    searchMount: 'search-mount',
    unitToggle: 'unit-toggle',
    emptyState: 'empty-state',
    banner: 'status-banner',
    providerBadge: 'provider-badge',
    themeToggle: 'theme-toggle',
  };
  /** @type {Record<string, HTMLElement>} */
  const refs = {};
  for (const [key, id] of Object.entries(ids)) {
    const node = document.getElementById(id);
    if (!node) {
      throw new Error(`Missing required element #${id}`);
    }
    refs[key] = node;
  }
  return refs;
}

/**
 * Wire up the theme toggle.
 * @param {HTMLElement} button
 */
function initTheme(button) {
  const apply = (theme) => {
    document.documentElement.dataset.theme = theme;
    button.textContent = theme === 'dark' ? '☀️' : '🌙';
    button.setAttribute('aria-label', `Switch to ${theme === 'dark' ? 'light' : 'dark'} theme`);
  };
  const stored = localStorage.getItem(THEME_KEY);
  const initial = stored || (matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light');
  apply(initial);
  button.addEventListener('click', () => {
    const next = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark';
    try {
      localStorage.setItem(THEME_KEY, next);
    } catch {
      /* ignore storage errors */
    }
    apply(next);
  });
}

function main() {
  const refs = collectRefs();
  initTheme(refs.themeToggle);
  createApp(refs);
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', main, { once: true });
} else {
  main();
}
