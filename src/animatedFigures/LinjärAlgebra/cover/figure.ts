import {
    mountThree,
    generateCircleTexture,
    createEllipsoidPositions,
    AnimationSequence,
    smoothLerp,
} from "../../shared/helpers";
import type * as ThreeNamespace from "three";

import type { FigureSetup } from "../../runtime";
import { h } from "../../../framework";

// export const meta = { aspectRatio: "16 / 9" };

const setup: FigureSetup = async (ctx) => {
    const { THREE, renderer, scene, camera } = await mountThree(ctx);

    const gradientContainer = h("div", { class: "gradient" }, []);
    ctx.stage.appendChild(gradientContainer);

    const rotationRadius: number = 6;
    camera.position.y = 3;
    camera.lookAt(new THREE.Vector3(0, 0, 0));

    const ambient = new THREE.AmbientLight(0xffffff, 0.5);
    const dirLight = new THREE.DirectionalLight(0xffffff, 2);
    dirLight.position.set(4, 6, 3);
    scene.add(ambient, dirLight);

    const count = 2000;
    const positions = new Float32Array(count * 3);

    for (let i = 0; i < count; i++) {
        positions[i * 3 + 0] = i;
        positions[i * 3 + 1] = i;
        positions[i * 3 + 2] = 0;
    }

    const geometry2 = new THREE.BufferGeometry();
    geometry2.setAttribute("position", new THREE.BufferAttribute(positions, 3));

    const size = 20;
    const divisions = 20;
    const colorCenterLine = 0x7d7d7d;
    const colorGrid = 0x7d7d7d;

    const gridHelper = new THREE.GridHelper(
        size,
        divisions,
        colorCenterLine,
        colorGrid,
    );

    scene.add(gridHelper);

    // Define a vector from origin to target (or use a raw velocity/force vector)
    const origin = new THREE.Vector3(0, 0, 0);
    const target = new THREE.Vector3(1, 0, 0);

    const delta = new THREE.Vector3().subVectors(target, origin);
    const length = delta.length();

    const arrows: ThreeNamespace.ArrowHelper[] = [];
    [
        { vec: new THREE.Vector3(1, 0, 0), color: 0xf83838 },
        { vec: new THREE.Vector3(0, 1, 0), color: 0x4ef838 },
        { vec: new THREE.Vector3(0, 0, 1), color: 0x4538f8 },
    ].forEach(({ vec, color }) => {
        arrows.push(
            new THREE.ArrowHelper(
                vec, // Normalized direction Vector3
                origin, // Start position Vector3
                length, // Arrow length in world units
                color, // Hex color
                0.25, // Optional: headLength (defaults to length * 0.2)
                0.15, // Optional: headWidth (defaults to headLength * 0.2)
            ),
        );
    });

    // Generate ellipsoid points
    const ellipsoidPositions = createEllipsoidPositions(1500, {
        x: 2.5,
        y: 1.2,
        z: 1.8,
    });

    const ellipsoidGeometry = new THREE.BufferGeometry();
    ellipsoidGeometry.setAttribute(
        "position",
        new THREE.BufferAttribute(ellipsoidPositions, 3),
    );

    const circleTexture = generateCircleTexture(THREE);

    const ellipsoidMaterial = new THREE.PointsMaterial({
        color: 0x38bdf8,
        size: 0.06,
        map: circleTexture,
        transparent: true,
    });

    const ellipsoidPoints = new THREE.Points(
        ellipsoidGeometry,
        ellipsoidMaterial,
    );
    arrows.forEach((arrow) => ellipsoidPoints.add(arrow));

    scene.add(ellipsoidPoints);

    ellipsoidPoints.translateY(2);

    const axisX = new THREE.Vector3(1, 0, 0);
    const axisY = new THREE.Vector3(0, 1, 0);

    const deltaQuat = new THREE.Quaternion();
    let startQuat = new THREE.Quaternion();

    const seq = new AnimationSequence()
        .add(
            2,

            (progress: number) => {
                const angleX = smoothLerp(0, Math.PI * 0.8, progress);
                deltaQuat.setFromAxisAngle(axisX, angleX);

                ellipsoidPoints.quaternion.copy(deltaQuat).multiply(startQuat);
            },
            () => {
                startQuat = ellipsoidPoints.quaternion.clone();
            },
        )
        .add(0.5, () => {})
        .add(
            2,
            (progress) => {
                const angleY = smoothLerp(0, Math.PI * 1.2, progress);
                deltaQuat.setFromAxisAngle(axisY, angleY);
                ellipsoidPoints.quaternion.copy(deltaQuat).multiply(startQuat);
            },
            () => {
                startQuat = ellipsoidPoints.quaternion.clone();
            },
            () => {
                console.log("Slide finished!");
            },
        )
        .add(0.5, () => {})
        .add(
            2,
            (progress) => {
                ellipsoidPoints.scale.setX(smoothLerp(1, 0, progress));
            },
            () => {
                startQuat = ellipsoidPoints.quaternion.clone();
            },
            () => {
                console.log("Slide finished!");
            },
        );

    seq.play();

    ctx.frame((t, dt) => {
        if (ctx.reducedMotion) {
            camera.position.x = rotationRadius;
            camera.position.z = rotationRadius;
            camera.lookAt(new THREE.Vector3(0, 2, 0));
        } else {
            camera.position.x = rotationRadius * Math.cos(t / 6000);
            camera.position.z = rotationRadius * Math.sin(t / 6000);
            camera.lookAt(new THREE.Vector3(0, 2, 0));
            seq.tick(dt / 1000);
        }
        // ellipsoidPoints.rotateOnAxis(axisX, Math.PI / 2000);

        renderer.render(scene, camera);
    });
};
export default setup;
