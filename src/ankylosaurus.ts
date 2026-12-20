import * as T from "three";

// Each plate is built around the barrel of the body. The hip, neck and
// tail pivots are independent so the heavy club lags behind each stride.
export function ankylosaurus() {
  const model = new T.Group(),
    torso = new T.Group();
  model.add(torso);
  const amber = 0xffaa22,
    horn = 0xffdc82,
    jade = 0x16b7a5,
    deep = 0x084965,
    teal = 0x087981;
  const shell = new T.DodecahedronGeometry(1, 0);
  const round = new T.SphereGeometry(1, 12, 8);
  const spike = new T.ConeGeometry(1, 1, 6);
  const paints = new Map<number, T.MeshLambertMaterial>();
  function part(
    root: T.Group,
    color: number,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    shape: T.BufferGeometry = shell,
  ) {
    if (!paints.has(color))
      paints.set(
        color,
        new T.MeshLambertMaterial({ color, flatShading: true }),
      );
    const chunk = new T.Mesh(shape, paints.get(color));
    chunk.position.set(x, y, z);
    chunk.scale.set(w, h, d);
    root.add(chunk);
    return chunk;
  }
  part(torso, jade, 0, 0.99, 0, 1.33, 0.69, 0.78, round);
  part(torso, 0xffdc83, 0.22, 0.81, 0, 1.08, 0.45, 0.68);
  part(torso, deep, -0.09, 1.25, 0, 1.33, 0.62, 0.88, round);
  for (let row = -2; row <= 2; row++) {
    const x = row * 0.445 - 0.1,
      curve = 1 - Math.abs(row) * 0.14;
    for (const side of [-1, 1]) {
      const plate = part(
        torso,
        0x188897,
        x,
        1.19,
        side * 0.72 * curve,
        0.33,
        0.32,
        0.25,
      );
      plate.rotation.z = 0.12 * row;
      const stud = part(
        torso,
        amber,
        x,
        1.23,
        side * 0.89 * curve,
        0.17,
        0.45,
        0.16,
        spike,
      );
      stud.rotation.x = side * 1.27;
      stud.rotation.z = 0.4;
      const scale = part(
        torso,
        row % 2 ? 0x29cac1 : 0x149fa5,
        x,
        1.15 + 0.49 * curve,
        side * 0.39 * curve,
        0.34,
        0.2,
        0.32,
      );
      scale.rotation.x = side * 0.45;
      const fin = part(
        torso,
        horn,
        x,
        1.18 + 0.63 * curve,
        side * 0.46 * curve,
        0.17,
        0.48 * curve,
        0.17,
        spike,
      );
      fin.rotation.x = side * 0.48;
      fin.rotation.z = 0.37;
    }
    part(torso, 0x21567a, x, 1.2 + 0.63 * curve, 0, 0.32, 0.15, 0.25);
  }
  const head = new T.Group();
  torso.add(head);
  head.position.set(0.94, 1.04, 0);
  part(head, jade, 0.52, 0.01, 0, 0.64, 0.46, 0.53);
  part(head, horn, 0.83, -0.18, 0, 0.49, 0.2, 0.41);
  part(head, 0x22c4a9, 0.86, -0.055, 0, 0.49, 0.22, 0.44);
  part(head, deep, 0.43, 0.31, 0, 0.54, 0.235, 0.51);
  for (const sign of [-1, 1]) {
    for (const i of [0, 1]) {
      const cheek = part(
        head,
        i ? amber : horn,
        0.16,
        i ? 0.3 : -0.055,
        sign * 0.49,
        0.19,
        i ? 0.48 : 0.4,
        0.17,
        spike,
      );
      cheek.rotation.z = i ? 0.9 : 1.95;
      cheek.rotation.x = sign * 0.73;
    }
    part(head, 0xfff8cf, 0.69, 0.094, sign * 0.427, 0.16, 0.17, 0.079, round);
    part(head, 0x10182e, 0.73, 0.088, sign * 0.487, 0.097, 0.126, 0.05, round);
    part(head, 0xffffff, 0.76, 0.141, sign * 0.535, 0.032, 0.032, 0.018, round);
    part(head, 0x04455d, 1.154, -0.014, sign * 0.257, 0.056, 0.044, 0.043);
    part(head, amber, 0.58, 0.31, sign * 0.34, 0.3, 0.093, 0.14).rotation.z =
      -0.1;
  }
  const legs: { leg: T.Group; phase: number }[] = [];
  for (const side of [-1, 1])
    for (const x of [-0.72, 0.73]) {
      const leg = new T.Group();
      leg.position.set(x, 0.89, side * 0.47);
      model.add(leg);
      part(leg, teal, 0, -0.23, 0, 0.325, 0.46, 0.29);
      part(leg, jade, 0.04, -0.57, 0, 0.26, 0.29, 0.25);
      part(leg, deep, 0.1, -0.743, 0, 0.35, 0.17, 0.3);
      for (const toe of [-1, 0, 1])
        part(leg, horn, 0.316, -0.78, toe * 0.135, 0.118, 0.079, 0.079);
      legs.push({ leg, phase: side * x > 0 ? 0 : Math.PI });
    }
  const tail = new T.Group();
  tail.position.set(-0.92, 0.97, 0);
  torso.add(tail);
  for (let i = 0; i < 5; i++)
    part(
      tail,
      i % 2 ? teal : jade,
      -0.2 - i * 0.25,
      -i * 0.036,
      0,
      0.41,
      0.33 - i * 0.037,
      0.38 - i * 0.04,
    );
  for (const side of [-1, 1]) {
    part(tail, deep, -1.43, -0.12, side * 0.173, 0.49, 0.35, 0.32);
    part(tail, amber, -1.45, -0.058, side * 0.22, 0.425, 0.302, 0.3);
    part(
      tail,
      horn,
      -1.5,
      -0.047,
      side * 0.43,
      0.16,
      0.35,
      0.17,
      spike,
    ).rotation.x = side * 1.45;
  }
  let time = 0,
    step = 0;
  function animate(dt: number, rate: number, air: number) {
    time += dt;
    step += dt * rate * 11;
    for (const { leg, phase } of legs) {
      const cycle = step + phase;
      leg.rotation.z = air
        ? 0.34 * Math.sin(phase + 1.4)
        : Math.sin(cycle) * rate * 0.51;
      leg.position.y =
        0.89 + (air ? 0.12 : Math.max(0, Math.cos(cycle)) * 0.16 * rate);
    }
    torso.position.y =
      0.026 * Math.sin(time * 2.7) + 0.061 * rate * Math.sin(2 * step);
    head.rotation.z =
      0.045 * Math.sin(time * 2.2) + 0.061 * rate * Math.sin(2 * step - 0.6);
    tail.rotation.y =
      0.26 * Math.sin(time * 2) + 0.28 * rate * Math.sin(step - 0.85);
    tail.rotation.z = 0.1 * Math.sin(time * 2.4) - air * 0.35;
  }
  return { model, animate };
}
