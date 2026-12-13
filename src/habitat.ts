import * as T from "three";

// A miniature foreground in the same coordinate system as the animal.
// Keep the middle clear so even the smallest guesses are visible.
export function scenery(index: number) {
  const root = new T.Group();
  let seed = index + 19;
  function rand() {
    return (seed = (seed * 16807) % 2147483647) / 2147483647;
  }
  const minerals = [0x747858, 0x164254, 0xc67948, 0x536944, 0x987242];
  const foliage = [0x819137, 0x449882, 0xdcaa52, 0x53a444, 0x93a034];
  const stone = new T.DodecahedronGeometry(1, 0);
  const blade = new T.OctahedronGeometry(1);
  const leaves = new T.InstancedMesh(
    blade,
    new T.MeshStandardMaterial({ roughness: 0.91, flatShading: true }),
    56,
  );
  const rocks = new T.InstancedMesh(
    stone,
    new T.MeshStandardMaterial({ flatShading: true }),
    16,
  );
  const dummy = new T.Object3D();
  for (let k = 0; k < 16; k++) {
    const side = k % 2 ? 1 : -1;
    const x = side * (0.79 + rand() * 0.44),
      y = -0.76 + rand() * 0.12;
    dummy.position.set(x, y, 0.75 - rand() * 0.23);
    const scale = 0.06 + rand() * 0.13;
    dummy.scale.set(scale, scale * 0.58, scale * 0.72);
    dummy.rotation.set(0.23, 0.5 * rand(), 0.4 * rand());
    dummy.updateMatrix();
    rocks.setMatrixAt(k, dummy.matrix);
    rocks.setColorAt(
      k,
      new T.Color(minerals[index]).multiplyScalar(0.6 + rand() * 0.65),
    );
    if (k >= 8) continue;
    for (let j = 0; j < 7; j++) {
      const a = (j / 6 - 0.5) * 2.3;
      const h = (0.45 + rand() * 0.66) * [0.2, 0.28, 0.13, 0.27, 0.28][index];
      dummy.scale.set([0.015, 0.038, 0.009, 0.065, 0.042][index], h, 0.019);
      dummy.position.set(x - h * Math.sin(a), y + h * Math.cos(a), 0.82);
      dummy.rotation.set(rand() * 0.45, rand(), a);
      dummy.updateMatrix();
      leaves.setMatrixAt(k * 7 + j, dummy.matrix);
      leaves.setColorAt(
        k * 7 + j,
        new T.Color(foliage[index]).multiplyScalar(0.45 + rand() * 0.85),
      );
    }
  }
  root.add(leaves, rocks);
  const specks = new T.BufferGeometry(),
    positions: number[] = [];
  for (let i = 0; i < 85; i++)
    positions.push(
      (rand() - 0.5) * 3,
      (rand() - 0.5) * 1.9,
      (rand() - 0.5) * 2.1,
    );
  specks.setAttribute("position", new T.Float32BufferAttribute(positions, 3));
  const bubbles = index === 1;
  const particles = new T.Points(
    specks,
    new T.PointsMaterial({
      size: bubbles ? 3.3 : 2.4,
      color: bubbles ? 0xc4faff : 0xffec9c,
      transparent: true,
      opacity: 0.72,
      depthWrite: false,
    }),
  );
  root.add(particles);
  const plane = document.createElement("canvas");
  plane.width = 256;
  plane.height = 128;
  const c = plane.getContext("2d")!;
  c.scale(2, 1);
  const g = c.createRadialGradient(64, 64, 0, 64, 64, 64);
  g.addColorStop(0, "#180e09ce");
  g.addColorStop(0.5, "#180e0970");
  g.addColorStop(1, "#180e0900");
  c.fillStyle = g;
  c.fillRect(0, 0, 128, 128);
  const shadow = new T.Mesh(
    new T.PlaneGeometry(2.18, 0.36),
    new T.MeshBasicMaterial({
      map: new T.CanvasTexture(plane),
      transparent: true,
      depthWrite: false,
    }),
  );
  shadow.position.set(0, -0.56, -1.5);
  shadow.visible = !bubbles;
  root.add(shadow);
  return {
    root,
    animate(time: number, turn: number, arrival: number, scale: number) {
      const attr = specks.getAttribute("position");
      for (let i = 0; i < attr.count; i++) {
        const y =
          ((positions[i * 3 + 1] + 1 + time * (bubbles ? 0.19 : 0.055)) % 2) -
          1;
        attr.setXY(i, positions[i * 3] + 0.047 * Math.sin(time + i), y);
      }
      attr.needsUpdate = true;
      particles.material.opacity = 0.51 + Math.sin(time * 2) * 0.19;
      const offset = 0.054 * Math.sin(turn);
      rocks.position.x = leaves.position.x = offset;
      leaves.rotation.z = Math.sin(time * 1.23) * 0.015;
      leaves.position.y = rocks.position.y = -arrival * 0.4;
      shadow.position.y = -0.56 * scale;
      shadow.scale.x = scale;
    },
  };
}
