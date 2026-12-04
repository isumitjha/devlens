# devlens

[![CI](https://github.com/isumitjha/devlens/actions/workflows/ci.yml/badge.svg)](https://github.com/isumitjha/devlens/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)

A browser extension for Chrome and Firefox that answers the questions you usually open DevTools for: which framework a page is built with, and what its canonical URL and Open Graph tags are. Extensions that answer these often ask to "read and change all your data on all websites" and run on every page you visit. devlens only runs when you click its button, only on the tab you clicked it in, and asks for two permissions, neither of which shows an install warning in Chrome.

There is no screenshot yet.

## What it shows

- **Page:** title, description, canonical URL, language, robots and generator.
- **Open Graph and Twitter card** tags, in page order. Repeated tags such as several `og:image` are all listed.
- **Technology hints** for Next.js, React, Nuxt, Vue, SvelteKit, Svelte, Angular and WordPress, with the version when the page exposes it and the markers that matched.
- **Colors:** the 12 most used colors, each with a swatch and how many rendered elements use it for their own text and for their background. They come from computed styles, so variables, inheritance and media queries such as dark mode are already applied. sRGB colors are shown as hex (`#11182799` with transparency); colors in other spaces, such as `oklch()`, as the browser reports them. Elements inside `display: none`, invisible elements and transparent backgrounds are not counted.
- **Fonts:** the `font-family` stacks of rendered text, most used first, with how many elements use each, and the web fonts (declared with `@font-face`) that the page has loaded. A stack is what the page asks for: each element uses the first family in it that is loaded or installed on your computer. Comparing the stacks with the loaded web fonts usually tells you which typeface you are looking at, but devlens cannot see which font the browser finally picked.
- **Copy as JSON** copies the whole report: `url`, `metadata` (the fields above, with `openGraph` and `twitter` as lists of `{ "name", "content" }`), `technologies` (each with `name`, `version` and `evidence`), `colors` (each with `value`, `text` and `background`), `fonts` (each with `family` and `elements`) and `webFonts`.
- **Copy as Markdown** copies the same sections as Markdown, for an issue, a pull request or a chat message. Headings start at level 2, and everything that comes from the page is put in code spans, so a crafted title cannot add links, images or HTML where you paste it.

### Technology hints are guesses

A hint means the page contains something a framework usually leaves behind. That can be wrong: a site can strip the markers, use a framework in a way that leaves none, or keep an old `/wp-content/` link after moving away from WordPress. Each hint lists its evidence so you can judge it, and a missing hint does not mean the framework is absent.

| Technology | Markers |
| ---------- | ------- |
| Next.js | `window.next.version`, `window.__next_f`, `#__next`, `script#__NEXT_DATA__`, scripts under `/_next/` |
| React | `__reactContainer$`, `__reactFiber$` or `_reactRootContainer` properties on the root elements, `[data-reactroot]`, `window.React.version` |
| Nuxt | `window.__NUXT__`, `window.$nuxt`, `#__nuxt`, `script#__NUXT_DATA__`, scripts under `/_nuxt/` |
| Vue | a Vue 3 app's `__vue_app__` property (with the version), Vue 2's `__vue__`, `[data-v-app]`, `[data-server-rendered]`, `window.Vue.version` |
| SvelteKit | `[data-sveltekit-preload-data]`, preload links under `/_app/immutable/` |
| Svelte | `window.__svelte` (with the major version), `svelte-` class names from scoped styles |
| Angular | the `ng-version` attribute (with the version), `window.ng.getComponent` from development builds |
| WordPress | the generator tag (with the version), the `https://api.w.org/` link, files under `/wp-content/` or `/wp-includes/` |

## Permissions

| Permission | Why devlens needs it |
| ---------- | -------------------- |
| `activeTab` | When you click the devlens button, the browser gives the extension access to that one tab, until you navigate away or close it. devlens cannot see your other tabs, or this one before you click. |
| `scripting` | Lets the popup run the function that reads the page, with `scripting.executeScript`. It only works where the extension already has access, which with `activeTab` is the tab you clicked on. |

devlens has no host permissions (`<all_urls>` or any site), no content scripts that load on every page, no background script, and no `tabs`, `storage`, `webRequest` or `clipboardWrite` permission. Copying uses the clipboard API when you press the button.

One consequence: devlens cannot show HTTP response headers such as `Content-Security-Policy` or `Strict-Transport-Security`. A page's scripts cannot read the headers of the response that loaded it. Getting them another way means requesting the page again, which devlens never does, or host permissions for every site plus `webRequest`, which is exactly the access devlens avoids. Use the Network panel in DevTools or `curl -I <url>` for those.

## Privacy

- **Runs only when you click.** Opening the popup runs one function in the current tab, which returns the report and ends. Nothing stays behind in the page, and nothing runs in the background.
- **No network requests.** The popup's Content-Security-Policy is `default-src 'none'; script-src 'self'; style-src 'self'; base-uri 'none'; form-action 'none'`, so the browser refuses any request from the popup through `fetch`, `XMLHttpRequest` or WebSockets, any image, font or frame, and any remote or inline script. There is no analytics.
- **Nothing is stored.** The report lives in the popup's memory and is gone when the popup closes. The manifest also declares to Firefox that devlens collects no data.
- **Page content stays text.** The popup builds its view with DOM calls that treat page content as text, never as HTML, so a page cannot run code in the extension through a crafted title or tag.
- **Tested.** `src/privacy.test.ts` fails if a permission or another manifest key is added, if the policy is loosened, or if the source uses one of the common network, storage or HTML-writing APIs it looks for.
- **Readable build.** `dist/` is not minified, so you can read exactly what runs, also in the installed extension.

The function that reads the page runs in the page's own JavaScript context, because globals such as `window.next` are only visible there. That means the page can notice that it ran and could change what it reports, so treat the report as what the page says about itself. devlens only reads the page; it never changes it.

## Install from source

Requires Node.js 24 or newer.

```sh
git clone https://github.com/isumitjha/devlens
cd devlens
npm ci
npm run build
```

**Chrome** (and other Chromium browsers): open `chrome://extensions`, turn on **Developer mode**, click **Load unpacked** and select the `dist` folder. Chrome may list `browser_specific_settings` as an unrecognized manifest key; that key is for Firefox, and Chrome ignores it.

**Firefox 140 or newer:** open `about:debugging#/runtime/this-firefox`, click **Load Temporary Add-on…** and select `dist/manifest.json`. Firefox removes temporary add-ons when it restarts.

Pin the extension, open any web page and click the devlens button. Browsers do not let extensions run on their own pages (settings, new tabs, `about:` pages), on extension stores or in some built-in viewers such as Firefox's PDF viewer; devlens says so there. To inspect local `file://` pages in Chrome, turn on **Allow access to file URLs** on the extension's details page.

## Development

| Command | What it does |
| ------- | ------------ |
| `npm run dev` | Rebuild `dist/` whenever a file changes; reload the extension to pick up the change |
| `npm run build` | Build the extension into `dist/` |
| `npm run zip` | Build, then package `dist/` as `dist/devlens-<version>.zip` for a store upload (uses the `zip` command) |
| `npm run lint` | Biome lint and format check |
| `npm run format` | Apply Biome formatting and safe fixes |
| `npm run typecheck` | `tsc --noEmit` |
| `npm test` | Vitest unit tests |
| `npm run check` | Lint, typecheck, test and build, as CI does |

- `src/inspect.ts` is the function that runs in the page. The browser sends it to the page as source text, so it cannot use imports or anything else defined outside its own body; a test runs it on its own to make sure.
- `src/render.ts` builds the popup's content, `src/markdown.ts` writes the Markdown version, and `src/popup.ts` connects them to the browser's extension API.
- `public/manifest.json` is copied into `dist/` as is.

The popup is plain TypeScript rather than React: it renders one report and has two buttons, and without a framework the extension has no runtime dependencies at all. Tests use [happy-dom](https://github.com/capricorn86/happy-dom) for documents. See [CONTRIBUTING.md](CONTRIBUTING.md) and [CHANGELOG.md](CHANGELOG.md).

## License

[MIT](LICENSE)
