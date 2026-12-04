import type { Color, FontStack, PageReport, Tag, Technology } from "./inspect";

/**
 * A code span that shows `value` as written, on one line and without control characters. The page
 * can change any value in the report, technology names and counts included, so each one goes
 * through here or `Number()`: a pasted report cannot gain links, images, HTML or broken formatting.
 */
function code(value: string) {
    const text = value.replace(/[\s\p{Cc}]+/gu, " ").trim();
    if (!text) return "(empty)";
    const longest = Math.max(0, ...(text.match(/`+/g) ?? []).map((run) => run.length));
    const fence = "`".repeat(longest + 1);
    const padding = text.startsWith("`") || text.endsWith("`") ? " " : "";
    return `${fence}${padding}${text}${padding}${fence}`;
}

function list(items: string[], empty = "") {
    return items.length > 0 ? items.map((item) => `- ${item}`).join("\n") : empty;
}

const field = ([label, value]: [string, string | null]) =>
    `${label}: ${value ? code(value) : "not set"}`;

const tag = ({ name, content }: Tag) => `${code(name)}: ${code(content)}`;

const technology = ({ name, version, evidence }: Technology) =>
    `${code(name)}${version ? ` ${code(version)}` : ""}: ${evidence.map(code).join(", ")}`;

const color = ({ value, text, background }: Color) => {
    const uses = [
        text > 0 ? `${Number(text)} as text` : null,
        background > 0 ? `${Number(background)} as background` : null,
    ];
    return `${code(value)}: ${uses.filter((use) => use !== null).join(", ")}`;
};

const font = ({ family, elements }: FontStack) =>
    `${code(family)}: ${Number(elements)} ${elements === 1 ? "element" : "elements"}`;

/** The report as Markdown. Headings start at level 2 so that it fits into an issue or a comment. */
export function toMarkdown(report: PageReport): string {
    const { metadata } = report;
    const page: [string, string | null][] = [
        ["Title", metadata.title],
        ["Description", metadata.description],
        ["Canonical URL", metadata.canonical],
        ["Language", metadata.lang],
        ["Robots", metadata.robots],
        ["Generator", metadata.generator],
    ];
    const sections = [
        `## devlens report for ${code(report.url)}`,
        "### Page",
        list(page.map(field)),
        "### Open Graph",
        list(metadata.openGraph.map(tag), "No Open Graph tags."),
        "### Twitter card",
        list(metadata.twitter.map(tag), "No Twitter card tags."),
        "### Technology hints",
        list(report.technologies.map(technology), "No markers of a known framework or CMS found."),
        "Guessed from markers in the page, so a hint can be wrong and a framework can be missed.",
        "### Colors",
        list(report.colors.map(color), "No visible text or background colors."),
        "### Fonts",
        list(report.fonts.map(font), "No visible text."),
        report.webFonts.length > 0
            ? `Loaded web fonts: ${report.webFonts.map(code).join(", ")}`
            : "No web fonts loaded.",
    ];
    return `${sections.join("\n\n")}\n`;
}
