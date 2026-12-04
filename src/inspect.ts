export type Tag = { name: string; content: string };

export type Metadata = {
    title: string | null;
    description: string | null;
    canonical: string | null;
    lang: string | null;
    robots: string | null;
    generator: string | null;
    openGraph: Tag[];
    twitter: Tag[];
};

export type Technology = {
    name: string;
    version: string | null;
    /** The markers that matched, as CSS selectors, `window.` globals or DOM properties. */
    evidence: string[];
};

export type Color = {
    /** Hex for sRGB colors, otherwise the value the browser computed, such as `oklch(…)`. */
    value: string;
    /** How many visible elements use the color for their own text, and for their background. */
    text: number;
    background: number;
};

export type FontStack = {
    /** The computed `font-family`, such as `Inter, system-ui, sans-serif`. */
    family: string;
    /** How many visible elements with text of their own use it. */
    elements: number;
};

export type PageReport = {
    url: string;
    metadata: Metadata;
    technologies: Technology[];
    colors: Color[];
    fonts: FontStack[];
    /** Families declared with `@font-face` that the browser has loaded. */
    webFonts: string[];
};

/**
 * Reads the report for the page it runs in.
 *
 * The popup hands this function to `scripting.executeScript`, which sends only its source text
 * to the page. It must not use anything defined outside its own body: no imports, module
 * constants or helpers, only browser globals. `inspect.test.ts` runs it on its own to check.
 */
export function inspectPage(doc: Document = document, win: object = window): PageReport {
    const tags: Tag[] = [];
    for (const meta of doc.querySelectorAll("meta[content]")) {
        const content = (meta.getAttribute("content") ?? "").trim();
        // A tag can carry both, as in <meta name="description" property="og:description">.
        const names = ["property", "name"].map((key) =>
            meta.getAttribute(key)?.trim().toLowerCase(),
        );
        for (const name of new Set(names)) {
            if (name) tags.push({ name, content });
        }
    }
    const first = (name: string) => tags.find((tag) => tag.name === name)?.content || null;
    // Selectors match elements of any namespace, so in an RSS or Atom feed these are not HTML links.
    const canonical = [...doc.querySelectorAll<HTMLLinkElement>("link[rel][href]")].find((link) =>
        (link.getAttribute("rel") ?? "").toLowerCase().split(/\s+/).includes("canonical"),
    );
    const metadata: Metadata = {
        title: doc.title || null,
        description: first("description"),
        canonical: canonical?.href ?? null,
        lang: doc.documentElement?.getAttribute("lang")?.trim() || null,
        robots: first("robots"),
        generator: first("generator"),
        openGraph: tags.filter((tag) => tag.name.startsWith("og:")),
        twitter: tags.filter((tag) => tag.name.startsWith("twitter:")),
    };

    // Reads a property path on a page object. The page controls these, and a getter or a
    // cross-origin frame named like a global can throw; that only means the marker is absent.
    const get = (object: unknown, path: string) => {
        try {
            return path
                .split(".")
                .reduce<unknown>(
                    (value, key) => (value as Record<string, unknown> | null | undefined)?.[key],
                    object,
                );
        } catch {
            return undefined;
        }
    };
    const text = (value: unknown) =>
        typeof value === "string" || typeof value === "number" ? String(value) : null;
    // Globals are checked by a property the framework sets, not by name alone: the browser also
    // exposes elements by their id, so a page with id="next" has a window.next.
    const markers = (selectors: string[], globals: string[] = []) => [
        ...globals.filter((path) => get(win, path) != null).map((path) => `window.${path}`),
        ...selectors.filter((selector) => doc.querySelector(selector)),
    ];
    // Frameworks keep their state in properties on the elements they render into. Only the page's
    // own JavaScript can see them, which is why the popup runs this function in the page's world.
    const roots = [
        doc,
        doc.documentElement,
        doc.body,
        ...(doc.body?.children ?? []),
        doc.querySelector("[data-v-app]"),
    ];
    const properties = (pattern: RegExp) => {
        const keys = roots.flatMap((node) => (node ? Object.keys(node) : []));
        const matched = keys.filter((key) => pattern.test(key));
        return [...new Set(matched.map((key) => `${key.replace(/\$.*/, "$")} property`))];
    };
    const vueApp = roots.map((node) => get(node, "__vue_app__")).find(Boolean);
    const svelte = get(win, "__svelte.v");
    // Plugins add generator tags of their own, so WordPress's is not always the first.
    const wordpress = tags.find(
        (tag) => tag.name === "generator" && /^WordPress\b/i.test(tag.content),
    );

    const candidates: Technology[] = [
        {
            name: "Next.js",
            version: text(get(win, "next.version")),
            evidence: markers(
                ["#__next", "script#__NEXT_DATA__", 'script[src*="/_next/"]'],
                ["next.version", "__next_f"],
            ),
        },
        {
            name: "React",
            version: text(get(win, "React.version")),
            evidence: [
                ...markers(["[data-reactroot]"], ["React.version"]),
                ...properties(/^(__reactContainer\$|__reactFiber\$|_reactRootContainer$)/),
            ],
        },
        {
            name: "Nuxt",
            version: null,
            evidence: markers(
                ["#__nuxt", "script#__NUXT_DATA__", 'script[src*="/_nuxt/"]'],
                ["__NUXT__", "$nuxt"],
            ),
        },
        {
            name: "Vue",
            version: text(get(vueApp, "version") ?? get(win, "Vue.version")),
            evidence: [
                ...markers(["[data-v-app]", "[data-server-rendered]"], ["Vue.version"]),
                ...properties(/^__vue(_app)?__$/),
            ],
        },
        {
            name: "SvelteKit",
            version: null,
            evidence: markers(["[data-sveltekit-preload-data]", 'link[href*="/_app/immutable/"]']),
        },
        {
            name: "Svelte",
            version: svelte instanceof Set ? [...svelte].join(", ") : null,
            evidence: markers(['[class*="svelte-"]'], ["__svelte"]),
        },
        {
            name: "Angular",
            version: doc.querySelector("[ng-version]")?.getAttribute("ng-version") ?? null,
            evidence: markers(["[ng-version]"], ["ng.getComponent"]),
        },
        {
            name: "WordPress",
            version: /^WordPress ([\d.]+)/i.exec(wordpress?.content ?? "")?.[1] ?? null,
            evidence: [
                ...(wordpress ? ['meta[name="generator"]'] : []),
                ...markers([
                    'link[rel="https://api.w.org/"]',
                    'link[href*="/wp-content/"]',
                    'script[src*="/wp-content/"]',
                    'script[src*="/wp-includes/"]',
                ]),
            ],
        },
    ];

    // The computed style of every element that is rendered, and whether it has text of its own.
    // Elements inside display: none are skipped; hidden or collapsed ones are not counted.
    const styles: { style: CSSStyleDeclaration; text: boolean }[] = [];
    const visit = (element: Element) => {
        const style = doc.defaultView?.getComputedStyle(element);
        if (!style || style.display === "none") return;
        if (!["hidden", "collapse"].includes(style.visibility)) {
            const text = [...element.childNodes].some(
                (node) => node.nodeType === node.TEXT_NODE && node.textContent?.trim(),
            );
            styles.push({ style, text });
        }
        for (const child of element.children) visit(child);
    };
    // From the root element, because pages often set their background there and not on the body.
    if (doc.body) visit(doc.documentElement);

    const palette = new Map<string, Color>();
    const hex = (channels: number[]) =>
        `#${channels.map((channel) => Math.round(channel).toString(16).padStart(2, "0")).join("")}`;
    const use = (color: string, role: "text" | "background") => {
        // Browsers compute sRGB colors as rgb() or rgba(); other color spaces keep their syntax.
        const rgb = /^rgba?\(([\d.]+), ([\d.]+), ([\d.]+)(?:, ([\d.]+))?\)$/.exec(color);
        const channels = rgb ? rgb.slice(1).filter(Boolean).map(Number) : [];
        const alpha = channels[3] ?? 1;
        if (!color || color === "transparent" || alpha === 0 || color.endsWith(" / 0)")) return;
        const value = rgb
            ? hex(alpha < 1 ? [...channels.slice(0, 3), alpha * 255] : channels)
            : color;
        const entry = palette.get(value) ?? { value, text: 0, background: 0 };
        entry[role] += 1;
        palette.set(value, entry);
    };
    const stacks = new Map<string, number>();
    for (const { style, text } of styles) {
        if (text) use(style.color, "text");
        use(style.backgroundColor, "background");
        if (text && style.fontFamily) {
            stacks.set(style.fontFamily, (stacks.get(style.fontFamily) ?? 0) + 1);
        }
    }
    const uses = (color: Color) => color.text + color.background;
    // Which family of a stack the browser renders also depends on the fonts installed on the
    // computer, so the report lists the stacks and the loaded web fonts side by side.
    const webFonts = [...(doc.fonts ?? [])]
        .filter((font) => font.status === "loaded")
        .map((font) => font.family.replace(/^["']|["']$/g, ""));

    return {
        url: doc.URL,
        metadata,
        technologies: candidates.filter((candidate) => candidate.evidence.length > 0),
        colors: [...palette.values()].sort((a, b) => uses(b) - uses(a)).slice(0, 12),
        fonts: [...stacks]
            .map(([family, elements]) => ({ family, elements }))
            .sort((a, b) => b.elements - a.elements),
        webFonts: [...new Set(webFonts)],
    };
}
