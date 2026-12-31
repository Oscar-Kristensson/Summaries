export function randint(min: number, max: number): number {
    const minCeiled = Math.ceil(min);
    const maxFloored = Math.floor(max);
    return Math.floor(Math.random() * (maxFloored - minCeiled + 1)) + minCeiled;
}

export function max<T>(a: T, b: T): T {
    if (a > b) return a;
    else return b;
}
export function min<T>(a: T, b: T): T {
    if (a < b) return a;
    else return b;
}

export function oneOf(value: any, allowedValues: any[]): boolean {
    for (let i = 0; i < allowedValues.length; i++) {
        if (value === allowedValues[i]) {
            return true;
        }
    }

    return false;
}

export function capitalizeFirstLetter(word: string): string {
    return word.charAt(0).toUpperCase() + word.slice(1);
}

export function compatibleVersions(found: string, supported: string): boolean {
    const [fMaj, fMin] = found.split(".").map(Number);
    const [sMaj, sMin] = supported.split(".").map(Number);
    if (Number.isNaN(fMaj) || Number.isNaN(fMin)) return false;
    if (fMaj !== sMaj) return false;
    return sMaj === 0 ? fMin === sMin : fMin <= sMin; // 0.x: minor is breaking
}

export function attachData(
    element: HTMLElement,
    tag: string,
    value: any,
): HTMLElement {
    element.dataset[tag] = value;
    return element;
}

export function currentElement(
    scroller: HTMLElement,
    selector: string = "[data-pos]",
): { el: HTMLElement; index: number } | undefined {
    const top = scroller.getBoundingClientRect().top;
    const matches = scroller.querySelectorAll<HTMLElement>(selector);

    for (const [index, el] of matches.entries()) {
        if (el.getBoundingClientRect().bottom > top) {
            return { el, index };
        }
    }

    return undefined;
}

export async function sha256Hex(input: string) {
    const data = new TextEncoder().encode(input);
    const hashBuffer = await crypto.subtle.digest("SHA-256", data);
    const hashArray = Array.from(new Uint8Array(hashBuffer));
    return hashArray.map((b) => b.toString(16).padStart(2, "0")).join("");
}

export function throttle<T extends (...args: unknown[]) => void>(
    fn: T,
    waitMs: number,
) {
    let lastCall = 0;
    let timeoutId: ReturnType<typeof setTimeout> | undefined;

    return (...args: Parameters<T>) => {
        const now = Date.now();
        const remaining = waitMs - (now - lastCall);

        if (remaining <= 0) {
            if (timeoutId) {
                clearTimeout(timeoutId);
                timeoutId = undefined;
            }
            lastCall = now;
            fn(...args);
        } else if (!timeoutId) {
            timeoutId = setTimeout(() => {
                lastCall = Date.now();
                timeoutId = undefined;
                fn(...args);
            }, remaining);
        }
    };
}

export function debounce<T extends (...args: unknown[]) => void>(
    fn: T,
    waitMs: number,
) {
    let timeoutId: ReturnType<typeof setTimeout> | undefined;

    return (...args: Parameters<T>) => {
        if (timeoutId !== undefined) {
            clearTimeout(timeoutId);
        }

        timeoutId = setTimeout(() => {
            timeoutId = undefined;
            fn(...args);
        }, waitMs);
    };
}
