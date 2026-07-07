# Weather Dashboard

![Vanilla JS](https://img.shields.io/badge/Vanilla_JS-ES_Modules-f7df1e?logo=javascript&logoColor=000)
![No build step](https://img.shields.io/badge/build_step-none-brightgreen)
![Tests](https://img.shields.io/badge/tests-node%3Atest-6f42c1)
![Zero dependencies](https://img.shields.io/badge/runtime_dependencies-0-blue)
![License](https://img.shields.io/badge/license-MIT-black)

A responsive, framework-free weather dashboard single-page app. Track multiple
cities, read current conditions at a glance, follow a 24-hour temperature trend
drawn as inline SVG, and keep working offline thanks to a local forecast cache.

Everything ships as plain ES modules the browser loads directly — **no bundler,
no transpiler, no runtime dependencies, no build step**. Open it with a static
server and it runs.

Because third-party weather APIs are frequently unreachable behind corporate
firewalls (and to make demos perfectly reproducible), the app is architected
around a **pluggable data-provider interface**. It ships with a deterministic
**offline provider** that synthesises believable weather from a bundled city
gazetteer, plus a documented **Open-Meteo adapter** for live data — toggled with
a single line of config.

---

## Features

- **Multi-city dashboard** — add any number of cities from a debounced,
  keyboard-navigable search box.
- **Current-conditions cards** — temperature, "feels like", humidity, wind, and
  a WMO weather glyph.
- **24-hour trend chart** — hand-drawn inline SVG (gradient area + line + hover
  points), **no charting library**.
- **6-day outlook strip** — daily highs/lows and condition icons.
- **°C / °F toggle** — data is stored canonically in Celsius and converted only
  at render time, so switching units never loses precision.
- **Favourites** — star cities to float them to the top; persisted to
  `localStorage`.
- **Offline caching** — the last forecast for every city is cached with a TTL;
  reloads paint instantly and a network failure transparently falls back to the
  cached (or bundled) data with a clear "stale" notice.
- **Graceful states** — every card has proper loading skeletons, error + retry,
  and empty states.
- **Light / dark theme** — respects `prefers-color-scheme`, remembers your
  choice, and applies before first paint (no flash).
- **Accessible & responsive** — semantic landmarks, ARIA roles on the combobox
  and live regions, visible focus rings, reduced-motion support, and a fluid
  grid from phone to desktop.

---

## Screenshot (ASCII)

```
┌──────────────────────────────────────────────────────────────────────┐
│  ⛅  Weather Dashboard          [ Offline · sample data ]  °C   🌙     │
│      Multi-city forecasts, trends & offline caching                    │
├──────────────────────────────────────────────────────────────────────┤
│   🔍  Add a city…                                                      │
│                                                                        │
│  ┌───────────────────────────┐   ┌───────────────────────────┐        │
│  │ Berlin        ★  ⟳  ✕      │   │ Tokyo         ☆  ⟳  ✕      │        │
│  │ Germany                    │   │ Japan                     │        │
│  │  ⛅  20°C                   │   │  ☀️  29°C                  │        │
│  │      Partly cloudy         │   │      Clear sky            │        │
│  │ ┌ Feels ┐┌ Humid ┐┌ Wind ┐ │   │ ┌ Feels ┐┌ Humid ┐┌ Wind ┐ │        │
│  │ │ 19°C  ││  58%  ││12 km/h│ │   │ │ 31°C  ││  62%  ││ 8 km/h│ │        │
│  │ └───────┘└───────┘└───────┘ │   │ └───────┘└───────┘└───────┘ │        │
│  │        ╭─╮      ___         │   │     ___╭──╮                │        │
│  │   ____╱   ╲____╱            │   │  __╱      ╲___             │        │
│  │  09  12  15  18  21        │   │  09  12  15  18  21        │        │
│  │ Today Tue Wed Thu Fri Sat  │   │ Today Tue Wed Thu Fri Sat  │        │
│  │  ⛅   ☀️  🌧️  ⛅  ☀️  ☀️    │   │  ☀️  ☀️  ⛅  🌦️  ☀️  ☀️    │        │
│  └───────────────────────────┘   └───────────────────────────┘        │
└──────────────────────────────────────────────────────────────────────┘
```

---

## Tech stack

| Area          | Choice                                                            |
| ------------- | ----------------------------------------------------------------- |
| Language      | Modern JavaScript (ES2022), native ES modules                     |
| UI            | Hand-written DOM factory helpers — no framework                   |
| Charts        | Inline SVG, pure geometry module — no chart library               |
| Styling       | Plain CSS with custom-property theming (light/dark)               |
| Persistence   | `localStorage` (favourites, unit, theme) + TTL forecast cache     |
| Data provider | Pluggable interface: bundled **offline** synth + **Open-Meteo**   |
| Dev server    | Zero-dependency Node static server (`scripts/serve.js`)           |
| Tests         | `node:test` + `node:assert` (no test framework to install)        |
| Dependencies  | **None** — nothing in `node_modules` is required to run or test   |

---

## Getting started

**Requirements:** Node.js 18+ (only for the dev server and tests — the app
itself is pure browser JavaScript).

```bash
# 1. Clone
git clone <repository-url>
cd weather-dashboard

# 2. Start the local static server
npm start
#   → Weather Dashboard running at http://127.0.0.1:4173

# 3. Open http://127.0.0.1:4173 in your browser
```

There is nothing to install — `npm start` runs a small built-in Node server so
that the browser will load ES modules over HTTP (module scripts don't work from
`file://`). Any static file server works equally well, e.g.
`python3 -m http.server`.

---

## Choosing a data provider

The single switch lives in [`src/config.js`](src/config.js):

```js
export const CONFIG = {
  provider: 'offline',      // 'offline' (default) or 'open-meteo'
  fallbackToOffline: true,  // if the live API fails, use bundled data
  cacheTtlMs: 15 * 60 * 1000,
  defaultUnit: 'celsius',
  defaultCities: ['Berlin', 'Tokyo', 'New York'],
};
```

- **`offline`** (default) — fully self-contained. Geocodes against a bundled
  gazetteer and synthesises deterministic, physically-plausible forecasts. Great
  for demos, screenshots, tests, and air-gapped environments.
- **`open-meteo`** — live data from the free, **key-less**
  [Open-Meteo API](https://open-meteo.com/). Set `provider: 'open-meteo'` and
  reload. With `fallbackToOffline: true`, any network failure degrades
  gracefully to the bundled data and surfaces a non-blocking banner.

Both providers implement the same tiny interface
([`src/providers/types.js`](src/providers/types.js)) and feed the **same**
normalisation transform, so the UI is identical regardless of the source. To add
your own provider (e.g. a paid API), implement `geocode()` and `getForecast()`
and register it in [`src/providers/index.js`](src/providers/index.js).

---

## Testing & validation

The pure logic — unit conversions, provider transforms, storage, cache, chart
geometry, and the weather synthesiser — is covered by `node:test`. No test
framework needs installing.

```bash
# Syntax-check every module, then run the unit tests
npm run check      # node --check across the whole source tree
npm test           # node --test  → 56 tests

# Or directly
node --test
```

Expected result:

```
# tests 56
# pass 56
# fail 0
```

The tests deliberately target framework-free, DOM-free logic so they run
anywhere Node 18 does. DOM components are validated for syntax by `npm run check`
and exercised manually in the browser.

---

## Project structure

```
weather-dashboard/
├── index.html               # App shell, theme bootstrap, module entry
├── css/
│   └── styles.css           # Themed design tokens, layout, components
├── src/
│   ├── config.js            # Provider + behaviour configuration (the switch)
│   ├── main.js              # Browser entry: DOM wiring + theme toggle
│   ├── app.js               # Controller: state, data flow, rendering
│   ├── providers/
│   │   ├── types.js         # The WeatherProvider contract (JSDoc typedefs)
│   │   ├── index.js         # Factory + resilient fallback wrapper
│   │   ├── offline.js       # Bundled deterministic provider (default)
│   │   └── openMeteo.js     # Live Open-Meteo adapter (documented)
│   ├── components/
│   │   ├── cityCard.js      # Card: loading / ready / error states
│   │   ├── chart.js         # Inline-SVG temperature trend
│   │   └── searchBox.js     # Debounced typeahead city search
│   ├── lib/
│   │   ├── units.js         # C/F conversion & formatting
│   │   ├── transform.js     # Provider → canonical forecast model
│   │   ├── storage.js       # Favourites/prefs persistence (injectable)
│   │   ├── cache.js         # TTL forecast cache
│   │   ├── chart.js         # Pure chart geometry (paths, scaling)
│   │   ├── synth.js         # Deterministic weather synthesis
│   │   ├── prng.js          # Seeded PRNG + string hash
│   │   ├── weatherCodes.js  # WMO code → label/icon
│   │   └── dom.js           # Tiny DOM/SVG element factories
│   └── data/
│       └── cities.js        # Bundled city gazetteer + search
├── scripts/
│   ├── serve.js             # Zero-dependency static dev server
│   └── check.js             # node --check gate over all modules
├── test/                    # node:test unit tests
│   ├── units.test.js
│   ├── transform.test.js
│   ├── storage.test.js
│   ├── cache.test.js
│   ├── chart.test.js
│   ├── synth.test.js
│   └── providers.test.js
├── package.json
├── LICENSE
└── README.md
```

---

## Architecture notes

- **Canonical model, converted late.** Every provider is normalised into one
  `Forecast` shape in Celsius by [`transform.js`](src/lib/transform.js). Unit
  conversion happens only at render time, so the cache stays unit-agnostic and
  toggling °C/°F is lossless.
- **Determinism by design.** The offline provider seeds a small PRNG from
  `location + day`, so the same city always produces the same forecast — stable
  screenshots and reproducible tests.
- **Resilience by default.** The live adapter is wrapped so that any non-abort
  failure falls back to bundled data without breaking the UI; in-flight requests
  are cancelled with `AbortController` when a card is refreshed or removed.
- **Testable seams everywhere.** Storage takes an injected backend, the
  Open-Meteo adapter takes an injected `fetch`, and all geometry/formatting is
  pure — which is why the suite needs no DOM and no mocks library.

---

## License

Released under the [MIT License](LICENSE). Copyright (c) 2026 mooceanstudio.
