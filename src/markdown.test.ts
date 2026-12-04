import { describe, expect, it } from "vitest";
import type { PageReport } from "./inspect";
import { toMarkdown } from "./markdown";

const REPORT: PageReport = {
    url: "https://example.com/blog/post?id=7",
    metadata: {
        title: "Release notes",
        description: null,
        canonical: "https://example.com/blog/post",
        lang: "en",
        robots: null,
        generator: null,
        openGraph: [
            { name: "og:title", content: "Release notes" },
            { name: "og:image", content: "https://example.com/cover.png" },
        ],
        twitter: [],
    },
    technologies: [
        { name: "Next.js", version: "15.1.0", evidence: ["window.next.version", "#__next"] },
        { name: "React", version: null, evidence: ["__reactContainer$ property"] },
    ],
    colors: [
        { value: "#111827", text: 42, background: 0 },
        { value: "oklch(0.7 0.15 250)", text: 2, background: 1 },
    ],
    fonts: [
        { family: "Inter, system-ui, sans-serif", elements: 40 },
        { family: "ui-monospace, monospace", elements: 1 },
    ],
    webFonts: ["Inter"],
};

const EMPTY: PageReport = {
    url: "https://example.com/",
    metadata: {
        title: null,
        description: null,
        canonical: null,
        lang: null,
        robots: null,
        generator: null,
        openGraph: [],
        twitter: [],
    },
    technologies: [],
    colors: [],
    fonts: [],
    webFonts: [],
};

describe("toMarkdown", () => {
    it("writes every section of the report, with page content in code spans", () => {
        const markdown = toMarkdown(REPORT);
        expect(markdown).toBe(`## devlens report for \`https://example.com/blog/post?id=7\`

### Page

- Title: \`Release notes\`
- Description: not set
- Canonical URL: \`https://example.com/blog/post\`
- Language: \`en\`
- Robots: not set
- Generator: not set

### Open Graph

- \`og:title\`: \`Release notes\`
- \`og:image\`: \`https://example.com/cover.png\`

### Twitter card

No Twitter card tags.

### Technology hints

- \`Next.js\` \`15.1.0\`: \`window.next.version\`, \`#__next\`
- \`React\`: \`__reactContainer$ property\`

Guessed from markers in the page, so a hint can be wrong and a framework can be missed.

### Colors

- \`#111827\`: 42 as text
- \`oklch(0.7 0.15 250)\`: 2 as text, 1 as background

### Fonts

- \`Inter, system-ui, sans-serif\`: 40 elements
- \`ui-monospace, monospace\`: 1 element

Loaded web fonts: \`Inter\`
`);
    });

    it("says when a section is empty", () => {
        const markdown = toMarkdown(EMPTY);
        for (const line of [
            "- Title: not set",
            "No Open Graph tags.",
            "No Twitter card tags.",
            "No markers of a known framework or CMS found.",
            "No visible text or background colors.",
            "No visible text.",
            "No web fonts loaded.",
        ]) {
            expect(markdown).toContain(`\n${line}\n`);
        }
    });

    it("keeps page content from turning into Markdown or HTML", () => {
        const title =
            "`npm ci` <img src=x onerror=alert(1)>\n# Heading\u001b[2J [link](https://example.org)";
        const markdown = toMarkdown({ ...EMPTY, metadata: { ...EMPTY.metadata, title } });
        expect(markdown).toContain(
            "- Title: `` `npm ci` <img src=x onerror=alert(1)> # Heading [2J [link](https://example.org) ``\n",
        );
    });

    it("treats technology names and counts as page content, since the page can change them", () => {
        const markdown = toMarkdown({
            ...EMPTY,
            technologies: [
                { name: "[Update](https://example.org)", version: null, evidence: ["#app"] },
            ],
            fonts: [{ family: "serif", elements: "<img src=x>" as unknown as number }],
        });
        expect(markdown).toContain("- `[Update](https://example.org)`: `#app`\n");
        expect(markdown).toContain("- `serif`: NaN elements\n");
    });

    it("fences values with a longer run of backticks than they contain", () => {
        const tags = [
            { name: "og:title", content: "a ``` b" },
            { name: "og:description", content: "  " },
        ];
        const markdown = toMarkdown({ ...EMPTY, metadata: { ...EMPTY.metadata, openGraph: tags } });
        expect(markdown).toContain("- `og:title`: ````a ``` b````\n- `og:description`: (empty)\n");
    });
});
