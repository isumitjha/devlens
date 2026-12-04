// @vitest-environment happy-dom
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { PageReport } from "./inspect";
import { toMarkdown } from "./markdown";
import { renderError, renderReport } from "./render";

const REPORT: PageReport = {
    url: "https://example.com/blog/post?id=7",
    metadata: {
        title: "Release notes",
        description: null,
        canonical: "https://example.com/blog/post",
        lang: "en",
        robots: null,
        generator: null,
        openGraph: [{ name: "og:title", content: "Release notes" }],
        twitter: [],
    },
    technologies: [
        { name: "Next.js", version: "15.1.0", evidence: ["window.next.version", "#__next"] },
        { name: "React", version: null, evidence: ["__reactContainer$ property"] },
    ],
    colors: [
        { value: "#111827", text: 42, background: 0 },
        { value: "#f3f4f6", text: 0, background: 3 },
        { value: "oklch(0.7 0.15 250)", text: 2, background: 1 },
    ],
    fonts: [
        { family: "Inter, system-ui, sans-serif", elements: 40 },
        { family: "ui-monospace, monospace", elements: 1 },
    ],
    webFonts: ["Inter"],
};

const text = (selector: string) =>
    [...document.querySelectorAll(selector)].map((element) => element.textContent);

function show(report: PageReport, copy = vi.fn().mockResolvedValue(undefined)) {
    document.body.replaceChildren(...renderReport(report, copy));
    return copy;
}

beforeEach(() => document.body.replaceChildren());

describe("renderReport", () => {
    it("names the page's host and lists every field, marking the ones the page does not set", () => {
        show(REPORT);
        expect(text("h1")).toEqual(["example.com"]);
        expect(text("h2")).toEqual([
            "Page",
            "Open Graph",
            "Twitter card",
            "Technology hints",
            "Colors",
            "Fonts",
        ]);
        expect(text("section:first-of-type dt")).toEqual([
            "Title",
            "Description",
            "Canonical URL",
            "Language",
            "Robots",
            "Generator",
        ]);
        expect(text("section:first-of-type dd")).toEqual([
            "Release notes",
            "Not set",
            "https://example.com/blog/post",
            "en",
            "Not set",
            "Not set",
        ]);
        expect(text("section:nth-of-type(2) dt, section:nth-of-type(2) dd")).toEqual([
            "og:title",
            "Release notes",
        ]);
        expect(text("section:nth-of-type(3) p")).toEqual(["No Twitter card tags."]);
    });

    it("lists technology hints with their version and the markers that matched", () => {
        show(REPORT);
        expect(text(".technologies li")).toEqual([
            "Next.js 15.1.0window.next.version, #__next",
            "React__reactContainer$ property",
        ]);
        expect(text(".technologies code")).toEqual([
            "window.next.version",
            "#__next",
            "__reactContainer$ property",
        ]);
    });

    it("says so when no technology was recognised", () => {
        show({ ...REPORT, technologies: [] });
        expect(text("section:nth-of-type(4) p")[0]).toBe(
            "No markers of a known framework or CMS found.",
        );
    });

    it("shows each color with a swatch and how many elements use it", () => {
        show(REPORT);
        expect(text(".color")).toEqual([
            "#11182742 as text",
            "#f3f4f63 as background",
            "oklch(0.7 0.15 250)2 as text, 1 as background",
        ]);
        const swatch = document.querySelector(".swatch") as HTMLElement;
        expect(swatch.style.backgroundColor).toBe("#111827");
    });

    it("says so when the page has no visible colors", () => {
        show({ ...REPORT, colors: [] });
        expect(text("section:nth-of-type(5) p")).toEqual(["No visible text or background colors."]);
    });

    it("lists font stacks with how many elements use them, and the loaded web fonts", () => {
        show(REPORT);
        expect(text(".font")).toEqual([
            "Inter, system-ui, sans-serif40 elements",
            "ui-monospace, monospace1 element",
        ]);
        expect(text("section:nth-of-type(6) p")).toEqual([
            "Loaded web fonts: Inter",
            "Each element uses the first family in its stack that is loaded or installed on this computer.",
        ]);
    });

    it("says so when the page has no text or loaded no web fonts", () => {
        show({ ...REPORT, fonts: [], webFonts: [] });
        expect(text("section:nth-of-type(6) p.missing")).toEqual([
            "No visible text.",
            "No web fonts loaded.",
        ]);
    });

    it("shows page content as text, never as markup", () => {
        const html = '<img src="x" onerror="alert(1)"><b>bold</b>';
        show({ ...REPORT, metadata: { ...REPORT.metadata, title: html } });
        expect(document.querySelector("img, b")).toBeNull();
        expect(text("dd")[0]).toBe(html);
    });

    it("copies the whole report as formatted JSON", async () => {
        const copy = show(REPORT);
        const button = document.querySelector("button") as HTMLButtonElement;
        expect(button.textContent).toBe("Copy as JSON");
        button.click();
        expect(copy).toHaveBeenCalledWith(JSON.stringify(REPORT, null, 2));
        await vi.waitFor(() => expect(button.textContent).toBe("Copied"));
        expect(text('[role="status"]')).toEqual(["Copy as JSON: copied", ""]);
    });

    it("copies the report as Markdown", async () => {
        const copy = show(REPORT);
        const button = document.querySelectorAll("button")[1] as HTMLButtonElement;
        expect(button.textContent).toBe("Copy as Markdown");
        button.click();
        expect(copy).toHaveBeenCalledWith(toMarkdown(REPORT));
        await vi.waitFor(() => expect(button.textContent).toBe("Copied"));
    });

    it("says when copying fails", async () => {
        show(REPORT, vi.fn().mockRejectedValue(new Error("Document is not focused")));
        const button = document.querySelector("button") as HTMLButtonElement;
        button.click();
        await vi.waitFor(() => expect(button.textContent).toBe("Copy failed"));
    });
});

describe("renderError", () => {
    it("explains which pages cannot be read and shows the browser's message", () => {
        document.body.replaceChildren(...renderError(new Error("Cannot access a chrome:// URL")));
        expect(text("h1")).toEqual(["devlens cannot read this page"]);
        expect(text(".detail")).toEqual(["Cannot access a chrome:// URL"]);
    });
});
