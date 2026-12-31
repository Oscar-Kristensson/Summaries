import { h } from "../framework/component";
import { Chunk, type ChunkHandle } from "./Chunk";
import * as data from "../data";
import * as db from "../db";
import { Cover } from "./Cover";
import * as page from "../page";
import * as i18n from "../i18n";
import { SmartVar } from "../framework";
import * as utils from "../utils";

export interface DocumentHandle {
    element: HTMLElement;
    /**
     * Resolves once the content is mounted and has its natural height, even if off-screen.
     * Rejects if loading fails or the signal aborts.
     */
    ensureChunkIsLoaded(chunk: string): Promise<void>;
}

export class ChunkDoesNotExistError extends Error {}

/**
 * Manages the loading of the book, its chunks and rendering the HTML
 *
 * @param bookID - The book to load
 * @param bookIndex - A SmartVar that is updated with the book index
 * @param chunkStore - A chunks store that manages the loading of the chunks
 * @param signal
 * @returns
 */
export function Document(
    bookID: string,
    bookIndex: SmartVar<db.DBBookIndex | undefined>,
    chunkStore: data.ChunkStore,
    signal: AbortSignal,
    currentHeading: SmartVar<page.router.BookPosition | undefined>,
): DocumentHandle {
    const documentElement = h("div", { class: "document" }, []) as HTMLElement;
    const token = page.ld.startLoadingScreen(i18n.t("loading")(bookID));

    // Abort closes the loading screen too (closing twice should be a no-op in your ld module)
    signal.addEventListener("abort", () => page.ld.closeLoadingScreen(token), {
        once: true,
    });

    const chunkHandles: ChunkHandle[] = [];

    const currentChunkId: () => undefined | number = () => {
        return utils.currentElement(documentElement, ".chunk")?.index;
    };

    const updateCurrentHeading = () => {
        const headingElement = utils.currentElement(
            documentElement,
            ".chunk .chunk-content :is(h1, h2, h3, h4, h5)",
        );

        const chunkId: number | undefined = currentChunkId();
        if (chunkId === undefined) {
            console.error(
                "Failed to update current heading. The chunk did not have an ID, which is required for the currentHeading",
            );
            return;
        }

        const chunkHash: string | undefined = bookIndex.v?.chunks[chunkId];

        if (chunkHash === undefined) {
            console.error(
                "Failed to update current heading. Could not get the chunk hash from the ID",
            );
            return;
        }

        currentHeading.v = {
            book: bookID,
            chunk: chunkHash,
            block: headingElement?.el.id,
        };
        console.log(
            headingElement?.el.innerText,
            headingElement?.el.id,
            currentHeading.v,
        );
    };

    // Note: Consider updating to a IO observer
    documentElement.addEventListener(
        "scroll",
        utils.debounce(updateCurrentHeading, 200),
    );

    const currentPosition: () => page.router.BookPosition | undefined = () => {
        const chunkId = currentChunkId();

        if (chunkId === undefined || bookIndex.v === undefined) {
            return undefined;
        }

        const chunkHash: string = bookIndex.v.chunks[chunkId];

        const blockElement = utils.currentElement(
            documentElement,
            ".chunk .chunk-content > [id]",
        );
        if (blockElement === undefined) {
            return undefined;
        }

        return {
            book: bookID,
            chunk: chunkHash,
            block: blockElement.el.id,
        };
    };

    setInterval(() => currentPosition(), 1000000);

    const ensureChunkIsLoaded = async (chunk: string) => {
        if (bookIndex.v === undefined) {
            throw new ChunkDoesNotExistError();
        }
        const chunkId = bookIndex.v.chunks.indexOf(chunk);

        await chunkHandles[chunkId].ensureLoaded();
        console.log("Ensured ", chunkId, " is loaded");
    };

    db.loadBookIndex(bookID)
        .then((index) => {
            if (signal.aborted) return; // user already switched away
            bookIndex.v = index;
            documentElement.appendChild(Cover(`${bookID}_cover`, true, index));
            documentElement.setAttribute("lang", index.language);
            page.page.setTitle(index.course);

            index.chunks.forEach((chunk) => {
                const chunkHandle: ChunkHandle = Chunk(
                    bookID,
                    chunk,
                    chunkStore,
                    signal,
                    documentElement,
                    index.language,
                );
                documentElement.appendChild(chunkHandle.element);
                chunkHandles.push(chunkHandle);
            });
        })
        .catch((e) => {
            if (!signal.aborted)
                console.error("Error occurred when loading book index!", e);
        })
        .finally(() => page.ld.closeLoadingScreen(token)); // success or failure

    return {
        element: documentElement,
        ensureChunkIsLoaded: ensureChunkIsLoaded,
    };
}
