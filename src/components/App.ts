import { h } from "../framework/component";
import { Document, type DocumentHandle } from "./Document";
import * as data from "../data";
import * as db from "../db";
import * as anm from "../animatedFigures";
import { hasBook } from "../db/struct";
import * as page from "../page";
import { HttpError } from "../db/router";
import { Sidebar } from "./Sidebar";
import { SmartVar } from "../framework";

export function App(): HTMLElement {
    anm.initialize();
    const chunkStore = data.createChunkStore(db.loadChunk);

    // const nav = h("nav", { class: "sidebar" }, []) as HTMLElement;
    const manifest = new SmartVar<db.DBManifest | undefined>(undefined);

    const bookIndex = new SmartVar<db.DBBookIndex | undefined>(undefined);

    const currentHeading = new SmartVar<page.router.BookPosition | undefined>(
        undefined,
    );

    const sidebar = Sidebar(manifest, bookIndex, navigate, currentHeading);
    const host = h("div", { class: "book-host" }, []) as HTMLElement;

    let current: { id: string; ctrl: AbortController } | null = null;

    let doc = new SmartVar<DocumentHandle | undefined>(undefined);

    function openBook(id: string) {
        if (current?.id === id) return;

        current?.ctrl.abort(); // stops observers, in-flight loads, loading screen
        host.replaceChildren(); // drop the old DOM
        window.scrollTo(0, 0);

        const ctrl = new AbortController();
        current = { id, ctrl };
        doc.v = Document(
            id,
            bookIndex,
            chunkStore,
            ctrl.signal,
            currentHeading,
        );
        host.appendChild(doc.v.element);

        sidebar
            .querySelectorAll("button")
            .forEach((b) =>
                b.classList.toggle("active", b.dataset.book === id),
            );
    }

    async function navigate(route: page.router.Route) {
        page.router.setURL(route);

        if (route.page === "book") {
            const bookPos = route.book;
            openBook(bookPos.book);

            if (route.book.chunk === undefined) {
                console.warn(
                    "Navigate was called to a unspecified chunk. Avoid since the link might point to an unloaded chunk.",
                );
            } else {
                await doc.v?.ensureChunkIsLoaded(route.book.chunk);
            }

            if (route.book.block === undefined) {
                doc.v?.element.scrollIntoView();
            } else {
                const element = document.getElementById(route.book.block);
                element?.scrollIntoView({
                    block: "center",
                    behavior: "instant", // change to smooth if all chunks have a min-height (?) or
                    // add an advanced solver that figures out whether any unloaded chunks are passed on the way
                });
            }
        }

        // history.pushState({}, "", `?book=${encodeURIComponent(id)}`);
    }

    // Back/forward buttons
    window.addEventListener("popstate", () => {
        if (manifest.v === undefined) {
            console.warn("Could not load book since mainfest had not loaded");
            return;
        }

        const bookID = bookFromUrl();
        if (bookID !== null && db.hasBook(bookID, manifest.v)) {
            openBook(bookID);
        } else {
            openBook(manifest.v.books[0]?.name);
        }
    });

    // Book list comes from manifest.json, which your generator already writes
    db.loadManifest()
        .then((m) => {
            manifest.v = m;

            const bookID = bookFromUrl();

            if (bookID === null || !hasBook(bookID, manifest.v)) {
                openBook(m.books[0]?.name);
                return;
            }

            openBook(bookID);
        })
        .catch((error) => {
            if (error instanceof db.ManifestVersionError) {
                console.error(
                    "The manifest version does not match, aborted loading",
                    error,
                );
            } else if (error instanceof HttpError) {
                console.error(
                    "The manifest request failed to load, aborted loading",
                    error,
                );
            }
            page.err.showErrorScreen(
                "Failed to load Summaries",
                "The summaries website is currently experiencing some problems. Try to reloading the page, if it does not work just wait until the page gets back online.",
            );
        });

    return h("div", { class: "app" }, [sidebar, host]) as HTMLElement;
}

function bookFromUrl(): string | null {
    return new URLSearchParams(location.search).get("book");
}
