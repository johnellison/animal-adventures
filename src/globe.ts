import * as T from "three";
import { feature } from "topojson-client";
import land from "world-atlas/land-110m.json";
import type { Topology, GeometryCollection } from "topojson-specification";
import { animals } from "./animals";

export function atlas() {
  const map = document.createElement("canvas");
  map.width = 2048;
  map.height = 1024;
  const c = map.getContext("2d")!;
  let seed = 3;
  const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const gradient = (stops: string[]) => {
    let g = c.createLinearGradient(0, 0, 0, 1024);
    stops.forEach((s, i) => g.addColorStop(i / (stops.length - 1), s));
    return g;
  };
  c.fillStyle = gradient([
    "#99e7db",
    "#2189a6",
    "#13a3bf",
    "#167d9e",
    "#93e5de",
  ]);
  c.fillRect(0, 0, 2048, 1024);
  const topology = land as unknown as Topology;
  const continents = feature(
    topology,
    topology.objects.land as GeometryCollection,
  );
  const path = new Path2D();
  function draw(rings: number[][][]) {
    for (const ring of rings) {
      // Unwrap islands straddling the international date line.
      let prev = ring[0][0];
      ring.forEach(([x, y], i) => {
        if (x - prev > 180) x -= 360;
        if (x - prev < -180) x += 360;
        path[i ? "lineTo" : "moveTo"](
          ((180 + x) * 2048) / 360,
          ((90 - y) * 1024) / 180,
        );
        prev = x;
      });
      if (ring.some(([, lat]) => lat < -82)) {
        path.lineTo(((180 + prev) * 2048) / 360, 1024);
        path.lineTo(((180 + ring[0][0]) * 2048) / 360, 1024);
      }
      path.closePath();
    }
  }
  for (const f of continents.features) {
    const g = f.geometry;
    if (g.type === "Polygon") draw(g.coordinates);
    if (g.type === "MultiPolygon") g.coordinates.forEach(draw);
  }
  c.lineJoin = "round";
  for (const [w, s] of [
    [23, "#81f1d75c"],
    [12, "#95eed9aa"],
    [6, "#267662"],
    [3, "#ffec97"],
  ] as const) {
    c.strokeStyle = s;
    c.lineWidth = w;
    c.stroke(path);
  }
  c.fillStyle = gradient([
    "#fffce0",
    "#a7c950",
    "#ecc369",
    "#60b243",
    "#a7c444",
    "#f3c466",
    "#ffffed",
  ]);
  c.fill(path);
  c.save();
  c.clip(path);
  for (let i = 0; i < 17000; i++) {
    c.fillStyle = rand() > 0.5 ? "#17482717" : "#ffea8d22";
    c.beginPath();
    c.arc(rand() * 2048, rand() * 1024, rand() * 18, 0, Math.PI * 2);
    c.fill();
  }
  for (let i = 0; i < 4000; i++) {
    let x = rand() * 2048,
      y = rand() * 1024;
    c.fillStyle = "#216b4388";
    c.beginPath();
    c.moveTo(x - 3, y + 3);
    c.lineTo(x, y - 4);
    c.lineTo(x + 3, y + 3);
    c.fill();
  }
  c.restore();
  c.strokeStyle = "#fffdce36";
  c.lineWidth = 1;
  for (let x = 0; x < 2048; x += 2048 / 24) {
    c.beginPath();
    c.moveTo(x, 0);
    c.lineTo(x, 1024);
    c.stroke();
  }
  for (let y = 0; y < 1024; y += 1024 / 12) {
    c.beginPath();
    c.moveTo(0, y);
    c.lineTo(2048, y);
    c.stroke();
  }
  for (let i = 0; i < 950; i++) {
    const x = rand() * 2048,
      y = rand() * 1024;
    if (c.isPointInPath(path, x, y)) continue;
    c.strokeStyle = "#e7fff967";
    c.beginPath();
    c.moveTo(x, y);
    c.quadraticCurveTo(x + 4, y - 3, x + 8, y);
    c.quadraticCurveTo(x + 12, y - 3, x + 16, y);
    c.stroke();
  }
  return map;
}
export function buildGlobe(map: HTMLCanvasElement) {
  const room = new T.Group(),
    spin = new T.Group(),
    tilt = new T.Group();
  tilt.rotation.z = -0.22;
  tilt.add(spin);
  room.add(tilt);
  const texture = new T.CanvasTexture(map);
  texture.colorSpace = T.SRGBColorSpace;
  texture.anisotropy = 4;
  const earth = new T.Mesh(
    new T.SphereGeometry(1, 96, 64),
    new T.MeshPhongMaterial({
      map: texture,
      specular: 0x223322,
      shininess: 14,
    }),
  );
  spin.add(earth);
  const brass = new T.MeshStandardMaterial({
    color: 0xe7a038,
    metalness: 0.37,
    roughness: 0.32,
  });
  const bright = new T.MeshStandardMaterial({
    color: 0xffdc73,
    metalness: 0.29,
    roughness: 0.3,
  });
  const walnut = new T.MeshStandardMaterial({ color: 0x64331e });
  function cylinder(
    base: number,
    top: number,
    h: number,
    y: number,
    mat: T.Material,
    parent = room,
  ) {
    let p = new T.Mesh(new T.CylinderGeometry(top, base, h, 64), mat);
    p.position.y = y;
    parent.add(p);
    return p;
  }
  const mount = new T.Group();
  mount.rotation.x = 0.15;
  room.add(mount);
  cylinder(0.57, 0.57, 0.055, -1.46, walnut, mount);
  cylinder(0.57, 0.55, 0.036, -1.42, brass, mount);
  cylinder(0.55, 0.44, 0.073, -1.37, walnut, mount);
  cylinder(0.44, 0.41, 0.035, -1.326, bright, mount);
  cylinder(0.4, 0.16, 0.09, -1.28, brass, mount);
  cylinder(0.15, 0.1, 0.15, -1.18, walnut, mount);
  cylinder(0.15, 0.15, 0.04, -1.13, bright, mount);
  cylinder(0.055, 0.055, 2.32, 0, brass, tilt);
  cylinder(0.068, 0.055, 0.07, 1.175, bright, tilt);
  cylinder(0.082, 0.06, 0.18, -1.096, brass, mount);
  cylinder(0.115, 0.085, 0.042, -1.039, bright, mount);
  const arch = new T.Mesh(
    new T.TorusGeometry(1.095, 0.035, 12, 120, Math.PI),
    brass,
  );
  arch.rotation.z = Math.PI / 2 - 0.22;
  room.add(arch);
  const rim = new T.Mesh(
    new T.TorusGeometry(1.095, 0.009, 8, 120, Math.PI),
    bright,
  );
  rim.rotation.z = arch.rotation.z;
  rim.position.z = 0.034;
  room.add(rim);
  const vec = ([lat, lon]: number[], r = 1) =>
    new T.Vector3().setFromSphericalCoords(
      r,
      ((90 - lat) * Math.PI) / 180,
      ((90 + lon) * Math.PI) / 180,
    );
  const pins: T.Mesh[] = [];
  const route = [...animals.slice(0, 4).map((a) => a.coords), [-8.6, 115.2]];
  route.forEach((coords, i) => {
    let marker = new T.Group();
    const normal = vec(coords);
    marker.position.copy(normal);
    marker.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), normal);
    const pin = new T.Mesh(
      new T.SphereGeometry(0.049, 18, 12),
      new T.MeshStandardMaterial({
        color: i === 4 ? 0xffce32 : 0xff4731,
        roughness: 0.24,
      }),
    );
    pin.position.y = 0.088;
    pin.userData.stop = i;
    marker.add(pin);
    pins.push(pin);
    cylinder(0.009, 0.012, 0.085, 0.045, bright, marker);
    cylinder(0.048, 0.045, 0.009, 0, bright, marker);
    spin.add(marker);
  });
  const line = new T.CatmullRomCurve3([
    vec(route[0], 1.01),
    vec(route[1], 1.01),
    vec(route[2], 1.01),
    vec([12, -94], 1.1),
    vec([8, -72], 1.07),
    vec(route[3], 1.01),
  ]);
  const dotted = new T.Line(
    new T.BufferGeometry().setFromPoints(line.getPoints(120)),
    new T.LineDashedMaterial({
      color: 0xfff6cd,
      dashSize: 0.042,
      gapSize: 0.025,
    }),
  );
  dotted.computeLineDistances();
  spin.add(dotted);
  for (const [lat, lon] of [
    [48, -119],
    [56, -125],
    [36, -110],
    [25, -103],
    [2, -77],
    [-11, -75],
    [-18, -68],
    [-28, -70],
    [-36, -72],
    [44, 80],
    [30, 88],
    [44, 8],
    [10, 38],
  ]) {
    const normal = vec([lat, lon]),
      peak = new T.Group();
    peak.position.copy(normal);
    peak.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), normal);
    let m = new T.Mesh(
      new T.ConeGeometry(0.055, 0.099, 5),
      new T.MeshStandardMaterial({ color: 0xb18145 }),
    );
    m.position.y = 0.036;
    peak.add(m);
    let cap = new T.Mesh(
      new T.ConeGeometry(0.029, 0.052, 5),
      new T.MeshStandardMaterial({ color: 0xfff9df }),
    );
    cap.position.y = 0.061;
    peak.add(cap);
    spin.add(peak);
  }
  const cloudMat = new T.MeshLambertMaterial({ color: 0xfffff6 });
  for (const coords of [
    [25, -158],
    [-2, -125],
    [38, -43],
    [-35, -23],
    [64, -58],
    [10, 50],
    [45, 150],
    [-45, 100],
    [-35, -160],
  ]) {
    const cloud = new T.Group();
    cloud.position.copy(vec(coords, 1.045));
    cloud.lookAt(0, 0, 0);
    for (let i = -1; i <= 1; i++) {
      const puff = new T.Mesh(new T.SphereGeometry(0.06, 10, 8), cloudMat);
      puff.position.set(0.067 * i, i ? 0 : 0.02, 0);
      puff.scale.set(1.17, i ? 0.56 : 0.84, 0.76);
      cloud.add(puff);
    }
    spin.add(cloud);
  }
  return { room, spin, earth, pins };
}
