// Shared stylesheet registry for figures.
//
// - Network: each stylesheet loader runs at most once. The in-flight promise is
//   cached, so figures that mount at the same time share it.
// - Memory: each stylesheet becomes ONE CSSStyleSheet that every figure's
//   shadow root adopts, instead of one <style> element per figure.

type StyleLoader = () => Promise<string>;

const loaders = new Map<string, StyleLoader>();
const sheets = new Map<string, Promise<CSSStyleSheet>>();

/** Registers a named stylesheet. `loader` should resolve to the CSS text. */
export function registerStylesheet(name: string, loader: StyleLoader): void {
    if (loaders.has(name)) {
        console.warn(`Stylesheet "${name}" is already registered; overwriting.`);
    }
    loaders.set(name, loader);
}

/** Builds a constructable stylesheet from CSS text. */
export function createSheet(css: string): CSSStyleSheet {
    const sheet = new CSSStyleSheet();
    sheet.replaceSync(css);
    return sheet;
}

function getSheet(name: string): Promise<CSSStyleSheet> {
    const cached = sheets.get(name);
    if (cached) return cached;

    const loader = loaders.get(name);
    if (!loader) return Promise.reject(new Error(`Unknown stylesheet "${name}".`));

    const promise = loader().then(createSheet);
    sheets.set(name, promise);

    // Don't cache failures, so a later figure can retry (e.g. after a network blip).
    promise.catch(() => {
        if (sheets.get(name) === promise) sheets.delete(name);
    });

    return promise;
}

/**
 * Resolves the named stylesheets, in the given order (duplicates removed).
 * Unknown or failed stylesheets are skipped with a warning so the figure
 * still renders.
 */
export async function loadStylesheets(names: readonly string[]): Promise<CSSStyleSheet[]> {
    const results = await Promise.all(
        [...new Set(names)].map(async (name) => {
            try {
                return await getSheet(name);
            } catch (err) {
                console.warn(`Skipping stylesheet "${name}":`, err);
                return undefined;
            }
        })
    );
    return results.filter((s): s is CSSStyleSheet => s !== undefined);
}
