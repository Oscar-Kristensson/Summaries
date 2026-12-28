import { h, mount } from "../framework/component";
import * as data from "../data";
import { renderChunk } from "./Block";
import { RandomPlaceholders } from "./Placeholders";
import * as i18n from "../i18n";
import * as utils from "../utils";

function ChunkError(): HTMLElement {
    return h("div", { class: "chunk-content error" }, [
        ...RandomPlaceholders(5),
    ]);
}

export interface ChunkHandle {
    element: HTMLElement;
    /**
     * Resolves once the content is mounted and has its natural height, even if off-screen.
     * Rejects if loading fails or the signal aborts.
     */
    ensureLoaded(): Promise<void>;
}

export function Chunk(
    book: string,
    chunkId: string,
    store: data.ChunkStore,
    signal: AbortSignal,
    scrollRoot: HTMLElement | null, // the overflow-y: auto container
    lang: i18n.Locale,
): ChunkHandle {
    const element = h("div", { class: "chunk" }, []);
    element.style.minHeight = "1000px";
    element.classList.add("unloaded");

    let savedHeight = 0;
    let unmountFunc: (() => void) | null = null;

    let pending: Promise<void> | null = null; // the in-flight load, shared by all callers
    let loaded = false; // real content (not the error) is mounted
    let generation = 0; // bumped to invalidate stale requests
    let pins = 0; // ensureLoaded() calls in progress

    const clear = () => {
        unmountFunc?.();
        unmountFunc = null;
        loaded = false;
    };

    const assertCurrent = (myGen: number) => {
        if (myGen !== generation) {
            throw new DOMException("Chunk load cancelled", "AbortError");
        }
    };

    const nextFrame = () =>
        new Promise((resolve) => requestAnimationFrame(resolve));

    const contentDecidesHeight = async (myGen: number) => {
        await nextFrame();
        await nextFrame();
        assertCurrent(myGen);
        element.style.minHeight = "";
        element.classList.remove("unloaded");
    };

    const fetchAndMount = async (myGen: number) => {
        try {
            const chunk = await store.getChunk(book, chunkId);
            assertCurrent(myGen);
            clear();
            unmountFunc = mount(() => renderChunk(chunk, lang), element);
            loaded = true;
        } catch (e) {
            assertCurrent(myGen);
            console.warn(e);
            clear(); // never stack error messages
            unmountFunc = mount(() => ChunkError(), element);
            await contentDecidesHeight(myGen);
            throw e;
        }
        await contentDecidesHeight(myGen);
    };

    const load = (): Promise<void> => {
        if (signal.aborted) return Promise.reject(signal.reason);
        if (pending) return pending;
        if (loaded) return Promise.resolve();

        const request = fetchAndMount(++generation).finally(() => {
            if (pending === request) pending = null;
        });
        pending = request;
        return request;
    };

    const ensureLoaded = async () => {
        pins++;
        try {
            await load();
        } finally {
            pins--;
        }
    };

    const show = () => {
        // An error view stays put until the chunk is hidden or ensureLoaded() retries
        if (!unmountFunc) load().catch(() => {}); // already logged and shown
    };

    const hide = () => {
        if (pins > 0) return; // someone is waiting for this chunk

        generation++; // invalidate any in-flight request
        pending = null; // allow a fresh request next time

        if (element.offsetHeight > 0) savedHeight = element.offsetHeight;
        if (savedHeight > 0) element.style.minHeight = `${savedHeight}px`;

        clear();
        element.classList.add("unloaded");
    };

    const io = new IntersectionObserver(
        (entries) => {
            // Multiple entries can queue up for one target; only the latest matters
            if (entries[entries.length - 1].isIntersecting) show();
            else hide();
        },
        { root: scrollRoot, rootMargin: "1000px" },
    );

    io.observe(element);

    signal.addEventListener(
        "abort",
        () => {
            io.disconnect();
            generation++;
            pending = null;
            clear();
        },
        { once: true },
    );

    return { element, ensureLoaded };
}
