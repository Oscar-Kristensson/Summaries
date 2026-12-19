
import { h } from "../framework"
import '../styles/button.css';



export function Button(text: string, icon: undefined | string = undefined): HTMLButtonElement {
    const classes: string[] = [];
    const elements = [h("span", { class: "text" }, [text]),];
    if (icon) {
        classes.push("wicon")
        elements.push(h("img", {src: icon}, []))
    }

    return h("button", {class: classes}, elements) as HTMLButtonElement;
}
