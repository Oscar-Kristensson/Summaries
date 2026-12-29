export type Route =
    | { page: "home" } // or other non-"book" page literals
    | { page: "book"; book: BookPosition };

export type BookPosition = {
    book: string;
    chunk?: string;
    block?: string; // An ID to an object
};

export function locationFromURL(): Route {
    const params = new URLSearchParams(window.location.search);
    let page = params.get("page");
    if (!page) {
        page = "home";
    }

    if (page !== "book") {
        return { page: "home" };
    }

    const book = params.get("book");
    if (!book) {
        return { page: "home" };
    }

    const anchor = params.get("anchor");

    return {
        page,
        book: {
            book: book,
        },
        ...(anchor !== null ? { anchor } : {}),
    };
}

export function setURL(route: Route, options: { replace?: boolean } = {}) {
    const url = new URL(window.location.href);
    const params = new URLSearchParams();

    params.set("page", route.page);

    if (route.page === "book") {
        if (!("book" in route) || !route.book) {
            console.warn("Missing book parameter for book route.");
            params.set("page", "home");
            url.search = params.toString();
            if (options.replace) {
                window.history.replaceState(null, "", url);
            } else {
                window.history.pushState(null, "", url);
            }
            return;
        }

        params.set("book", route.book.book);
        if (route.book.block !== undefined) {
            params.set("block", route.book.block);
        }
    }

    url.search = params.toString();

    if (options.replace) {
        window.history.replaceState(null, "", url);
    } else {
        window.history.pushState(null, "", url);
    }
}
