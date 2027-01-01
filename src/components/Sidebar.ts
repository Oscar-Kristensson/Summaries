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

    // Close the drawer whenever the user picks a book or heading
    const go = (route: page.router.Route) => {
        setOpen(false);
        navigate(route);
    };

    const toggle = h(
        "button",
        {
            class: "sidebar-toggle",
            type: "button",
            "aria-label": "Open menu",
            "aria-controls": "sidebar",
            "aria-expanded": "false",
            onClick: () => setOpen(true),
        },
        ["☰"],
    );

    const backdrop = h("div", {
        class: "sidebar-backdrop",
        onClick: () => setOpen(false),
    });

    const outline = Outline(bookIndex, go);
    const sidebar = h("div", { class: "sidebar" }, [
        bookButtonsContainer,
        outline,
    ]);

    let currentButtonElement: HTMLButtonElement | undefined = undefined;

    const setOpen = (open: boolean) => {
        sidebar.classList.toggle("open", open);
        toggle.setAttribute("aria-expanded", String(open));
        if (open) currentButtonElement?.scrollIntoView({ block: "center" });
    };

    document.addEventListener("keydown", (e) => {
        if (e.key === "Escape") setOpen(false);
    });

    manifest.subscribe((m) => {
        if (m === undefined) return;
        const buttons: HTMLButtonElement[] = m.books.map((b) => {
            const btn = Button(
                b.course_name,
                `assets/icons/books/${b.name.toLowerCase()}.svg`,
            );
            btn.addEventListener("click", () => {
                go({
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

    return h("div", { style: "display: contents" }, [
        toggle,
        sidebar,
        backdrop,
    ]);
}
