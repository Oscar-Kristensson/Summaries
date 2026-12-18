import * as db from "../db"
import { h } from "../framework"
import '../styles/image.css';
import * as i18n from "../i18n"
import { renderBlock } from "./Block";
import '../styles/table.css';


export function Table(block: db.TableBlockT, lang: i18n.Locale): HTMLElement {
    const safeHeaderCount = Math.max(0, Math.min(block.header_rows, block.rows.length));
    const headerRows: db.TableRowT[] = block.rows.slice(0, safeHeaderCount);
    const bodyRows: db.TableRowT[] = block.rows.slice(safeHeaderCount);


    const sections: HTMLTableSectionElement[] = [];

    [{
        rows: headerRows,
        sectionName: "thead",
        element: "th",
    }, {
        rows: bodyRows,
        sectionName: "tbody",
        element: "td"
    }].forEach((section) => {
        if (section.rows.length > 0) {
            const temp = section.rows.map((row) =>
              h(
                'tr',
                {},
                row.cells.map((cell) =>
                  h(section.element, {}, cell.blocks.map((block) => renderBlock(block, lang)))
                )
              )
            );

            const element = h(section.sectionName, {}, temp);
            if (element instanceof HTMLTableSectionElement) {
                console.log("Adding", section.sectionName)
                sections.push(element);
            } else {
                console.warn("Expected section element");
            }
        }
    })



    return h("div", { class: "table-container" }, [
        h("div", { class: "table-warp" }, [h("table", {}, sections)])
    ]);
}
