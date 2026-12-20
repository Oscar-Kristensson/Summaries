// ---------------------------------------------------------------------------
// Public types
// ---------------------------------------------------------------------------

export type Cleanup = () => void;

export interface FigureMeta {
    /** CSS aspect-ratio, e.g. "4 / 3". Applied to the host to avoid layout shift. */
    aspectRatio?: string;
}

export interface FigureContext {
    host: HTMLElement;
    root: ShadowRoot;
    stage: HTMLElement;          // <div class="stage"> in the shadow root; mount canvases here
    readonly svg: SVGSVGElement; // getter: throws if the figure has no SVG
    signal: AbortSignal;
    reducedMotion: boolean;
    dpr: number;
    frame(cb: (t: number, dt: number) => void): void;
    onResize(cb: (w: number, h: number) => void): void;  // fires once immediately, then on change
    onCleanup(fn: Cleanup): void;
}

export type FigureSetup = (ctx: FigureContext) => void | Cleanup | Promise<void | Cleanup>;

/** What a figure.ts module may export: a default setup function and optional meta. */
export interface FigureModule {
    default: FigureSetup;
    meta?: FigureMeta;
}

/** Loader description for one figure. Passed to registerFigure(). */
export interface FigureDef {
    svg?:    () => Promise<string>;
    css?:    () => Promise<string> | undefined;
    script?: () => Promise<FigureModule> | undefined;
    styles?: Array<string>; // names of stylesheets registered with registerStylesheet()
    aspectRatio?: string;
}

// ---------------------------------------------------------------------------
// Registry: figures must be registered explicitly via registerFigure()
// ---------------------------------------------------------------------------

const registry = new Map<string, FigureDef>();

/**
 * Registers a figure
 */
export function registerFigure(name: string, def: FigureDef): void {
    if (registry.has(name)) console.warn(`Figure "${name}" registered twice; overriding`);
    registry.set(name, def);
}


export function getFigureDefinition(name: string) : FigureDef | undefined {
    return registry.get(name);
}

export function hasFigure(name: string) {
    return registry.has(name);
}
