import { inspectPage, type PageReport } from "./inspect";
import { renderError, renderReport } from "./render";
import "./popup.css";

// Firefox, and Chrome from version 148, provide the extension API as `browser`; earlier Chrome
// versions only as `chrome`. In Manifest V3 both return promises.
const extension = (globalThis as { browser?: typeof chrome }).browser ?? chrome;

async function inspectActiveTab(): Promise<PageReport> {
    const [tab] = await extension.tabs.query({ active: true, currentWindow: true });
    if (tab?.id === undefined) throw new Error("There is no active tab.");
    // Opening the popup grants activeTab for this tab only. The script runs once in the page's
    // own world, where framework globals such as window.next are visible, and returns the report.
    const [injection] = await extension.scripting.executeScript({
        target: { tabId: tab.id },
        world: "MAIN",
        func: inspectPage,
    });
    if (!injection?.result) {
        // Firefox reports what the script threw; Chrome only logs it in the page's console.
        const error = (injection as { error?: unknown } | undefined)?.error;
        throw error ?? new Error("The page script returned no result.");
    }
    return injection.result;
}

const main = document.querySelector("main") as HTMLElement;
inspectActiveTab()
    .then((report) =>
        main.replaceChildren(
            ...renderReport(report, (text) => navigator.clipboard.writeText(text)),
        ),
    )
    .catch((error: unknown) => main.replaceChildren(...renderError(error)));
