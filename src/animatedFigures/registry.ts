import { registerFigure } from "./runtime.ts";
import { registerStylesheet } from "./stylesheets.ts";

registerStylesheet("animations", () =>
    import("./shared/animations.css?inline").then((m) => m.default),
);

export function initialize() {
    registerFigure("site_failedToLoadImage", {
        svg: () =>
            import("./site/failedToLoad/figure.svg?raw").then((m) => m.default),
        css: () =>
            import("./site/failedToLoad/figure.css?inline").then(
                (m) => m.default,
            ),
        script: () => undefined,
    });

    registerFigure("Elkretsanalys_cover", {
        svg: () =>
            import("./Elkretsanalys/cover/figure.svg?raw").then(
                (m) => m.default,
            ),
        css: () =>
            import("./Elkretsanalys/cover/figure.css?inline").then(
                (m) => m.default,
            ),
        script: () => import("./Elkretsanalys/cover/figure"),
    });

    registerFigure("Envariabelsanalys_cover", {
        svg: () =>
            import("./Envariabelsanalys/cover/figure.svg?raw").then(
                (m) => m.default,
            ),
        css: () =>
            import("./Envariabelsanalys/cover/figure.css?inline").then(
                (m) => m.default,
            ),
        script: () => import("./Envariabelsanalys/cover/figure"),
    });

    // registry.ts: no svg or css needed
    registerFigure("LinjärAlgebra_cover", {
        css: () =>
            import("./LinjärAlgebra/cover/figure.css?inline").then(
                (m) => m.default,
            ),
        script: () => import("./LinjärAlgebra/cover/figure.ts"),
        styles: ["animations"],
    });

    registerFigure("DigitalDesign_cover", {
        svg: () =>
            import("./DigitalDesign/cover/figure.svg?raw").then(
                (m) => m.default,
            ),
        css: () =>
            import("./DigitalDesign/cover/figure.css?inline").then(
                (m) => m.default,
            ),
        script: () => import("./DigitalDesign/cover/figure"),
        styles: ["animations"],
    });
}
