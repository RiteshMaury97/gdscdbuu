import * as THREE from "three";

type Point = [number, number];
type Segment = [Point, Point];

const PARTS: { color: number; segments: Segment[] }[] = [
  {
    color: 0x4285f4,
    segments: [
      [
        [-1.9, 1.4],
        [-3.3, 0],
      ],
      [
        [-3.3, 0],
        [-1.9, -1.4],
      ],
    ],
  },
  {
    color: 0xea4335,
    segments: [
      [
        [-0.4, 1.5],
        [-0.95, -1.5],
      ],
    ],
  },
  {
    color: 0xfbbc04,
    segments: [
      [
        [0.4, 1.5],
        [0.95, -1.5],
      ],
    ],
  },
  {
    color: 0x34a853,
    segments: [
      [
        [1.9, 1.4],
        [3.3, 0],
      ],
      [
        [3.3, 0],
        [1.9, -1.4],
      ],
    ],
  },
];
const RADIUS = 0.32;

/** Mount the 3D mark in a sized container and return its cleanup function. */
export function mountGdgLogo(container: HTMLElement): () => void {
  const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  container.appendChild(renderer.domElement);
  container.style.touchAction = "pan-y";
  container.style.cursor = "grab";

  const scene = new THREE.Scene();
  scene.background = null;
  const camera = new THREE.PerspectiveCamera(40, 1, 0.1, 100);
  scene.add(new THREE.HemisphereLight(0xffffff, 0x343943, 1.15));
  const sun = new THREE.DirectionalLight(0xffffff, 2.2);
  sun.position.set(-3, 5, 7);
  scene.add(sun);
  const fill = new THREE.DirectionalLight(0xffffff, 0.65);
  fill.position.set(4, -2, 5);
  scene.add(fill);

  const geometries: THREE.BufferGeometry[] = [];
  const materials: THREE.Material[] = [];
  const createMaterial = (color: number) => {
    const value = new THREE.MeshStandardMaterial({
      color,
      roughness: 0.24,
      metalness: 0.12,
    });
    materials.push(value);
    return value;
  };
  const sphere = new THREE.SphereGeometry(RADIUS, 24, 16);
  const cube = new THREE.BoxGeometry(0.18, 0.18, 0.18);
  geometries.push(sphere, cube);

  const addBar = (group: THREE.Group, [a, b]: Segment, mat: THREE.Material) => {
    const start = new THREE.Vector3(a[0], a[1], 0);
    const end = new THREE.Vector3(b[0], b[1], 0);
    const direction = end.clone().sub(start);
    const geometry = new THREE.CylinderGeometry(
      RADIUS,
      RADIUS,
      direction.length(),
      24,
    );
    geometries.push(geometry);
    const bar = new THREE.Mesh(geometry, mat);
    bar.position.copy(start).add(end).multiplyScalar(0.5);
    bar.quaternion.setFromUnitVectors(
      new THREE.Vector3(0, 1, 0),
      direction.normalize(),
    );
    group.add(bar);
    for (const point of [start, end]) {
      const cap = new THREE.Mesh(sphere, mat);
      cap.position.copy(point);
      group.add(cap);
    }
  };

  const logo = new THREE.Group();
  scene.add(logo);
  const parts = PARTS.map(({ color, segments }) => {
    const group = new THREE.Group();
    const mat = createMaterial(color);
    segments.forEach((segment) => addBar(group, segment, mat));
    logo.add(group);
    return group;
  });

  const cubeMaterials = PARTS.map((part) => createMaterial(part.color));
  const cubes = Array.from({ length: 60 }, (_, index) => {
    const mesh = new THREE.Mesh(
      cube,
      cubeMaterials[index % cubeMaterials.length],
    );
    const angle = index * 2.4;
    const radius = 3.6 + (index % 7) * 0.25;
    mesh.position.set(
      Math.cos(angle) * radius,
      ((index * 37) % 60) / 10 - 3,
      Math.sin(angle) * radius - 1,
    );
    scene.add(mesh);
    return mesh;
  });

  let down = false;
  let moved = 0;
  let lastX = 0;
  let spin = 0;
  let burst = 0;
  let pointerX = 0;
  let pointerY = 0;

  const draw = (time: number) => {
    const seconds = time / 1000;
    logo.rotation.y =
      spin +
      (still ? -0.25 : Math.sin(seconds * 0.6) * 0.35 + pointerX * 0.6) +
      window.scrollY * 0.003;
    logo.rotation.x = still ? 0.1 : pointerY * 0.4;
    if (still) burst = 0;
    parts.forEach((part, index) => {
      const direction = index - 1.5;
      part.position.set(
        direction * burst * 1.2,
        still ? 0 : Math.sin(seconds * 1.5 + index) * 0.12,
        Math.sin(index * 2) * burst * 3,
      );
      part.rotation.z = burst * direction;
    });
    burst *= 0.95;
    if (!still)
      cubes.forEach((cubeMesh, index) =>
        cubeMesh.rotation.set(seconds + index, seconds * 0.7 + index, 0),
      );
    renderer.render(scene, camera);
  };

  const onDown = (event: PointerEvent) => {
    down = true;
    moved = 0;
    lastX = event.clientX;
    container.style.cursor = "grabbing";
  };
  const onUp = () => {
    down = false;
    container.style.cursor = "grab";
  };
  const onMove = (event: PointerEvent) => {
    pointerX = event.clientX / window.innerWidth - 0.5;
    pointerY = event.clientY / window.innerHeight - 0.5;
    if (!down) return;
    const delta = event.clientX - lastX;
    spin += delta * 0.01;
    moved += Math.abs(delta);
    lastX = event.clientX;
    if (still) draw(0);
  };
  const onClick = () => {
    if (moved < 6) {
      burst = 1;
      if (still) draw(0);
    }
  };

  container.addEventListener("pointerdown", onDown);
  container.addEventListener("click", onClick);
  window.addEventListener("pointermove", onMove);
  window.addEventListener("pointerup", onUp);
  window.addEventListener("pointercancel", onUp);

  const observer = new ResizeObserver(() => {
    const { clientWidth, clientHeight } = container;
    if (!clientWidth || !clientHeight) return;
    renderer.setSize(clientWidth, clientHeight);
    camera.aspect = clientWidth / clientHeight;
    camera.position.z = Math.max(11, 11 / camera.aspect);
    camera.updateProjectionMatrix();
    draw(0);
  });
  observer.observe(container);
  if (!still) renderer.setAnimationLoop(draw);

  return () => {
    renderer.setAnimationLoop(null);
    observer.disconnect();
    container.removeEventListener("pointerdown", onDown);
    container.removeEventListener("click", onClick);
    window.removeEventListener("pointermove", onMove);
    window.removeEventListener("pointerup", onUp);
    window.removeEventListener("pointercancel", onUp);
    geometries.forEach((geometry) => geometry.dispose());
    materials.forEach((value) => value.dispose());
    renderer.dispose();
    renderer.domElement.remove();
  };
}
