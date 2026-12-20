import * as T from "three";
import {
  finish,
  stationCount,
  iceStations,
  boostStations,
  fireStations,
} from "./climb";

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
function sky(theme = 0) {
  const c = document.createElement("canvas");
  c.width = 1536;
  c.height = 1024;
  const ctx = c.getContext("2d")!;
  const g = ctx.createLinearGradient(0, 0, 0, 810);
  const palette =
    theme === 2
      ? ["#142652", "#455099", "#a794df", "#ff9f98", "#ffe7bf"]
      : theme === 1
        ? ["#095978", "#43b2c0", "#acf3e9", "#f8f9d8", "#baeae5"]
        : ["#277ca7", "#83cbd5", "#ffe3aa", "#ffbb8c", "#ffebc9"];
  [0, 0.27, 0.52, 0.7, 1].forEach((t, i) => g.addColorStop(t, palette[i]));
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 1536, 1024);
  const haze = ctx.createRadialGradient(1120, 308, 26, 1120, 308, 456);
  haze.addColorStop(0, "#fffacb");
  haze.addColorStop(0.23, "#ffe79bc4");
  haze.addColorStop(1, "#ffdf8d00");
  ctx.fillStyle = haze;
  ctx.fillRect(0, 0, c.width, c.height);
  if (theme === 2) {
    for (let i = 1; i <= 360; i++) {
      ctx.fillStyle = i % 5 ? "#ffffff99" : "#fff6be";
      ctx.beginPath();
      ctx.arc(
        (i * 5783) % 1536,
        (i * i * 127) % 474,
        i % 6 ? 0.95 : 2.2,
        0,
        Math.PI * 2,
      );
      ctx.fill();
    }
    for (let i = 0; i < 90; i++) {
      ctx.strokeStyle =
        "rgba(84,255,225," + (0.008 + 0.018 * (1 - i / 90)) + ")";
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(0, 85 - i * 1.8);
      ctx.bezierCurveTo(650, 570 - i * 3, 630, -220 + i, 1536, 280 - i * 2);
      ctx.stroke();
    }
  }
  const texture = new T.CanvasTexture(c);
  texture.colorSpace = T.SRGBColorSpace;
  return texture;
}
export function ridge(scene: T.Scene) {
  let seed = 31415;
  const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const skies = [sky(), sky(1), sky(2)];
  scene.background = skies[0];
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
      return g;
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
  const cuts = [
    -28, -14, -8, -5.1, -3.35, -3, -0.1, 0.1, 3, 3.35, 4.5, 6, 9, 9.1,
  ];
  let last: T.Vector3[] = [];
  for (let x = -24; x <= finish + 26; x++) {
    const points = cuts.map((z) => {
      const off = Math.max(0, Math.abs(z) - 3.4);
      return new V(
        x,
        altitude(x) -
          off * (z > 9 ? 6 : z > 0 ? 1.05 : 0.65) +
          rand() * Math.min(0.02 + off * 0.46, 2),
        bend(x) + z + (Math.abs(z) > 2 ? rand() * 0.23 : 0),
      );
    });
    if (last.length)
      for (let j = 1; j < cuts.length; j++) {
        const edge = j === 5 || j === 9,
          dirt = j >= 6 && j <= 8;
        const green = mix(0x85ac44, 0x887565, (x - 155) / 106);
        const snow = T.MathUtils.clamp((x - 286 + rand() * 22) / 78, 0, 1);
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
  const ground = land.finishMesh();
  const original = ground.getAttribute("color");
  const palettes = [
    original,
    ...[1, 2, 3].map((theme) => {
      const attr = original.clone(),
        pos = ground.getAttribute("position");
      const color = new T.Color();
      for (let i = 0; i < attr.count; i++) {
        const z = Math.abs(pos.getZ(i) - bend(pos.getX(i)));
        color.fromBufferAttribute(original, i);
        const target =
          theme === 3
            ? z < 3
              ? 0x554883
              : 0x28325b
            : theme === 2
              ? z < 3
                ? 0x99bee3
                : 0xc6e8ff
              : z < 3
                ? 0x9a845b
                : 0x1c8981;
        color.lerp(
          new T.Color(target),
          theme === 3 ? 0.9 : theme === 2 ? 0.75 : 0.6,
        );
        attr.setXYZ(i, color.r, color.g, color.b);
      }
      return attr;
    }),
  ];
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
  for (let i = 0; i < 980; i++) {
    const x = rand() * (finish + 46) - 18,
      side = rand() < 0.66 ? -1 : 1;
    const dz = side < 0 ? 4.3 + rand() * 12 : 3.7 + rand() * 2.3;
    const z = bend(x) + side * dz,
      y = altitude(x) - (dz - 3.4) * (side < 0 ? 0.55 : 0.98);
    const snow = T.MathUtils.clamp((x - 285 + rand() * 18) / 70, 0, 1);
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
    if (side < 0 && rand() > 0.28 && x < finish - 36) {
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
  for (let i = 0; i < 1920; i++) {
    const x = rand() * (finish + 20) - 10;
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
      x > 320 ? 0xf4f7ee : rand() < 0.5 ? 0xc69554 : 0x91724b,
      0,
      x,
    );
    if (x < 262 && Math.abs(z) > 3.2) {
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
      if (!top && side > 0) continue; // Keep the foreground clear of flags at tunnel openings.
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
  const outside = new T.Group(),
    cave = new T.Group();
  scene.add(outside, cave);
  function flush(parent: T.Group) {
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
      parent.add(inst);
    }
    batches.clear();
  }
  flush(outside);
  const caveGem = new T.OctahedronGeometry(1);
  const mineral = [0x69ffea, 0x19aee6, 0xae74ff, 0xff89ce];
  for (let i = 0; i < 156; i++) {
    const x = 3 * i - 8,
      y = altitude(x),
      z = bend(x);
    const size = 1 + Math.sin(i * 1.47) * 0.45;
    add(
      stone,
      x,
      y + 1,
      z - 10,
      6,
      14,
      4,
      i % 2 ? 0x201d46 : 0x171b3c,
      i * 0.08,
    );
    add(
      stone,
      x,
      y + 7.7,
      z - 5.3,
      5,
      2.85,
      3.63,
      i % 3 ? 0x252455 : 0x363064,
      0.23,
    );
    add(
      pine,
      x,
      y + 6.1 - size,
      z - 4.6,
      1.24,
      3.5 * size,
      1.2,
      0x34325d,
      Math.PI + 0.16,
    );
    add(stone, x, y - 0.7, z - 4.9, 4, 1.86, 2, 0x26305b, 0.22);
    if (i % 3 === 0) {
      for (const j of [-1, 0, 1]) {
        const h = (j ? 1.26 : 2.22) * size;
        add(
          caveGem,
          x + j * 0.77,
          y + h * 0.54,
          z - 3.95,
          0.55,
          h,
          0.56,
          mineral[(i + j + 1) % 4],
          -j * 0.36,
          0.37 * i,
        );
        add(
          caveGem,
          x + j * 0.45,
          y + 5.62,
          z - 4,
          0.22,
          0.93 * size,
          0.25,
          mineral[(i + j + 2) % 4],
          j * 0.26,
        );
      }
      add(
        caveGem,
        x,
        y - 0.18,
        z + 3.6,
        0.31,
        0.68,
        0.27,
        mineral[i % 4],
        0.28,
      );
    }
    for (let j = 0; j < 4; j++)
      add(
        caveGem,
        x + 0.7 * j,
        y + 2.7 + 1.84 * Math.sin(12 * i + j * 9),
        z - 5.4,
        0.044,
        0.09,
        0.044,
        0x90fffd,
      );
  }
  flush(cave);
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
  const frost = new T.MeshStandardMaterial({
    color: 0x2adeff,
    emissive: 0x0467ba,
    roughness: 0.32,
  });
  const halo = new T.TorusGeometry(0.96, 0.055, 6, 36);
  const shine = new T.MeshBasicMaterial({ color: 0xecffff });
  // Give each power a silhouette readable in the small portrait camera.
  // Copies share all geometry and materials, including the recessed backing.
  const backing = new T.CircleGeometry(0.95, 36);
  const midnight = new T.MeshBasicMaterial({ color: 0x17243e });
  const yellow = new T.MeshBasicMaterial({ color: 0xffe239 });
  const ember = new T.MeshBasicMaterial({ color: 0xff4520 });
  function emblem(points: number[][], flame: boolean) {
    const shape = new T.Shape();
    for (const [i, [x, y]] of points.entries()) {
      if (i) shape.lineTo(x, y);
      else shape.moveTo(x, y);
    }
    shape.closePath();
    const group = new T.Group();
    const icon = new T.Mesh(
      new T.ExtrudeGeometry(shape, {
        depth: 0.09,
        bevelThickness: 0.02,
        bevelSize: 0.025,
        bevelSegments: 1,
      }),
      flame ? ember : yellow,
    );
    icon.position.z = 0.04;
    const rim = new T.Mesh(halo, flame ? ember : yellow);
    rim.scale.z = 1.8;
    group.add(new T.Mesh(backing, midnight), rim, icon);
    if (flame) {
      const core = new T.Mesh(icon.geometry, yellow);
      core.position.set(0, -0.25, 0.18);
      core.scale.set(0.55, 0.55, 0.28);
      group.add(core);
    }
    return group;
  }
  const bolt = emblem(
    [
      [0.02, 0.74],
      [0.45, 0.74],
      [0.1, 0.14],
      [0.56, 0.14],
      [-0.28, -0.79],
      [-0.08, -0.12],
      [-0.52, -0.12],
    ],
    false,
  );
  const blaze = emblem(
    [
      [-0.46, 0.37],
      [-0.24, 0.14],
      [-0.15, 0.47],
      [-0.2, 0.8],
      [0.16, 0.53],
      [0.33, 0.17],
      [0.47, 0.36],
      [0.61, -0.1],
      [0.55, -0.44],
      [0.32, -0.66],
      [0, -0.75],
      [-0.35, -0.67],
      [-0.57, -0.41],
      [-0.61, -0.1],
    ],
    true,
  );
  const stripe = new T.BoxGeometry(1, 0.045, 1.65);
  const stripeMaterial = new T.MeshBasicMaterial({ color: 0xffdf53 });
  // Share prototype geometry and materials. Only make one visible prop
  // per station, with the same silhouette across the full width of the trail.
  const props = {
    rock: new T.Group(),
    crystal: new T.Group(),
    spring: new T.Group(),
    rail: new T.Group(),
  };
  const colors = new Map<number, T.MeshLambertMaterial>();
  function part(
    parent: T.Group,
    geom: T.BufferGeometry,
    color: number,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
  ) {
    if (!colors.has(color))
      colors.set(
        color,
        new T.MeshLambertMaterial({ color, flatShading: true }),
      );
    const mesh = new T.Mesh(geom, colors.get(color)!);
    mesh.position.set(x, y, z);
    mesh.scale.set(w, h, d);
    parent.add(mesh);
    return mesh;
  }
  const cap = new T.SphereGeometry(1, 12, 6, 0, Math.PI * 2, 0, Math.PI / 2);
  const shard = new T.CylinderGeometry(0.8, 1, 1, 5);
  const tip = new T.ConeGeometry(0.8, 1, 5);
  for (let j = 0; j < 5; j++) {
    const z = (j - 2) * 1.26;
    const rock = part(
      props.rock,
      stone,
      j % 2 ? 0x68576f : 0x836563,
      0,
      0.5,
      z,
      0.68,
      j % 2 ? 0.71 : 0.82,
      0.92,
    );
    rock.rotation.y = j * 1.7;
    part(props.rock, stone, 0x86bf34, 0, 1.05, z, 0.54, 0.23, 0.68).rotation.y =
      j * 1.7;
    const crystal = new T.Group();
    crystal.position.z = z;
    crystal.rotation.x = ((j % 3) - 1) * 0.18;
    props.crystal.add(crystal);
    const h = j % 2 ? 0.72 : 1.07;
    part(crystal, shard, 0x6f48ca, 0, h / 2, 0, 0.55, h, 0.65);
    part(crystal, tip, 0x32daf0, 0, h + 0.31, 0, 0.55, 0.62, 0.65);
    part(crystal, stone, 0xe0fcff, -0.26, h * 0.75, 0.26, 0.06, 0.23, 0.08);
    part(props.spring, trunk, 0xffdf86, 0, 0.25, z, 0.28, 0.53, 0.28);
    part(props.spring, cap, 0xef2946, 0, 0.42, z, 0.75, 0.46, 0.71);
    for (const side of [-1, 1])
      part(
        props.spring,
        stone,
        0xfffbd9,
        -0.37,
        0.76,
        z + side * 0.26,
        0.14,
        0.066,
        0.13,
      ).rotation.z = 0.4;
    part(props.spring, stone, 0xfffbd9, 0.2, 0.86, z, 0.13, 0.053, 0.12);
  }
  for (const z of [-3.14, 3.14]) {
    part(props.rail, box, 0x113c55, 0, 0.46, z, 0.26, 0.94, 0.24);
    part(props.rail, stone, 0xffca21, 0, 0.98, z, 0.19, 0.18, 0.19);
    part(props.rail, box, 0x113c55, 0, 0.08, z, 1.05, 0.16, 0.3);
  }
  for (let n = 0; n < 13; n++)
    part(
      props.rail,
      box,
      n % 2 ? 0xfffaf0 : 0xf84513,
      0,
      0.71,
      (n - 6) * 0.48,
      0.23,
      0.32,
      0.48,
    );
  const hurdles = Array.from({ length: stationCount }, (_, i) => {
    const marker = new T.Group();
    scene.add(marker);
    const launch = new T.Mesh(stripe, stripeMaterial);
    marker.add(launch);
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
    const icy = iceStations.includes(i);
    const star = new T.Mesh(gem, icy ? frost : gold);
    if (icy) star.add(new T.Mesh(halo, shine));
    star.position.set(0, 2.87, 1.55);
    marker.add(star);
    const emblem = boostStations.includes(i)
      ? bolt.clone()
      : fireStations.includes(i)
        ? blaze.clone()
        : undefined;
    if (emblem) marker.add(emblem);
    const objects = Object.entries(props).map(([kind, prop]) => {
      const object = prop.clone();
      marker.add(object);
      return { kind, object };
    });
    return { star, emblem, pile, marker, launch, objects };
  });
  // Reuse a single set of scenery and lights across visits and rematches.
  const weather = [new T.Group(), new T.Group(), new T.Group()];
  outside.add(...weather);
  const falls = weather[1],
    night = weather[2],
    grove = weather[0];
  const water = new T.Group();
  falls.add(water);
  const foam = new T.MeshBasicMaterial({
    color: 0xb9ffff,
    transparent: true,
    opacity: 0.65,
  });
  for (const x of [26, 123, 210, 313, 399]) {
    const z = bend(x) - 12;
    for (let j = -9; j <= 9; j++) {
      const side = Math.abs(j) > 6;
      const h = side ? 9 + rand() * 8 : 11 - Math.abs(j) * 0.28;
      const col = side
        ? 0x346373
        : [0x73ddf6, 0x88fbff, 0x36b8d6, 0xb4ffff][(j + 12) % 4];
      const slab = new T.Mesh(
        side ? stone : box,
        new T.MeshLambertMaterial({ color: col }),
      );
      slab.scale.set(side ? 2.8 : 1.1, side ? h * 0.75 : h + 6, side ? 3 : 1.2);
      slab.position.set(
        x + j,
        altitude(x) + (side ? 1 : h * 0.5 - 5),
        z + rand(),
      );
      (side ? falls : water).add(slab);
      if (!side) {
        const spray = new T.Mesh(stone, foam);
        spray.position.set(x + j, altitude(x) - 1 + rand(), z + 2);
        spray.scale.set(1.45, rand() + 0.6, 1.3);
        falls.add(spray);
      }
    }
    for (let i = 0; i < 5; i++) {
      const rainbow = new T.Mesh(
        new T.TorusGeometry(7.8 - i * 0.24, 0.13, 5, 40, Math.PI),
        new T.MeshBasicMaterial({
          color: [0xff766a, 0xffbe44, 0xffef77, 0x75f3bc, 0x9692ff][i],
          transparent: true,
          opacity: 0.8,
        }),
      );
      rainbow.position.set(x, altitude(x) - 1, z + 3);
      falls.add(rainbow);
    }
  }
  // Golden-leaf crowns and glacier spires break up the pine silhouettes.
  for (let i = 0; i < 75; i++) {
    const x = rand() * (finish + 15),
      z = bend(x) - 7 - rand() * 8;
    const canopy = new T.Mesh(
      stone,
      new T.MeshLambertMaterial({ color: i % 3 ? 0xf3942f : 0xfdd043 }),
    );
    canopy.position.set(x, altitude(x) + rand() * 3, z);
    canopy.scale.set(2.5, 2, 2);
    grove.add(canopy);
    const stem = new T.Mesh(
      trunk,
      new T.MeshLambertMaterial({ color: 0x614034 }),
    );
    stem.scale.set(0.38, 12, 0.38);
    stem.position.copy(canopy.position);
    stem.position.y -= 6;
    grove.add(stem);
    const ice = new T.Mesh(
      pine,
      new T.MeshLambertMaterial({ color: i % 2 ? 0x5bcfea : 0xada9ff }),
    );
    ice.position.set(x, altitude(x), z);
    ice.rotation.z = rand() * 0.55 - 0.28;
    ice.scale.set(1.6, 7 + rand() * 9, 1.6);
    night.add(ice);
  }
  const stars = new T.BufferGeometry();
  stars.setAttribute(
    "position",
    new T.Float32BufferAttribute(
      Array.from({ length: 430 }, () => [
        rand() * 46 - 22,
        rand() * 16 - 5,
        rand() * 13 - 12,
      ]).flat(),
      3,
    ),
  );
  const flakes = new T.Points(
    stars,
    new T.PointsMaterial({ size: 0.082, color: 0xeaffff }),
  );
  night.add(flakes);
  const locations = stars.getAttribute("position");
  const initial = locations.clone();
  let current = -1;
  const dark = new T.Color(0x191a42);
  function dress(
    theme: number,
    x: number,
    time: number,
    reduce: boolean,
    below = false,
  ) {
    if (below) theme = 3;
    cave.visible = below;
    outside.visible = distant.visible = !below;
    if (theme !== current) {
      current = theme;
      scene.background = below ? dark : skies[theme];
      ground.setAttribute("color", palettes[theme]);
      weather.forEach((group, i) => (group.visible = i === theme));
      rim.color.setHex([0xffc47b, 0x8fffe0, 0xb5abff, 0x7977ff][theme]);
      light.color.setHex([0xffedc0, 0xe8fffb, 0xe7edff, 0xbcefff][theme]);
      (scene.fog as T.FogExp2).color.setHex(
        [0xffe6ca, 0xb5f3ee, 0xbab4ef, 0x352866][theme],
      );
    }
    water.position.y = reduce ? 0 : 0.17 * Math.sin(time * 4);
    flakes.visible = !reduce;
    if (theme === 2 && !reduce) {
      flakes.position.set(x, altitude(x), bend(x));
      for (let i = 0; i < locations.count; i++) {
        locations.setX(
          i,
          T.MathUtils.euclideanModulo(initial.getX(i) - x, 46) - 22,
        );
        locations.setY(
          i,
          T.MathUtils.euclideanModulo(initial.getY(i) - time * 0.8, 16) - 5,
        );
      }
      locations.needsUpdate = true;
    }
  }
  return { distant, hurdles, dress };
}
