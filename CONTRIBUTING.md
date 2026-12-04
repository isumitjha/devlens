# Contributing

Bug reports and focused pull requests are welcome. For anything larger than a small fix, open an issue first so we can agree on the scope.

## Development

Requires Node.js 24 or newer.

```sh
npm ci
npm run dev     # local development; the README says how to open or load the result
npm run check   # lint, typecheck, tests and build, as CI runs them
```

Work on a branch (`feat/…`, `fix/…`, `docs/…`), keep commits focused, and use [Conventional Commits](https://www.conventionalcommits.org/) messages such as `fix: handle empty input`. Add a test for any behaviour you change and note user-visible changes in `CHANGELOG.md`.

Keep it private: no network requests, no storage of what users type or inspect, no telemetry, and no third-party scripts, styles or fonts. Changes that need any of these, or that loosen the project's security settings (its Content-Security-Policy or extension permissions), will not be accepted.
