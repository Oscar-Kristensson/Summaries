

export function drawStroke(element: Element, delay: number, duration: number) {
    if (!(element instanceof SVGPathElement)) {
        console.warn("Wire was not a path!");
        return;
    }

    const length = element.getTotalLength();

    // Set CSS variables dynamically
    element.style.setProperty('--path-length', `${length}px`);
    element.style.strokeDasharray = `${length}px`;
    element.style.strokeDashoffset = `-${length}px`;
    element.style.animation = `draw-line ${duration}ms ease-out forwards ${delay}s`;
}
