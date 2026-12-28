import { type InlineNode, BlockNode, DBChunk } from "../db/ast";
import { InlineMath, BlockMath } from "./Math";
import { Theorem } from "./Theorem";
import { SimpleEnv } from "./Environment";
import { Image } from "./Image";
import * as i18n from "../i18n";
import { Plot } from "./Plot";
import { Table } from "./Table";
import { SmartVar } from "../framework";
import * as utils from "../utils";

// Adjust these imports/helpers as needed based on your project
declare function renderFuncCall(block: any): HTMLElement;

export type Child = Node | string | null | undefined | Child[];

// NOTE: This is a duplicate. Fix!
export function h(
    tag: string,
    props: Record<string, any> = {},
    children: Child[] = [],
): HTMLElement {
    const el = document.createElement(tag);

    for (const [key, value] of Object.entries(props)) {
        if (value === null || value === undefined) continue;

        if (key.startsWith("on") && typeof value === "function") {
            el.addEventListener(key.slice(2).toLowerCase(), value);
        } else {
            el.setAttribute(key, String(value));
        }
    }

    const appendChild = (child: Child) => {
        if (child === null || child === undefined) return;
        if (Array.isArray(child)) {
            child.forEach(appendChild);
        } else {
            el.append(child);
        }
    };

    children.forEach(appendChild);

    return el;
}

export function renderInline(node: InlineNode): HTMLElement | string {
    switch (node.type) {
        case "text":
            return node.value;
        case "bold":
            return h("strong", {}, node.body.map(renderInline));
        case "inline_math":
            return InlineMath(node);
        case "ref":
            return h("a", { href: `#${node.resolved ?? node.label}` }, [
                node.label,
            ]);
        case "concept":
            return h("span", { class: "concept" }, [node.body]);
        case "inline_code":
            return h("span", {}, [node.value]);
        case "italic":
            return h("span", {}, node.body.map(renderInline));
        case "func_call":
            return h("span", {}, [`Func call ${node.name}`]);
        default: {
            console.warn(
                `Node of type ${JSON.stringify(node)} is not supported`,
            );
            const _exhaustive: never = node;
            return _exhaustive;
        }
    }
}

export function renderBlock(
    block: BlockNode,
    lang: i18n.Locale,
    id: SmartVar<number> | undefined = undefined,
): HTMLElement {
    let element: HTMLElement | undefined = undefined;

    switch (block.type) {
        case "heading":
            element = utils.attachData(
                h(
                    `h${block.level + 1}`,
                    { id: block.id },
                    block.body.map(renderInline),
                ),
                "chunkPos",
                id,
            );
            break;
        case "paragraph":
            element = h("p", {}, block.body.map(renderInline));
            break;

        case "block_math":
            element = BlockMath(block);
            break;

        case "code_block":
            element = h("pre", {}, [
                h("code", { class: `lang-${block.language}` }, [block.content]),
            ]);
            break;

        case "image":
            element = Image(block);
            break;
        case "func_call":
            element = renderFuncCall(block);
            break;
        case "table":
            element = Table(block, lang);
            break;
        case "list":
            element = h(
                block.ordered ? "ol" : "ul",
                {},
                block.items.map((item) =>
                    h(
                        "li",
                        {},
                        item.blocks.map((block) => renderBlock(block, lang)),
                    ),
                ),
            );
            break;

        case "theorem":
            element = Theorem(block, lang);
            break;

        case "definition":
        case "deep_dive":
        case "proof":
        case "example":
        case "summary":
            element = SimpleEnv(block, lang);
            break;

        case "note":
            element = h(
                "p",
                block.body.map((block) => renderBlock(block, lang)),
            );
            break;

        case "plot":
            element = Plot(block);
            break;

        default: {
            const _exhaustive: never = block;
            return _exhaustive;
        }
    }

    // Increment the number ID
    let inChunkID: undefined | number = undefined;
    if (id) {
        id.v++;
        inChunkID = id.v;
        element.dataset.posChunk = inChunkID.toString();
    }

    return element;
}

export function renderChunk(chunk: DBChunk, lang: i18n.Locale): HTMLElement {
    const id = new SmartVar<number>(0);
    return h(
        "div",
        { class: "chunk-content" },
        chunk.blocks.map((block) => renderBlock(block, lang, id)),
    );
}
