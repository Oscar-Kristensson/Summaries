import type { FigureContext } from "../runtime";
import type * as ThreeNamespace from "three";

export function mountCanvas2D(ctx: FigureContext) {
    const canvas = document.createElement("canvas");
    ctx.stage.append(canvas);
    const g = canvas.getContext("2d")!;
    const size = { w: 0, h: 0 };

    ctx.onResize((w, h) => {
        size.w = w;
        size.h = h;
        canvas.width = Math.round(w * ctx.dpr);
        canvas.height = Math.round(h * ctx.dpr);
        g.setTransform(ctx.dpr, 0, 0, ctx.dpr, 0, 0); // draw in CSS pixels
    });
    return { canvas, g, size };
}

export async function mountThree(ctx: FigureContext) {
    const THREE = await import("three");
    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    renderer.setPixelRatio(ctx.dpr);
    ctx.stage.append(renderer.domElement);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(45, 1, 0.1, 100);

    ctx.onResize((w, h) => {
        renderer.setSize(w, h, false); // false: CSS controls display size
        camera.aspect = w / h;
        camera.updateProjectionMatrix();
    });

    const dispose = () => {
        scene.traverse((o: any) => {
            o.geometry?.dispose();
            const m = o.material;
            (Array.isArray(m) ? m : m ? [m] : []).forEach((mat: any) => {
                for (const v of Object.values(mat))
                    (v as any)?.isTexture && (v as any).dispose();
                mat.dispose();
            });
        });
        renderer.dispose();
        renderer.forceContextLoss();
        renderer.domElement.remove();
    };
    ctx.onCleanup(dispose);

    return { THREE, renderer, scene, camera };
}

export function generateCircleTexture(THREE: typeof ThreeNamespace, size = 64) {
    const canvas = document.createElement("canvas");
    canvas.width = size;
    canvas.height = size;

    const ctx = canvas.getContext("2d");

    if (!ctx) {
        throw new Error("Could not acquire 2D canvas context");
    }

    const half = size / 2;

    ctx.clearRect(0, 0, size, size);
    ctx.beginPath();
    ctx.arc(half, half, half * 0.85, 0, Math.PI * 2);
    ctx.fillStyle = "#ffffff";
    ctx.fill();

    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    return texture;
}

export function createEllipsoidPositions(
    count: number,
    radii: { x: number; y: number; z: number },
): Float32Array {
    const positions = new Float32Array(count * 3);
    const goldenRatio = (1 + Math.sqrt(5)) / 2;
    const angleIncrement = (Math.PI * 2) / goldenRatio;

    for (let i = 0; i < count; i++) {
        // Fibonacci / golden-angle sampling avoids bunching near the poles
        const t = i / Math.max(count - 1, 1);
        const inclination = Math.acos(1 - 2 * t); // phi in [0, PI]
        const azimuth = angleIncrement * i; // theta

        const sinPhi = Math.sin(inclination);
        const x = radii.x * sinPhi * Math.cos(azimuth);
        const y = radii.y * Math.cos(inclination);
        const z = radii.z * sinPhi * Math.sin(azimuth);

        const idx = i * 3;
        positions[idx] = x;
        positions[idx + 1] = y;
        positions[idx + 2] = z;
    }

    return positions;
}

export type AnimationUpdateFn = (
    progress: number,
    elapsedSeconds: number,
) => void;

export interface AnimationStep {
    durationSeconds: number;
    onStart?: () => void;
    update: AnimationUpdateFn;
    onComplete?: () => void;
}

export class AnimationSequence {
    private steps: AnimationStep[] = [];
    private currentIndex = 0;
    private currentElapsed = 0;
    private isPlaying = false;
    private stepStarted = false;

    /**
     * Adds an animation step to the end of the sequence.
     * Returns `this` so calls can be chained.
     */
    add(
        durationSeconds: number,
        update: AnimationUpdateFn,
        onStart?: () => void,
        onComplete?: () => void,
    ): this {
        this.steps.push({
            durationSeconds: Math.max(0, durationSeconds),
            onStart,
            update,
            onComplete,
        });
        return this;
    }

    /** Starts or resumes playback from the current position. */
    play(): void {
        if (this.steps.length === 0) return;
        if (this.isFinished) {
            this.reset();
        }
        this.isPlaying = true;
    }

    /** Pauses playback while keeping current progress. */
    pause(): void {
        this.isPlaying = false;
    }

    /** Resets the sequence back to the start without clearing added steps. */
    reset(): void {
        this.currentIndex = 0;
        this.currentElapsed = 0;
        this.isPlaying = false;
        this.stepStarted = false;
    }

    /** Clears all steps and resets state. */
    clear(): void {
        this.reset();
        this.steps = [];
    }

    get active(): boolean {
        return this.isPlaying && !this.isFinished;
    }

    get isFinished(): boolean {
        return this.currentIndex >= this.steps.length;
    }

    /**
     * Advance the sequence by `deltaSeconds` (e.g., from requestAnimationFrame or a game loop).
     * Handles frame deltas larger than a single step's remaining duration.
     */
    tick(deltaSeconds: number): void {
        if (!this.isPlaying || deltaSeconds < 0) return;

        let remainingDelta = deltaSeconds;

        while (remainingDelta > 0 && this.currentIndex < this.steps.length) {
            const step = this.steps[this.currentIndex];

            if (!this.stepStarted) {
                this.stepStarted = true;
                step.onStart?.();
            }

            // Instant step (0s duration)
            if (step.durationSeconds === 0) {
                step.update(1, 0);
                step.onComplete?.();
                this.currentIndex++;
                this.currentElapsed = 0;
                this.stepStarted = false;
                continue;
            }

            const timeLeftInStep = step.durationSeconds - this.currentElapsed;

            if (remainingDelta < timeLeftInStep) {
                this.currentElapsed += remainingDelta;
                const progress = Math.min(
                    1,
                    this.currentElapsed / step.durationSeconds,
                );
                step.update(progress, this.currentElapsed);
                remainingDelta = 0;
            } else {
                // Finish current step and carry leftover time into the next step
                remainingDelta -= timeLeftInStep;
                step.update(1, step.durationSeconds);
                step.onComplete?.();
                this.currentIndex++;
                this.currentElapsed = 0;
                this.stepStarted = false;
            }
        }

        if (this.currentIndex >= this.steps.length) {
            this.isPlaying = false;
        }
    }
}

/**
 * Smooth Hermite interpolation between `edge0` and `edge1`.
 * Returns a clamped value in [0, 1] with zero derivative (ease-in/ease-out) at both edges.
 */
export function smoothstep(edge0: number, edge1: number, x: number): number {
    if (edge0 === edge1) {
        return x >= edge1 ? 1 : 0;
    }

    const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
    return t * t * (3 - 2 * t);
}

/**
 * Smoothly interpolates between `start` and `end` as `t` moves from `0` to `1`.
 */
export function smoothLerp(start: number, end: number, t: number): number {
    const eased = smoothstep(0, 1, t);
    return start + (end - start) * eased;
}
