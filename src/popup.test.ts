// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from "vitest";
import type { PageReport } from "./inspect";

const REPORT: PageReport = {
    url: "https://example.com/",
    metadata: {
        title: "Example",
        description: null,
        canonical: null,
        lang: "en",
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

/** Opens the popup against a fake extension API whose executeScript gives `injection`. */
async function open(injection: () => Promise<unknown>) {
    const executeScript = vi.fn(injection);
    vi.stubGlobal("chrome", {
        tabs: { query: async () => [{ id: 7 }] },
        scripting: { executeScript },
    });
    document.body.replaceChildren(document.createElement("main"));
    vi.resetModules();
    await import("./popup");
    await vi.waitFor(() => expect(document.querySelector("h1")).not.toBeNull());
    return executeScript;
}

const text = (selector: string) => document.querySelector(selector)?.textContent;

afterEach(() => vi.unstubAllGlobals());

describe("the popup", () => {
    it("runs the inspector once, in the active tab's own world, and shows the report", async () => {
        const executeScript = await open(async () => [{ frameId: 0, result: REPORT }]);
        expect(executeScript).toHaveBeenCalledTimes(1);
        expect(executeScript).toHaveBeenCalledWith({
            target: { tabId: 7 },
            world: "MAIN",
            func: expect.objectContaining({ name: "inspectPage" }),
        });
        expect(text("h1")).toBe("example.com");
    });

    it("explains when the browser does not let it run on the page", async () => {
        await open(async () => {
            throw new Error("Cannot access a chrome:// URL");
        });
        expect(text("h1")).toBe("devlens cannot read this page");
        expect(text(".detail")).toBe("Cannot access a chrome:// URL");
    });

    it("shows what the page script threw in Firefox, or that it returned nothing in Chrome", async () => {
        await open(async () => [{ frameId: 0, error: new Error("document.body is null") }]);
        expect(text(".detail")).toBe("document.body is null");
        await open(async () => [{ frameId: 0, result: null }]);
        expect(text(".detail")).toBe("The page script returned no result.");
    });

    it("shows an error instead of waiting forever when the report cannot be shown", async () => {
        await open(async () => [{ frameId: 0, result: { ...REPORT, url: "not a URL" } }]);
        expect(text("h1")).toBe("devlens cannot read this page");
    });
});
