import * as T from "three";
import { type Climb, captureTime } from "./climb";
import { altitude, bend } from "./ridge";

// A little horned sky dragon. Mirror the articulated wings about its spine.
export function dragon(scene: T.Scene) {
  const beast = new T.Group();
  scene.add(beast);
  const plum = 0x722fa0,
    berry = 0xb451bd,
    gold = 0xffbd43;
  const gem = new T.DodecahedronGeometry(1),
    cone = new T.ConeGeometry(1, 1, 7);
  function part(
    parent: T.Group,
    color: number,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    horn = false,
  ) {
    const mesh = new T.Mesh(
      horn ? cone : gem,
      new T.MeshLambertMaterial({ color, flatShading: true }),
    );
    mesh.position.set(x, y, z);
    mesh.scale.set(w, h, d);
    parent.add(mesh);
    return mesh;
  }
  part(beast, plum, 0.2, 0, 0, 1.45, 0.64, 0.57);
  part(beast, gold, 0, -0.27, 0, 1.2, 0.46, 0.49);
  part(beast, plum, -0.97, 0.48, 0, 0.88, 0.79, 0.75);
  part(beast, berry, -1.65, 0.36, 0, 0.74, 0.31, 0.53);
  const jaw = new T.Group();
  jaw.position.set(-1.26, 0.07, 0);
  beast.add(jaw);
  part(jaw, plum, -0.46, -0.06, 0, 0.62, 0.145, 0.46);
  part(jaw, 0xff7957, -0.57, 0.02, 0, 0.5, 0.09, 0.41);
  for (const side of [-1, 1]) {
    part(beast, 0x402043, -2.17, 0.46, side * 0.24, 0.12, 0.075, 0.09);
    part(
      beast,
      0xffefc4,
      -1.92,
      0.1,
      side * 0.35,
      0.072,
      0.21,
      0.063,
      true,
    ).rotation.z = Math.PI;
  }
  // The jet is attached to the mouth. Its warm core and darker outer
  // tongues share one reusable mesh shape and never change hit detection.
  const breath = new T.Group();
  breath.name = "Dragon breath";
  breath.position.set(-2.06, -0.036, 0);
  beast.add(breath);
  const paints = [0xff5022, 0xff941a, 0xffdd36, 0xfff8b0].map(
    (color) => new T.MeshBasicMaterial({ color }),
  );
  const lobes = Array.from({ length: 17 }, (_, i) => {
    const layer = i < 6 ? 0 : i < 11 ? 1 : i < 15 ? 2 : 3;
    const flame = new T.Mesh(gem, paints[layer]);
    breath.add(flame);
    return { flame, layer };
  });
  const sparks = Array.from({ length: 13 }, (_, i) => {
    const ember = new T.Mesh(gem, paints[(i % 3) + 1]);
    breath.add(ember);
    return ember;
  });
  function exhale(gap: number, time: number, reduce: boolean) {
    // Retract before the dragon passes the runner, even after a late frame.
    const power =
      gap > 1.4 && gap <= 9 ? Math.min(1, (9 - gap) / 1.5, (gap - 1.4) / 2) : 0;
    jaw.rotation.z = 0.54 * power;
    breath.visible = power > 0;
    if (!breath.visible) return;
    breath.scale.set(power, Math.sqrt(power), Math.sqrt(power));
    const clock = reduce ? 0 : time;
    lobes.forEach(({ flame, layer }, i) => {
      const u = (i - [0, 6, 11, 15][layer]) / [5, 4, 3, 1][layer];
      const t = u * (1 - 0.13 * layer);
      const ripple = Math.sin(clock * 13 - t * 8 + layer * 0.18);
      const radius =
        (0.13 + 0.56 * Math.sin(Math.PI * t * 0.82)) * (1 - 0.16 * layer);
      flame.position.set(
        -0.22 - 3.48 * t,
        -0.17 * t + 0.22 * t * ripple + 0.27 * t * t + (i === 5 ? 0.28 : 0),
        layer * radius * 0.28,
      );
      flame.scale.set(
        0.57 + 0.18 * u,
        radius * (1 + 0.1 * ripple),
        radius * 0.94,
      );
      flame.rotation.z = 0.22 * ripple;
    });
    sparks.forEach((ember, i) => {
      const u = (i * 0.38197 + clock * 0.97) % 1;
      const size = 0.091 * Math.sin(Math.PI * u);
      ember.scale.set(1.75 * size, size, size);
      ember.position.set(
        -0.3 - 4.4 * u,
        u * ((i % 2 ? 1 : -1) * (0.76 + 0.16 * (i % 4)) + 0.46 * u),
        0.17 + 0.46 * u * Math.sin(i),
      );
    });
  }
  const tail = Array.from({ length: 8 }, (_, i) => {
    const r = 0.47 - i * 0.05;
    part(
      beast,
      gold,
      i * 0.34,
      0.6 - i * 0.048,
      0,
      0.16,
      0.5,
      0.14,
      true,
    ).rotation.z = -0.4;
    return part(beast, plum, 1.25 + i * 0.34, 0, 0, 0.49, r, r);
  });
  const wings = [-1, 1].map((s) => {
    part(beast, 0xfffbea, -1.31, 0.67, s * 0.58, 0.29, 0.29, 0.18);
    part(beast, 0x201338, -1.4, 0.65, s * 0.73, 0.12, 0.19, 0.06);
    part(beast, gold, -0.65, 1.22, s * 0.38, 0.2, 0.86, 0.19, true).rotation.z =
      -0.55;
    for (const x of [-0.47, 0.86]) {
      part(beast, plum, x, -0.44, s * 0.41, 0.26, 0.39, 0.23);
      part(
        beast,
        gold,
        x - 0.1,
        -0.8,
        s * 0.41,
        0.16,
        0.36,
        0.14,
        true,
      ).rotation.z = 2.68;
    }
    const wing = new T.Group();
    wing.position.set(0, 0.35, 0.28 * s);
    beast.add(wing);
    const edge = [
      [-0.7, 0, 0],
      [-0.94, 1.42, 1.5],
      [-0.36, 1.08, 3.23],
      [0.46, 0.6, 2.58],
      [1.33, 0.49, 2.76],
      [1.32, 0.32, 1.52],
      [2, 0.24, 1.54],
      [1, 0, 0],
    ];
    for (let i = 1; i < edge.length; i++) {
      const geom = new T.BufferGeometry();
      geom.setAttribute(
        "position",
        new T.Float32BufferAttribute(
          [
            0,
            0.35,
            s * 0.48,
            ...[edge[i - 1], edge[i]].flatMap(([x, y, z]) => [x, y, z * s]),
          ],
          3,
        ),
      );
      geom.computeVertexNormals();
      wing.add(
        new T.Mesh(
          geom,
          new T.MeshLambertMaterial({
            color: i % 2 ? berry : plum,
            side: T.DoubleSide,
          }),
        ),
      );
    }
    return wing;
  });
  return (c: Climb, time: number, reduce: boolean, hide = false) => {
    if (hide) {
      beast.visible = false;
      return;
    }
    const ahead = c.attacks[c.dragon] - c.distance;
    const after = c.distance - c.attacks[c.dragon - 1];
    const approach = ahead <= 13;
    beast.visible = !!(approach || c.caught || after < 4);
    if (!beast.visible) return;
    exhale(approach && !c.caught ? ahead : 0, time, reduce);
    const dx = c.caught ? 0 : approach ? ahead * 0.88 : -after * 1.65;
    const y = c.caught
      ? 2.46 +
        (reduce ? 0 : 1.25 * Math.sin((Math.PI * c.caught) / captureTime))
      : 2.15 + Math.abs(dx) * 0.41;
    beast.position.set(
      c.distance + dx,
      altitude(c.distance) + y,
      bend(c.distance) + 1.15,
    );
    beast.rotation.z = c.caught ? 0 : approach ? 0.21 : -0.32;
    beast.rotation.y = 0.32;
    const flap = reduce ? 0 : Math.sin(time * 8);
    wings[0].rotation.x = flap * 0.62;
    wings[1].rotation.x = -flap * 0.62;
    tail.forEach(
      (node, i) =>
        (node.position.y =
          0.21 +
          i * 0.07 +
          (reduce ? 0 : Math.sin(time * 3 - i * 0.48) * 0.26)),
    );
  };
}
