import * as db from "../db";
import { h, SmartVar } from "../framework";
import "../styles/image.css";
import "../styles/table.css";
import { Button } from "./Button";
import { Outline } from "./Outline";
import * as page from "../page";

export function Sidebar(
    manifest: SmartVar<db.DBManifest | undefined>,
    bookIndex: SmartVar<db.DBBookIndex | undefined>,
    navigate: (route: page.router.Route) => void,
    currentHeading: SmartVar<page.router.BookPosition | undefined>,
): HTMLElement {
    const bookButtonsContainer = h("div", { class: "book-buttons" }, []);
    let currentButtonElement: HTMLButtonElement | undefined = undefined;

    manifest.subscribe((m) => {
        if (m === undefined) return;
        const buttons: HTMLButtonElement[] = m.books.map((b) => {
            const btn = Button(
                b.course_name,
                `assets/icons/books/${b.name.toLowerCase()}.svg`,
            );
            btn.addEventListener("click", () => {
                navigate({
                    page: "book",
                    book: {
                        book: b.name,
                    },
                });
            });
            return btn;
        });

        bookButtonsContainer.replaceChildren(...buttons);
    });

    const outline = Outline(bookIndex, navigate);

    currentHeading.subscribe((heading) => {
        currentButtonElement?.classList.remove("current");
        currentButtonElement =
            outline.querySelector<HTMLButtonElement>(
                `#out-btn-${heading?.block}`,
            ) ?? undefined;

        currentButtonElement?.classList.add("current");
        currentButtonElement?.scrollIntoView({
            block: "center",
            behavior: "smooth",
        });
    });

    return h("div", { class: "sidebar" }, [bookButtonsContainer, outline]);
}
