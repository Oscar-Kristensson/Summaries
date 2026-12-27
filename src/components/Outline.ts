import * as db from "../db";
import { h, SmartVar } from "../framework";
import "../styles/sidebar.css";

interface OutlineNode {
    entry: db.DBHeadingOutlineEntry;
    children: OutlineNode[];
}

// Turns the flat, ordered list into a tree based on heading levels.
function buildTree(entries: db.DBHeadingOutlineEntry[]): OutlineNode[] {
    const roots: OutlineNode[] = [];
    const stack: OutlineNode[] = [];

    for (const entry of entries) {
        const node: OutlineNode = { entry, children: [] };
        while (
            stack.length > 0 &&
            stack[stack.length - 1].entry.level >= entry.level
        ) {
            stack.pop();
        }
        const parent = stack[stack.length - 1];
        (parent ? parent.children : roots).push(node);
        stack.push(node);
    }

    return roots;
}

function renderList(
    nodes: OutlineNode[],
    navigate: (page: string) => void,
): HTMLElement {
    return h(
        "ul",
        { class: "outline-list" },
        nodes.map((n) => renderNode(n, navigate)),
    );
}

function renderNode(
    node: OutlineNode,
    navigate: (page: string) => void,
): HTMLElement {
    const link = h(
        "button",
        {
            type: "button",
            class: "outline-link",
            onClick: () => navigate(node.entry.id),
        },
        [node.entry.title],
    );

    if (node.children.length === 0) {
        const spacer = h("span", { class: "outline-spacer" });
        return h("li", {}, [
            h("div", { class: "outline-row" }, [spacer, link]),
        ]);
    }

    const childList = renderList(node.children, navigate);
    const toggle = h(
        "button",
        {
            type: "button",
            class: "outline-toggle",
            "aria-expanded": "true",
            "aria-label": `Toggle ${node.entry.title}`,
            onClick: () => {
                childList.hidden = !childList.hidden;
                toggle.setAttribute("aria-expanded", String(!childList.hidden));
            },
        },
        ["▸"],
    );

    return h("li", {}, [
        h("div", { class: "outline-row" }, [toggle, link]),
        childList,
    ]);
}

export function Outline(
    bookIndex: SmartVar<db.DBBookIndex | undefined>,
    navigate: (page: string) => void,
): HTMLElement {
    const container = h("div", { class: "outline" }, []);

    bookIndex.subscribe((index) => {
        if (index === undefined) {
            container.replaceChildren();
            return;
        }
        container.replaceChildren(
            renderList(buildTree(index.outline), navigate),
        );
    });

    return h("nav", { class: "outline-container" }, [container]);
}
