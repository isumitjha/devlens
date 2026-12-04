import { describe, expect, it } from "vitest";
import packageJson from "../package.json?raw";
import popup from "../popup.html?raw";
import manifestJson from "../public/manifest.json?raw";

const manifest = JSON.parse(manifestJson);

describe("the manifest", () => {
    it("asks only for activeTab and scripting", () => {
        expect(manifest.manifest_version).toBe(3);
        expect(manifest.permissions).toEqual(["activeTab", "scripting"]);
    });

    it("has no host permissions, content scripts, background code or exposed resources", () => {
        // A new key here is a change to what the extension may do, so it has to be added on purpose.
        expect(Object.keys(manifest).sort()).toEqual([
            "action",
            "browser_specific_settings",
            "content_security_policy",
            "description",
            "icons",
            "manifest_version",
            "name",
            "permissions",
            "version",
        ]);
    });

    it("gives the popup a policy that blocks every request and all inline or remote code", () => {
        const policy: string = manifest.content_security_policy.extension_pages;
        expect(policy.split(";").map((directive) => directive.trim())).toEqual([
            "default-src 'none'",
            "script-src 'self'",
            "style-src 'self'",
            "base-uri 'none'",
            "form-action 'none'",
        ]);
    });

    it("tells Firefox that it collects no data", () => {
        expect(manifest.browser_specific_settings.gecko.data_collection_permissions).toEqual({
            required: ["none"],
        });
    });

    it("has the version in package.json", () => {
        expect(manifest.version).toBe(JSON.parse(packageJson).version);
    });
});

describe("the popup page", () => {
    it("has no inline scripts or styles", () => {
        expect(popup).not.toMatch(/<script(?![^>]*\ssrc=)/);
        expect(popup).not.toMatch(/<style|\sstyle=/);
    });
});

const sources = import.meta.glob<string>(["./**/*.ts", "!./**/*.test.ts"], {
    query: "?raw",
    import: "default",
    eager: true,
});

describe("the source code", () => {
    it("is all checked", () => {
        expect(Object.keys(sources)).toContain("./popup.ts");
    });

    it.each(Object.entries(sources))(
        "%s makes no requests, stores nothing and writes no HTML",
        (_, code) => {
            // The policy cannot stop the popup from navigating away, so `location` is checked here.
            expect(code).not.toMatch(
                /\b(fetch|XMLHttpRequest|WebSocket|EventSource|sendBeacon|location|localStorage|sessionStorage|indexedDB|caches|cookies?|innerHTML|outerHTML|insertAdjacentHTML|setHTMLUnsafe|createContextualFragment|srcdoc)\b|\.storage\b|document\.write|window\.open|tabs\.create|\bimport\(/,
            );
        },
    );
});
