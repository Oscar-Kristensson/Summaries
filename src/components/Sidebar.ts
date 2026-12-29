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
): HTMLElement {
    const bookButtonsContainer = h("div", { class: "book-buttons" }, []);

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

    bookIndex.subscribe((i) => {
        console.log(i);
    });

    return h("div", { class: "sidebar" }, [
        bookButtonsContainer,
        Outline(bookIndex, navigate),
    ]);
}
