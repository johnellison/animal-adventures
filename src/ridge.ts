import * as T from "three";
import { finish, stationCount } from "./climb";

// The same continuous surface positions the runners, track and scenery.
export function altitude(x: number) {
  const d = Math.min(x, finish);
  return d * 0.255 + Math.sin(d * 0.12) * 0.55 + Math.sin(d * 0.051) * 0.9;
}
export const bend = (x: number) => 1.6 * Math.sin(x * 0.066);
export const slope = (x: number) =>
  Math.atan((altitude(x + 0.2) - altitude(x - 0.2)) / 0.4);
const mix = (a: number, b: number, t: number) =>
  new T.Color(a).lerp(new T.Color(b), T.MathUtils.clamp(t, 0, 1));
const V = T.Vector3;
function sky() {
  const c = document.createElement("canvas");
  c.width = 1536;
  c.height = 1024;
  const ctx = c.getContext("2d")!;
  const g = ctx.createLinearGradient(0, 0, 0, 810);
  for (const [t, h] of [
    [0, "#267ea9"],
    [0.27, "#75c8d8"],
    [0.52, "#ffe3aa"],
    [0.7, "#ffbb8c"],
    [1, "#ffebc9"],
  ] as const)
    g.addColorStop(t, h);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 1536, 1024);
  const haze = ctx.createRadialGradient(1120, 308, 26, 1120, 308, 456);
  haze.addColorStop(0, "#fffacb");
  haze.addColorStop(0.23, "#ffe79bc4");
  haze.addColorStop(1, "#ffdf8d00");
  ctx.fillStyle = haze;
  ctx.fillRect(0, 0, c.width, c.height);
  const texture = new T.CanvasTexture(c);
  texture.colorSpace = T.SRGBColorSpace;
  return texture;
}
export function ridge(scene: T.Scene) {
  let seed = 31415;
  const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  scene.background = sky();
  scene.fog = new T.FogExp2(0xffe6ca, 0.021);
  const light = new T.DirectionalLight(0xffedc0, 2.25);
  light.position.set(7, 10, 4);
  const rim = new T.DirectionalLight(0xffc47b, 2.4);
  rim.position.set(5, 4, -9);
  scene.add(light, rim, new T.HemisphereLight(0xfffafa, 0xbcbde7, 1.62));
  // Batch the static scenery into faceted triangles to keep draw calls low.
  function surface(parent: T.Group | T.Scene, unlit = false) {
    const vertices: number[] = [],
      colors: number[] = [];
    function tri(a: T.Vector3, b: T.Vector3, c: T.Vector3, color: T.Color) {
      for (const p of [a, b, c]) {
        vertices.push(p.x, p.y, p.z);
        colors.push(color.r, color.g, color.b);
      }
    }
    function finishMesh() {
      const g = new T.BufferGeometry();
      g.setAttribute("position", new T.Float32BufferAttribute(vertices, 3));
      g.setAttribute("color", new T.Float32BufferAttribute(colors, 3));
      g.computeVertexNormals();
      const opts = { vertexColors: true, side: T.DoubleSide };
      parent.add(
        new T.Mesh(
          g,
          unlit
            ? new T.MeshBasicMaterial({ ...opts, fog: false })
            : new T.MeshLambertMaterial(opts),
        ),
      );
    }
    return { tri, finishMesh };
  }
  const distant = new T.Group();
  scene.add(distant);
  const peaks = surface(distant, true);
  // Several ridges with separate depths, snowy faces and blue shaded gullies.
  for (let row = 0; row < 3; row++) {
    const z = -114 + row * 30;
    for (let i = -4; i < 10; i++) {
      const x = i * 24 + rand() * 14;
      const h = (18 + rand() * 22) * (1 - row * 0.24);
      const base = -16 - row * 1.5;
      const radius = 22 + rand() * 19;
      const top = new V(x, h + base, z);
      const ring = Array.from({ length: 12 }, (_, j) => {
        const theta = (j * Math.PI) / 6;
        const b = new V(
          x + radius * Math.cos(theta),
          base - 10,
          z + Math.sin(theta) * radius * 0.49,
        );
        const mid = top.clone().lerp(b, 0.18 + rand() * 0.18);
        mid.x += rand() * 3 - 1.5;
        return { b, mid };
      });
      for (let j = 0; j < 12; j++) {
        const a = ring[j],
          b = ring[(j + 1) % 12];
        const bright = (a.b.x + b.b.x) * 0.5 > x;
        const snow = bright ? 0xfff5d4 : 0xbbd7e7;
        const rock = bright
          ? [0xddb8a3, 0x98abb9, 0x517f8c][row]
          : [0xa5a6be, 0x748eaa, 0x38617a][row];
        const tint = new T.Color(rock).multiplyScalar(0.82 + rand() * 0.32);
        peaks.tri(
          top,
          a.mid,
          b.mid,
          row === 2
            ? tint
            : new T.Color(snow).multiplyScalar(0.87 + rand() * 0.17),
        );
        peaks.tri(a.mid, b.mid, a.b, tint);
        peaks.tri(b.mid, b.b, a.b, tint.clone().multiplyScalar(0.84));
      }
    }
  }
  peaks.finishMesh();
  const land = surface(scene);
  // A ribbon of sunlit earth across moss, exposed stone and the snow line.
  const cuts = [-28, -14, -8, -5.1, -3.35, -3, -0.1, 0.1, 3, 3.35, 4.5, 6, 9];
  let last: T.Vector3[] = [];
  for (let x = -24; x <= finish + 26; x++) {
    const points = cuts.map((z) => {
      const off = Math.max(0, Math.abs(z) - 3.4);
      return new V(
        x,
        altitude(x) -
          off * (z > 0 ? 1.05 : 0.65) +
          rand() * Math.min(0.02 + off * 0.46, 2),
        bend(x) + z + (Math.abs(z) > 2 ? rand() * 0.23 : 0),
      );
    });
    if (last.length)
      for (let j = 1; j < cuts.length; j++) {
        const edge = j === 5 || j === 9,
          dirt = j >= 6 && j <= 8;
        const green = mix(0x85ac44, 0x887565, (x - 65) / 69);
        const snow = T.MathUtils.clamp((x - 143 + rand() * 19) / 53, 0, 1);
        const col = dirt
          ? mix(j === 7 ? 0xd19954 : 0xc9874c, 0xb2b6bd, snow)
          : edge
            ? mix(0xffc25f, 0xeefaff, snow)
            : (j > 10 || j <= 3 ? new T.Color(0x675260) : green).lerp(
                new T.Color(0xd8edff),
                snow,
              );
        col.multiplyScalar(0.89 + rand() * 0.14);
        land.tri(last[j - 1], last[j], points[j - 1], col);
        land.tri(
          points[j],
          points[j - 1],
          last[j],
          col.multiplyScalar(0.95 + rand() * 0.08),
        );
      }
    last = points;
  }
  land.finishMesh();
  const stone = new T.DodecahedronGeometry(1);
  const pine = new T.ConeGeometry(1, 1, 7),
    trunk = new T.CylinderGeometry(0.78, 1, 1, 7),
    box = new T.BoxGeometry();
  // Short batches let the camera skip forest sections far behind the runner.
  const batches = new Map<
    string,
    { geom: T.BufferGeometry; items: { matrix: T.Matrix4; color: T.Color }[] }
  >();
  const helper = new T.Object3D();
  function add(
    shape: T.BufferGeometry,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    color: number | T.Color,
    rotation = 0,
    az = 0,
  ) {
    helper.position.set(x, y, z);
    helper.scale.set(w, h, d);
    helper.rotation.set(0, az, rotation);
    helper.updateMatrix();
    const key = shape.uuid + "-" + Math.floor(x / 22);
    if (!batches.has(key)) batches.set(key, { geom: shape, items: [] });
    batches
      .get(key)!
      .items.push({ matrix: helper.matrix.clone(), color: new T.Color(color) });
  }
  for (let i = 0; i < 600; i++) {
    const x = rand() * 286 - 18,
      side = rand() < 0.66 ? -1 : 1;
    const dz = side < 0 ? 4.3 + rand() * 12 : 3.7 + rand() * 2.3;
    const z = bend(x) + side * dz,
      y = altitude(x) - (dz - 3.4) * (side < 0 ? 0.55 : 0.98);
    const snow = T.MathUtils.clamp((x - 142 + rand() * 16) / 49, 0, 1);
    const size = 0.25 + rand() * 0.96;
    add(
      stone,
      x,
      y - 0.26,
      z,
      size,
      size * 0.8,
      size,
      mix(0x746759, 0xd9edf8, snow),
      rand(),
      rand() * 6,
    );
    if (side < 0 && rand() > 0.28 && x < 210) {
      const h = 1.7 + rand() * 5.6;
      add(trunk, x, y + 0.05, z, 0.14, h * 0.7, 0.14, 0x56372c);
      for (let j = 0; j < 3; j++) {
        const r = h * (0.23 - j * 0.04),
          cy = y + h * (0.33 + j * 0.21);
        add(
          pine,
          x,
          cy,
          z,
          r,
          h * 0.55,
          r,
          [0x0a5452, 0x15745b, 0x519343][j],
          0,
          x,
        );
        if (snow > 0.18)
          add(
            pine,
            x,
            cy + h * 0.072,
            z,
            r * 0.84,
            h * 0.49,
            r,
            0xe7f5ff,
            0,
            x,
          );
      }
    }
  }
  for (let i = 0; i < 1150; i++) {
    const x = rand() * 260 - 10;
    const z = (rand() < 0.5 ? -1 : 1) * (2.72 + rand() * 1.02);
    const s = 0.04 + rand() * 0.15;
    add(
      stone,
      x,
      altitude(x) + 0.025,
      z + bend(x),
      s,
      0.55 * s,
      s,
      x > 161 ? 0xf4f7ee : rand() < 0.5 ? 0xc69554 : 0x91724b,
      0,
      x,
    );
    if (x < 135 && Math.abs(z) > 3.2) {
      add(
        pine,
        x,
        altitude(x) + 0.11,
        z + bend(x),
        0.08,
        0.48,
        0.09,
        0x619a2d,
        rand() - 0.5,
      );
      if (i % 3 === 0)
        add(
          stone,
          x,
          altitude(x) + 0.34,
          z + bend(x),
          0.1,
          0.09,
          0.1,
          i % 2 ? 0xffc228 : 0xff7051,
        );
    }
  }
  for (let x = 0; x < finish; x += 3) {
    add(
      box,
      x,
      altitude(x) + 0.043,
      bend(x),
      1.48,
      0.03,
      0.12,
      0xfff5c9,
      slope(x),
    );
  }
  for (let x = 20; x <= finish; x += 20) {
    const top = x === finish;
    for (const side of [-1, 1]) {
      const y = altitude(x),
        z = bend(x) + 3.35 * side;
      add(
        trunk,
        x,
        y + (top ? 3 : 0.88),
        z,
        0.075,
        top ? 6 : 1.9,
        0.075,
        0x623620,
      );
      add(stone, x, y + (top ? 6 : 1.82), z, 0.14, 0.15, 0.14, 0xffbe28);
      if (!top)
        add(
          box,
          x + 0.5,
          y + 1.45,
          z,
          1,
          0.52,
          0.06,
          side > 0 ? 0xf55a25 : 0x058b95,
        );
    }
  }
  for (let j = 0; j < 14; j++)
    for (let k = 0; k < 2; k++) {
      const z = bend(finish) - 3.25 + j * 0.5;
      add(
        box,
        finish,
        altitude(finish) + 5.24 + k * 0.48,
        z,
        0.15,
        0.48,
        0.5,
        (j + k) % 2 ? 0x153a42 : 0xfff2cb,
      );
      add(
        box,
        finish - 0.75 + k * 0.5,
        altitude(finish - 0.75 + k * 0.5) + 0.055,
        z,
        0.5,
        0.04,
        0.5,
        (j + k) % 2 ? 0x153a42 : 0xfff2cb,
        slope(finish - 0.75 + k * 0.5),
      );
    }
  for (const { geom, items } of batches.values()) {
    const inst = new T.InstancedMesh(
      geom,
      new T.MeshLambertMaterial({ flatShading: true }),
      items.length,
    );
    items.forEach(({ matrix, color }, i) => {
      inst.setMatrixAt(i, matrix);
      inst.setColorAt(i, color);
    });
    scene.add(inst);
  }
  const logShape = new T.CylinderGeometry(0.205, 0.205, 6.4, 12);
  const bark = new T.MeshLambertMaterial({ color: 0x74361f });
  const wood = new T.MeshLambertMaterial({ color: 0xffcd76 });
  const shape = new T.Shape();
  for (let j = 0; j < 10; j++) {
    const a = (j * Math.PI) / 5,
      r = j % 2 ? 0.37 : 0.72;
    const p = [Math.sin(a) * r, Math.cos(a) * r] as const;
    if (j) shape.lineTo(...p);
    else shape.moveTo(...p);
  }
  shape.closePath();
  const gem = new T.ExtrudeGeometry(shape, {
    depth: 0.16,
    bevelSize: 0.055,
    bevelThickness: 0.065,
    bevelSegments: 1,
  });
  const gold = new T.MeshStandardMaterial({
    color: 0xffca18,
    emissive: 0xc56a00,
    emissiveIntensity: 0.47,
    roughness: 0.45,
  });
  const hurdles = Array.from({ length: stationCount }, () => {
    const marker = new T.Group();
    scene.add(marker);
    const pile = Array.from({ length: 4 }, (_, i) => {
      const log = new T.Mesh(logShape, bark);
      log.rotation.x = Math.PI / 2;
      const branch = new T.Group();
      branch.position.y = 0.205 + i * 0.398;
      branch.add(log);
      const end = new T.Mesh(new T.CircleGeometry(0.158, 12), wood);
      end.position.z = 3.21;
      branch.add(end);
      marker.add(branch);
      return branch;
    });
    const star = new T.Mesh(gem, gold);
    star.position.set(0, 2.87, 1.55);
    marker.add(star);
    return { star, pile, marker };
  });
  return { distant, hurdles };
}
