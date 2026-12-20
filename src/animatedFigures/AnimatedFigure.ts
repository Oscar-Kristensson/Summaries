import { getFigureDefinition, type Cleanup, type FigureContext, type FigureDef } from "./runtime";
import { createSheet, loadStylesheets } from "./stylesheets";
// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

const BASE_CSS = `
:host { display: block; width: 100%; }
.stage { position: relative; width: 100%; height: 100%; }
svg, canvas { display: block; width: 100%; height: 100%; }
.figure-error { color: var(--error-color, #b00020); font-size: 0.9em; }
`;

// NOTE: Consider moving to a file
const BASE_SHEET = createSheet(BASE_CSS);





function parseSVG(source: string): SVGSVGElement {
    const doc = new DOMParser().parseFromString(source, 'image/svg+xml');
    const err = doc.querySelector('parsererror');
    if (err) throw new Error(`Invalid SVG: ${err.textContent}`);
    const el = doc.documentElement;
    if (!(el instanceof SVGSVGElement)) throw new Error('Root element is not <svg>');
    return document.importNode(el, true) as SVGSVGElement;
}

function prefersReducedMotion(): boolean {
    return window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
}

// ---------------------------------------------------------------------------
// Host element
//
// A custom element is used so mount/unmount is detected automatically via
// connectedCallback / disconnectedCallback. That fits the Chunk component,
// which mounts and unmounts its content as it scrolls in and out of view.
// ---------------------------------------------------------------------------

class FigureHost extends HTMLElement {
    private shadow: ShadowRoot;
    private figureName = '';
    private abort: AbortController | null = null;
    private cleanups: Cleanup[] = [];
    private rafId = 0;
    private runId = 0;

    constructor() {
        super();
        this.shadow = this.attachShadow({ mode: 'open' });
    }

    setFigure(name: string) {
        this.figureName = name;
        const def = getFigureDefinition(name);
        if (def?.aspectRatio) this.style.aspectRatio = def.aspectRatio;
    }

    connectedCallback() {
        this.start();
    }

    disconnectedCallback() {
        this.teardown();
    }

    private async start() {
        this.teardown();
        const runId = ++this.runId;
        const abort = new AbortController();
        this.abort = abort;
        const stale = () => runId !== this.runId || abort.signal.aborted;

        const def: FigureDef | undefined = getFigureDefinition(this.figureName);
        if (!def) {
            this.showError(`Unknown figure "${this.figureName}".`);
            return;
        }

        try {
            const [svgSource, cssSource, mod, sharedSheets] = await Promise.all([
                def.svg?.() ?? Promise.resolve(undefined),   // svg is now optional
                def.css?.() ?? Promise.resolve(''),
                def.script?.() ?? Promise.resolve(undefined),
                loadStylesheets(def.styles ?? []),
            ]);
            if (stale()) return;

            // SVG defines its own height, so the placeholder ratio can go.
            // Canvas/WebGL figures have no intrinsic height, so the ratio must stay.
            this.style.aspectRatio = svgSource
                ? (mod?.meta?.aspectRatio ?? '')
                : (mod?.meta?.aspectRatio ?? def.aspectRatio ?? '');

            const stage = document.createElement('div');
            stage.className = 'stage';
            let svg: SVGSVGElement | null = null;
            if (svgSource) { svg = parseSVG(svgSource); stage.append(svg); }

            this.shadow.adoptedStyleSheets = [BASE_SHEET, ...sharedSheets, createSheet(cssSource)];
            this.shadow.replaceChildren(stage);

            if (mod?.default) {
                const ctx: FigureContext = {
                    host: this, root: this.shadow, stage,
                    get svg() {
                        if (!svg) throw new Error('This figure has no SVG');
                        return svg;
                    },
                    signal: abort.signal,
                    reducedMotion: prefersReducedMotion(),
                    dpr: Math.min(window.devicePixelRatio || 1, 2),
                    frame: (cb) => this.startLoop(cb, runId),
                    onResize: (cb) => {
                        const ro = new ResizeObserver(([e]) => {
                            const { width, height } = e.contentRect;
                            if (width && height) cb(width, height);
                        });
                        ro.observe(stage);
                        this.cleanups.push(() => ro.disconnect());
                    },
                    onCleanup: (fn) => { this.cleanups.push(fn); },
                };

                const ret = await mod.default(ctx);
                if (stale()) {                       // unmounted while async setup was running
                    if (typeof ret === 'function') ret();
                    return;
                }
                if (typeof ret === 'function') this.cleanups.push(ret);
            }
        } catch (err) {
            if (stale()) return;
            console.error(`Figure "${this.figureName}" failed`, err);
            this.showError('Could not load figure.');
        }
    }

    private startLoop(cb: (t: number, dt: number) => void, runId: number) {
        let start = 0;
        let last = 0;
        const tick = (now: number) => {
            if (runId !== this.runId) return;
            if (!start) { start = now; last = now; }
            const t = now - start;
            const dt = now - last;
            last = now;
            try {
                cb(t, dt);
            } catch (err) {
                console.error(`Figure "${this.figureName}" frame error`, err);
                return; // stop the loop on error
            }
            this.rafId = requestAnimationFrame(tick);
        };
        this.rafId = requestAnimationFrame(tick);
    }

    private teardown() {
        this.runId++;
        this.abort?.abort();
        this.abort = null;
        if (this.rafId) { cancelAnimationFrame(this.rafId); this.rafId = 0; }

        const fns = this.cleanups.splice(0).reverse();
        for (const fn of fns) {
            try { fn(); } catch (err) { console.error('Figure cleanup failed', err); }
        }
        this.shadow.replaceChildren();
        this.shadow.adoptedStyleSheets = [];
    }

    private showError(message: string) {
        const p = document.createElement('p');
        p.className = 'figure-error';
        p.textContent = message;
        this.shadow.adoptedStyleSheets = [BASE_SHEET];
        this.shadow.replaceChildren(p);
    }
}

if (!customElements.get('animated-figure-host')) {
    customElements.define('animated-figure-host', FigureHost);
}

// ---------------------------------------------------------------------------
// Component
// ---------------------------------------------------------------------------

/**
 * Holds a figure by registry name. The SVG (and optional CSS / script) are
 * loaded when the element is attached to the DOM and torn down when it is
 * detached, so it works with Chunk's mount/unmount cycle.
 */
export function AnimatedFigure(name: string, attr: Record<string, any> = {}): HTMLElement {
    const host = document.createElement('animated-figure-host') as FigureHost;
    for (const [key, value] of Object.entries(attr)) {
        if (value != null && value !== false) host.setAttribute(key, String(value));
    }
    host.setFigure(name);
    return host;
}
