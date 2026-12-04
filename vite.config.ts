import { defineConfig } from "vite";

export default defineConfig({
    build: {
        rolldownOptions: { input: "popup.html" },
        // The extension is small, so it ships unminified: anyone can read in dist/, or in the
        // installed extension, exactly what runs in their browser.
        minify: false,
        // The polyfill is the only code that would call fetch(). Browsers that support Manifest V3
        // support modulepreload natively, and the popup's policy blocks requests anyway.
        modulePreload: false,
    },
});
