import { Window } from "happy-dom";
import { describe, expect, it } from "vitest";
import { inspectPage as compiled } from "./inspect";

// executeScript sends only the function's source text to the page. Every test runs a copy rebuilt
// from that text, so a reference to anything outside the function fails here, in every branch.
const inspectPage = new Function(`return ${compiled}`)() as typeof compiled;

function page(html: string, url = "https://example.com/blog/post") {
    const window = new Window({ url });
    window.document.write(html);
    return window.document as unknown as Document;
}

const ARTICLE = `<!doctype html>
<html lang="en-GB">
<head>
    <title>Release notes</title>
    <meta name="description" content="What changed in version 2.">
    <meta name="robots" content="noindex, follow">
    <meta name="generator" content="WordPress 6.7.1">
    <link rel="canonical" href="/blog/release-notes">
    <link rel="https://api.w.org/" href="https://example.com/wp-json/">
    <meta property="og:title" content="Release notes">
    <meta property="og:image" content="https://example.com/cover.png">
    <meta property="og:image" content="https://example.com/cover-square.png">
    <meta property="article:author" content="Ada">
    <meta name="twitter:card" content="summary_large_image">
    <meta property="twitter:site" content="@example">
</head>
<body><div id="__next"></div></body>
</html>`;

describe("inspectPage metadata", () => {
    it("reads the title, description, canonical URL, language, robots and generator", () => {
        expect(inspectPage(page(ARTICLE), {}).metadata).toMatchObject({
            title: "Release notes",
            description: "What changed in version 2.",
            canonical: "https://example.com/blog/release-notes",
            lang: "en-GB",
            robots: "noindex, follow",
            generator: "WordPress 6.7.1",
        });
    });

    it("lists Open Graph and Twitter card tags in page order, repeated ones included", () => {
        const { openGraph, twitter } = inspectPage(page(ARTICLE), {}).metadata;
        expect(openGraph).toEqual([
            { name: "og:title", content: "Release notes" },
            { name: "og:image", content: "https://example.com/cover.png" },
            { name: "og:image", content: "https://example.com/cover-square.png" },
        ]);
        expect(twitter).toEqual([
            { name: "twitter:card", content: "summary_large_image" },
            { name: "twitter:site", content: "@example" },
        ]);
    });

    it("returns null or an empty list for anything the page does not set", () => {
        expect(inspectPage(page("<p>Hello</p>"), {}).metadata).toEqual({
            title: null,
            description: null,
            canonical: null,
            lang: null,
            robots: null,
            generator: null,
            openGraph: [],
            twitter: [],
        });
    });

    it("records a tag that has both a name and a property under each of them", () => {
        const doc = page(`
            <meta name="description" property="og:description" content="Both at once">
            <meta name="twitter:title" property="twitter:title" content="Same name twice">`);
        expect(inspectPage(doc, {}).metadata).toMatchObject({
            description: "Both at once",
            openGraph: [{ name: "og:description", content: "Both at once" }],
            twitter: [{ name: "twitter:title", content: "Same name twice" }],
        });
    });

    it("ignores case and surrounding space in names, and treats empty values as not set", () => {
        const doc = page(`
            <meta name=" Description " content="  Spaced out  ">
            <meta name="ROBOTS" content="">
            <meta property="OG:Title" content="Shouting">
            <link rel="alternate Canonical" href="https://example.com/a">`);
        expect(inspectPage(doc, {}).metadata).toMatchObject({
            description: "Spaced out",
            robots: null,
            canonical: "https://example.com/a",
            openGraph: [{ name: "og:title", content: "Shouting" }],
        });
    });
});

describe("inspectPage technology hints", () => {
    it.each([
        {
            page: "Next.js with the pages router",
            html: '<div id="__next"></div><script id="__NEXT_DATA__" type="application/json">{}</script>',
            globals: { next: { version: "15.1.0" } },
            expected: {
                name: "Next.js",
                version: "15.1.0",
                evidence: ["window.next.version", "#__next", "script#__NEXT_DATA__"],
            },
        },
        {
            page: "Next.js with the app router",
            html: '<script src="/_next/static/chunks/main-app.js"></script>',
            globals: { __next_f: [] },
            expected: {
                name: "Next.js",
                version: null,
                evidence: ["window.__next_f", 'script[src*="/_next/"]'],
            },
        },
        {
            page: "Nuxt",
            html: '<div id="__nuxt"></div><script type="application/json" id="__NUXT_DATA__">[]</script>',
            globals: { __NUXT__: {} },
            expected: {
                name: "Nuxt",
                version: null,
                evidence: ["window.__NUXT__", "#__nuxt", "script#__NUXT_DATA__"],
            },
        },
        {
            page: "Vue 2 rendered on the server",
            html: '<div id="app" data-server-rendered="true"></div>',
            globals: { Vue: { version: "2.7.16" } },
            expected: {
                name: "Vue",
                version: "2.7.16",
                evidence: ["window.Vue.version", "[data-server-rendered]"],
            },
        },
        {
            page: "SvelteKit",
            html: '<body data-sveltekit-preload-data="hover"><link rel="modulepreload" href="/_app/immutable/entry/start.js"></body>',
            globals: {},
            expected: {
                name: "SvelteKit",
                version: null,
                evidence: ["[data-sveltekit-preload-data]", 'link[href*="/_app/immutable/"]'],
            },
        },
        {
            page: "Svelte",
            html: '<h1 class="title svelte-1x2y3z">Hi</h1>',
            globals: { __svelte: { v: new Set(["5.16.0"]) } },
            expected: {
                name: "Svelte",
                version: "5.16.0",
                evidence: ["window.__svelte", '[class*="svelte-"]'],
            },
        },
        {
            page: "Angular",
            html: '<app-root ng-version="19.0.5"></app-root>',
            globals: {},
            expected: { name: "Angular", version: "19.0.5", evidence: ["[ng-version]"] },
        },
        {
            page: "WordPress from its asset paths",
            html: '<link rel="stylesheet" href="/wp-content/themes/x/style.css"><script src="/wp-includes/js/jquery.js"></script>',
            globals: {},
            expected: {
                name: "WordPress",
                version: null,
                evidence: ['link[href*="/wp-content/"]', 'script[src*="/wp-includes/"]'],
            },
        },
    ])("recognises $page", ({ html, globals, expected }) => {
        expect(inspectPage(page(html), globals).technologies).toEqual([expected]);
    });

    it("reads the WordPress version from the generator tag", () => {
        expect(inspectPage(page(ARTICLE), {}).technologies).toContainEqual({
            name: "WordPress",
            version: "6.7.1",
            evidence: ['meta[name="generator"]', 'link[rel="https://api.w.org/"]'],
        });
    });

    it("finds the WordPress version when a plugin adds its own generator tag first", () => {
        const doc = page(`
            <meta name="generator" content="Site Kit by Google 1.140.0">
            <meta name="generator" content="WordPress 6.7.1">`);
        const report = inspectPage(doc, {});
        expect(report.metadata.generator).toBe("Site Kit by Google 1.140.0");
        expect(report.technologies).toEqual([
            { name: "WordPress", version: "6.7.1", evidence: ['meta[name="generator"]'] },
        ]);
    });

    it("recognises React from the properties it sets on its root element", () => {
        const doc = page('<div id="root"><main></main></div>');
        Object.assign(doc.getElementById("root") as object, { __reactContainer$x7f3: {} });
        expect(inspectPage(doc, {}).technologies).toEqual([
            { name: "React", version: null, evidence: ["__reactContainer$ property"] },
        ]);
    });

    it("recognises Vue 3 and its version from the app on the mount element", () => {
        const doc = page('<main><div id="app" data-v-app=""></div></main>');
        Object.assign(doc.getElementById("app") as object, { __vue_app__: { version: "3.5.13" } });
        expect(inspectPage(doc, {}).technologies).toEqual([
            { name: "Vue", version: "3.5.13", evidence: ["[data-v-app]", "__vue_app__ property"] },
        ]);
    });

    it("finds a Vue 3 app that was hydrated without the data-v-app attribute", () => {
        const doc = page('<div id="app"></div>');
        Object.assign(doc.getElementById("app") as object, { __vue_app__: { version: "3.5.13" } });
        expect(inspectPage(doc, {}).technologies).toEqual([
            { name: "Vue", version: "3.5.13", evidence: ["__vue_app__ property"] },
        ]);
    });

    it("ignores a version that is not a string or number", () => {
        const { technologies } = inspectPage(page(""), { React: { version: { major: 19 } } });
        expect(technologies).toEqual([
            { name: "React", version: null, evidence: ["window.React.version"] },
        ]);
    });

    it("does not take elements that the browser exposes by id for framework globals", () => {
        const doc = page('<a id="next" href="?page=2">Next</a><p id="ng">Angular?</p>');
        const named = { next: doc.getElementById("next"), ng: doc.getElementById("ng") };
        expect(inspectPage(doc, named).technologies).toEqual([]);
    });

    it("finds nothing on a page without known markers", () => {
        const doc = page('<div id="root" class="svelte"><p>Plain HTML</p></div>');
        expect(inspectPage(doc, { app: {} }).technologies).toEqual([]);
    });
});

describe("inspectPage colors", () => {
    it("counts the text and background colors of rendered elements, most used first", () => {
        const doc = page(`<!doctype html>
            <html><head><style>
                body { color: rgb(17, 24, 39); background-color: rgb(255, 255, 255); }
                .card { background-color: rgb(243, 244, 246); }
                .muted { color: rgba(17, 24, 39, 0.6); }
            </style></head><body>
                <h1>Pricing</h1>
                <div class="card"><p>Basic</p><p class="muted">For one person</p></div>
                <div class="card"><p>Team</p></div>
                <div style="display: none"><p style="color: rgb(255, 0, 0)">Hidden</p></div>
                <p style="visibility: hidden; color: rgb(0, 128, 0)">Invisible</p>
                <script>const ignored = "rgb(0, 0, 255)";</script>
            </body></html>`);
        expect(inspectPage(doc, {}).colors).toEqual([
            { value: "#111827", text: 3, background: 0 },
            { value: "#f3f4f6", text: 0, background: 2 },
            { value: "#ffffff", text: 0, background: 1 },
            { value: "#11182799", text: 1, background: 0 },
        ]);
    });

    it("counts a background set on the root element, and skips collapsed elements", () => {
        const doc = page(`<!doctype html>
            <html style="background-color: rgb(13, 17, 23)"><body>
                <p style="color: rgb(230, 237, 243)">Dark mode</p>
                <p style="visibility: collapse; color: rgb(255, 0, 0)">Collapsed</p>
            </body></html>`);
        expect(inspectPage(doc, {}).colors).toEqual([
            { value: "#0d1117", text: 0, background: 1 },
            { value: "#e6edf3", text: 1, background: 0 },
        ]);
    });

    it("keeps colors outside sRGB as the browser reports them, and skips transparent ones", () => {
        const doc = page("<p>Wide gamut</p>");
        const getComputedStyle = (element: Element) => ({
            display: "block",
            visibility: "visible",
            color: "oklch(0.7 0.15 250)",
            backgroundColor:
                element.tagName === "BODY" ? "rgba(0, 0, 0, 0)" : "oklab(0.98 0 0 / 0)",
        });
        Object.assign(doc.defaultView as object, { getComputedStyle });
        expect(inspectPage(doc, {}).colors).toEqual([
            { value: "oklch(0.7 0.15 250)", text: 1, background: 0 },
        ]);
    });

    it("lists only the 12 most used colors", () => {
        const shades = Array.from({ length: 14 }, (_, red) => red);
        const doc = page(
            [...shades, 13]
                .map((red) => `<p style="color: rgb(${red}, 0, 0)">Shade ${red}</p>`)
                .join(""),
        );
        const { colors } = inspectPage(doc, {});
        expect(colors).toHaveLength(12);
        expect(colors[0]).toEqual({ value: "#0d0000", text: 2, background: 0 });
    });
});

describe("inspectPage fonts", () => {
    it("counts the font stacks of rendered text, most used first", () => {
        const doc = page(`<!doctype html>
            <html><head><style>
                body { font-family: Inter, system-ui, sans-serif; }
                h1, h2 { font-family: "Playfair Display", serif; }
                code { font-family: ui-monospace, monospace; }
            </style></head><body>
                <h1>Install</h1>
                <p>Run <code>npm ci</code> first.</p>
                <h2>Build</h2>
                <p>Then build.</p>
                <p>And test.</p>
                <div style="display: none"><p style="font-family: Comic Sans MS">Hidden</p></div>
            </body></html>`);
        expect(inspectPage(doc, {}).fonts).toEqual([
            { family: "Inter, system-ui, sans-serif", elements: 3 },
            { family: '"Playfair Display", serif', elements: 2 },
            { family: "ui-monospace, monospace", elements: 1 },
        ]);
    });

    it("lists each web font the page has loaded once, without quotes", () => {
        const doc = page("<p>Text</p>");
        Object.defineProperty(doc, "fonts", {
            value: [
                { family: '"Inter"', status: "loaded" },
                { family: "Inter", status: "loaded" },
                { family: "Playfair Display", status: "unloaded" },
                { family: "'Fira Code'", status: "loaded" },
            ],
        });
        expect(inspectPage(doc, {}).webFonts).toEqual(["Inter", "Fira Code"]);
    });
});

describe("inspectPage on unusual pages", () => {
    it("reads an Atom feed, whose links are not HTML links", () => {
        const window = new Window({ url: "https://example.com/feed.atom" });
        const feed = new window.DOMParser().parseFromString(
            `<feed xmlns="http://www.w3.org/2005/Atom">
                <title>Example</title>
                <link href="https://example.com/" rel="alternate"/>
            </feed>`,
            "application/xml",
        ) as unknown as Document;
        const report = inspectPage(feed, {});
        expect(report.metadata).toMatchObject({ canonical: null, lang: null });
        expect(report.technologies).toEqual([]);
    });

    it("reads a document without a root element", () => {
        const doc = page("<p>Gone</p>");
        doc.documentElement.remove();
        expect(inspectPage(doc, {}).metadata).toMatchObject({ title: null, lang: null });
    });

    it("treats page globals that throw when read as absent", () => {
        const hostile = {
            get next() {
                throw new Error("Blocked a frame from accessing a cross-origin frame.");
            },
            React: {
                get version() {
                    throw new Error("Not today");
                },
            },
        };
        expect(inspectPage(page(ARTICLE), hostile).technologies.map(({ name }) => name)).toEqual([
            "Next.js",
            "WordPress",
        ]);
    });

    it("returns a report that survives JSON serialization, as Chrome requires", () => {
        const globals = { next: { version: "15.1.0" }, __svelte: { v: new Set(["5.16.0"]) } };
        const report = inspectPage(page(ARTICLE), globals);
        expect(report.technologies.length).toBeGreaterThan(0);
        expect(JSON.parse(JSON.stringify(report))).toStrictEqual(report);
    });
});
