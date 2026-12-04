import type { Color, FontStack, PageReport, Tag, Technology } from "./inspect";
import { toMarkdown } from "./markdown";

type Child = Node | string | null;

/** Builds an element. Strings become text nodes, so page content can never turn into markup. */
function h<K extends keyof HTMLElementTagNameMap>(
    tag: K,
    className: string | null,
    ...children: Child[]
): HTMLElementTagNameMap[K] {
    const element = document.createElement(tag);
    if (className) element.className = className;
    element.append(...children.filter((child) => child !== null));
    return element;
}

function section(title: string, ...content: Child[]) {
    return h("section", null, h("h2", null, title), ...content);
}

function fields(rows: [label: string, value: string | null][]) {
    return h(
        "dl",
        null,
        ...rows.flatMap(([label, value]) => [
            h("dt", null, label),
            value ? h("dd", null, value) : h("dd", "missing", "Not set"),
        ]),
    );
}

function tagList(tags: Tag[], empty: string) {
    return tags.length > 0
        ? fields(tags.map((tag) => [tag.name, tag.content]))
        : h("p", "missing", empty);
}

function technologyList(technologies: Technology[]) {
    if (technologies.length === 0) {
        return h("p", "missing", "No markers of a known framework or CMS found.");
    }
    return h(
        "ul",
        "technologies",
        ...technologies.map((technology) =>
            h(
                "li",
                null,
                h("strong", null, technology.name),
                technology.version && ` ${technology.version}`,
                h(
                    "span",
                    "evidence",
                    ...technology.evidence.flatMap((marker, index) => [
                        index > 0 ? ", " : null,
                        h("code", null, marker),
                    ]),
                ),
            ),
        ),
    );
}

function colorList(colors: Color[]) {
    if (colors.length === 0) return h("p", "missing", "No visible text or background colors.");
    return h(
        "ul",
        "colors",
        ...colors.map((color) => {
            const swatch = h("span", "swatch");
            // Setting a style property from script is allowed by the popup's style-src 'self';
            // the policy only blocks style attributes and elements in markup.
            swatch.style.backgroundColor = color.value;
            const uses = [
                color.text > 0 ? `${color.text} as text` : null,
                color.background > 0 ? `${color.background} as background` : null,
            ];
            return h(
                "li",
                "color",
                swatch,
                h("code", null, color.value),
                h("span", "uses", uses.filter((use) => use !== null).join(", ")),
            );
        }),
    );
}

function fontList(fonts: FontStack[]) {
    if (fonts.length === 0) return h("p", "missing", "No visible text.");
    return h(
        "ul",
        "fonts",
        ...fonts.map((font) =>
            h(
                "li",
                "font",
                h("code", null, font.family),
                h(
                    "span",
                    "uses",
                    `${font.elements} ${font.elements === 1 ? "element" : "elements"}`,
                ),
            ),
        ),
    );
}

function copyButton(label: string, text: () => string, copy: (text: string) => Promise<void>) {
    const button = h("button", "button", label);
    button.type = "button";
    const status = h("span", "visually-hidden");
    status.setAttribute("role", "status");
    let timer: ReturnType<typeof setTimeout> | undefined;
    const show = (message: string, announcement: string) => {
        button.textContent = message;
        status.textContent = announcement;
        clearTimeout(timer);
        timer = setTimeout(() => {
            button.textContent = label;
            status.textContent = "";
        }, 2000);
    };
    button.addEventListener("click", () =>
        copy(text()).then(
            () => show("Copied", `${label}: copied`),
            () => show("Copy failed", `${label}: copy failed`),
        ),
    );
    return [button, status];
}

export function renderReport(report: PageReport, copy: (text: string) => Promise<void>): Node[] {
    const { metadata } = report;
    return [
        h(
            "header",
            "report-header",
            h("h1", null, new URL(report.url).host || report.url),
            h(
                "div",
                "actions",
                ...copyButton("Copy as JSON", () => JSON.stringify(report, null, 2), copy),
                ...copyButton("Copy as Markdown", () => toMarkdown(report), copy),
            ),
        ),
        section(
            "Page",
            fields([
                ["Title", metadata.title],
                ["Description", metadata.description],
                ["Canonical URL", metadata.canonical],
                ["Language", metadata.lang],
                ["Robots", metadata.robots],
                ["Generator", metadata.generator],
            ]),
        ),
        section("Open Graph", tagList(metadata.openGraph, "No Open Graph tags.")),
        section("Twitter card", tagList(metadata.twitter, "No Twitter card tags.")),
        section(
            "Technology hints",
            technologyList(report.technologies),
            h(
                "p",
                "note",
                "Guessed from markers in the page, so a hint can be wrong and a framework can be missed.",
            ),
        ),
        section("Colors", colorList(report.colors)),
        section(
            "Fonts",
            fontList(report.fonts),
            report.webFonts.length > 0
                ? h("p", null, `Loaded web fonts: ${report.webFonts.join(", ")}`)
                : h("p", "missing", "No web fonts loaded."),
            h(
                "p",
                "note",
                "Each element uses the first family in its stack that is loaded or installed on this computer.",
            ),
        ),
    ];
}

export function renderError(error: unknown): Node[] {
    return [
        h("h1", null, "devlens cannot read this page"),
        h(
            "p",
            null,
            "Browsers do not let extensions run on their own pages, such as settings, new tabs and extension stores, or in some built-in viewers. To inspect local files in Chrome, turn on Allow access to file URLs on the extension's details page.",
        ),
        h("p", "detail", error instanceof Error ? error.message : String(error)),
    ];
}
