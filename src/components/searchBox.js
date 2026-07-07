/**
 * City search / add component.
 *
 * A debounced, keyboard-navigable typeahead over the active provider's
 * geocoder. Emits an `onSelect(location)` when the user picks a result. The
 * component owns only its own view state; the app decides what to do with the
 * chosen location.
 *
 * @module components/searchBox
 */

import { el, clear } from '../lib/dom.js';

/**
 * @typedef {import('../lib/transform.js').GeoLocation} GeoLocation
 * @typedef {import('../providers/types.js').WeatherProvider} WeatherProvider
 */

/**
 * Debounce a function by `wait` ms.
 * @template {(...args: any[]) => void} F
 * @param {F} fn
 * @param {number} wait
 * @returns {F}
 */
function debounce(fn, wait) {
  let timer;
  // @ts-expect-error preserve callee signature
  return (...args) => {
    clearTimeout(timer);
    timer = setTimeout(() => fn(...args), wait);
  };
}

/**
 * Create the search box.
 *
 * @param {Object} options
 * @param {WeatherProvider} options.provider
 * @param {(location: GeoLocation) => void} options.onSelect
 * @returns {{ element: HTMLElement }}
 */
export function createSearchBox({ provider, onSelect }) {
  const input = el('input', {
    class: 'search-input',
    type: 'search',
    placeholder: 'Add a city…',
    'aria-label': 'Search for a city to add',
    autocomplete: 'off',
    role: 'combobox',
    'aria-expanded': 'false',
    'aria-controls': 'search-results',
  });

  const results = el('ul', { class: 'search-results', id: 'search-results', role: 'listbox', hidden: true });
  const status = el('div', { class: 'search-status', role: 'status', 'aria-live': 'polite' });
  const wrap = el('div', { class: 'search-box' }, [
    el('div', { class: 'search-field' }, [el('span', { class: 'search-icon', text: '🔍', 'aria-hidden': 'true' }), input]),
    results,
    status,
  ]);

  let activeIndex = -1;
  /** @type {GeoLocation[]} */
  let current = [];
  /** @type {AbortController | null} */
  let controller = null;

  const closeResults = () => {
    results.hidden = true;
    input.setAttribute('aria-expanded', 'false');
    activeIndex = -1;
    clear(results);
  };

  const pick = (location) => {
    onSelect(location);
    input.value = '';
    status.textContent = '';
    closeResults();
  };

  const highlight = (index) => {
    activeIndex = index;
    [...results.children].forEach((li, i) => {
      li.classList.toggle('is-active', i === index);
      li.setAttribute('aria-selected', String(i === index));
    });
  };

  const renderResults = () => {
    clear(results);
    if (current.length === 0) {
      closeResults();
      return;
    }
    current.forEach((loc, i) => {
      const li = el('li', {
        class: 'search-result',
        role: 'option',
        id: `search-option-${i}`,
        'aria-selected': 'false',
        onMousedown: (e) => {
          e.preventDefault();
          pick(loc);
        },
      }, [
        el('span', { class: 'result-name', text: loc.name }),
        el('span', { class: 'result-country', text: loc.country || '' }),
      ]);
      results.append(li);
    });
    results.hidden = false;
    input.setAttribute('aria-expanded', 'true');
    highlight(-1);
  };

  const runSearch = debounce(async (query) => {
    if (controller) controller.abort();
    controller = new AbortController();
    status.textContent = 'Searching…';
    try {
      current = await provider.geocode(query, controller.signal);
      status.textContent = current.length ? '' : `No matches for “${query}”.`;
      renderResults();
    } catch (error) {
      if (error && /** @type {any} */ (error).name === 'AbortError') return;
      status.textContent = 'Search failed. Please try again.';
      current = [];
      closeResults();
    }
  }, 220);

  input.addEventListener('input', () => {
    const query = input.value.trim();
    if (query.length < 2) {
      current = [];
      status.textContent = '';
      closeResults();
      return;
    }
    runSearch(query);
  });

  input.addEventListener('keydown', (event) => {
    if (results.hidden || current.length === 0) return;
    if (event.key === 'ArrowDown') {
      event.preventDefault();
      highlight(Math.min(activeIndex + 1, current.length - 1));
    } else if (event.key === 'ArrowUp') {
      event.preventDefault();
      highlight(Math.max(activeIndex - 1, 0));
    } else if (event.key === 'Enter') {
      event.preventDefault();
      const choice = activeIndex >= 0 ? current[activeIndex] : current[0];
      if (choice) pick(choice);
    } else if (event.key === 'Escape') {
      closeResults();
    }
  });

  input.addEventListener('blur', () => {
    // Delay so a click on a result registers before the list closes.
    setTimeout(closeResults, 120);
  });

  return { element: wrap };
}
