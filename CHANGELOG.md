# Changelog

Notable changes to this project. The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and versions follow [Semantic Versioning](https://semver.org/).

## [Unreleased]

## [0.2.0]

### Added

- Colors: the 12 most used text and background colors of the page, from computed styles, each with a swatch and how many elements use it.
- Fonts: the `font-family` stacks of the page's text with how many elements use each, and the web fonts the page has loaded.
- Copy the report as Markdown, with page content in code spans so that it pastes safely into issues and pull requests.

## [0.1.0]

### Added

- Popup that inspects the current tab when you click the devlens button, with only the `activeTab` and `scripting` permissions: no host permissions, content scripts or background script.
- Page metadata: title, description, canonical URL, language, robots and generator, plus every Open Graph and Twitter card tag in page order.
- Technology hints for Next.js, React, Nuxt, Vue, SvelteKit, Svelte, Angular and WordPress, with the version where the page exposes it and the markers that matched.
- Copy the report as JSON.
- A Content-Security-Policy for the popup that blocks every network request and all remote or inline code, with tests that keep it and the permissions as they are. Nothing is stored.
- One build in `dist/` that loads in Chrome and Firefox 140 or newer, and `npm run zip` to package it for a store.
