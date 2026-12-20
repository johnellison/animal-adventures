import { ankylosaurus } from "./ankylosaurus";
import * as T from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { modelUrl } from "./stage";
import { altitude, bend, ridge, slope } from "./ridge";
import { dragon } from "./dragon";
import {
  airtime,
  caveOpen,
  sameRoute,
  underground,
  flightTime,
  finish,
  takeoff,
  captureTime,
  jumpHeight,
  type Climb,
} from "./climb";

export const racers = [
  { model: "Trex", name: "T. rex", colour: 0x38ad71, accent: 0x9dcc56 },
  {
    model: "Velociraptor",
    name: "Velociraptor",
    colour: 0xda4824,
    accent: 0xffc563,
  },
  {
    model: "Triceratops",
    name: "Triceratops",
    colour: 0x6955b4,
    accent: 0xf5b92d,
  },
  {
    model: "Ankylosaurus",
    name: "Ankylosaurus",
    colour: 0x18bdb1,
    accent: 0xffad18,
  },
  { model: "Parasaurolophus", name: "Pip", colour: 0x20609c, accent: 0x45bfdf },
];
const loader = new GLTFLoader();
const flare = new T.MeshBasicMaterial({ color: 0xff4320 });
const amber = new T.MeshBasicMaterial({ color: 0xffa719 });
const flash = new T.MeshBasicMaterial({ color: 0xfff69b });
const spark = new T.OctahedronGeometry(1);
function strideRate(c: Climb) {
  if (c.scorch && !c.jump) return c.rapid ? 0.4 : 0.72;
  return c.surge ? 1.55 : c.boost ? 1.22 : 1;
}
// A low wreath leaves the face and player badge readable. Build the
// tapered flames once, then spin them inside an elliptical parent so the
// fire follows the runner's body without crossing into the next lane.
function fireWreath() {
  const xyz: number[] = [],
    rgb: number[] = [],
    faces: number[] = [];
  const heat = [0xff7b11, 0xfff7a3, 0xffae0d, 0xff4314].map(
    (hex) => new T.Color(hex),
  );
  const tongues = 13,
    width = (2 * Math.PI) / tongues;
  for (let i = 0; i < tongues; i++) {
    const h = 0.64 + 0.72 * (0.5 + 0.5 * Math.sin(i * 8.32));
    const start = xyz.length / 3;
    for (const [j, [angle, rise, radius]] of [
      [0, 0.09, 0.92],
      [1, 0.09, 0.92],
      [0, 0.26, 1],
      [1, 0.26, 1],
      [0.15, 0.31 + 0.16 * h, 1.03],
      [0.88, 0.31 + 0.16 * h, 1.03],
      [1.12, 0.26 + h, 0.96],
    ].entries()) {
      const a = (i + angle) * width;
      xyz.push(radius * Math.cos(a), rise, radius * Math.sin(a));
      const color = heat[Math.floor(j / 2)];
      rgb.push(color.r, color.g, color.b);
    }
    for (let j = 0; j < 5; j++)
      faces.push(start + j, start + j + 1, start + j + 2);
  }
  const shape = new T.BufferGeometry();
  shape.setAttribute("position", new T.Float32BufferAttribute(xyz, 3));
  shape.setAttribute("color", new T.Float32BufferAttribute(rgb, 3));
  shape.setIndex(faces);
  return shape;
}
const wreath = fireWreath();
const flamePaint = new T.MeshBasicMaterial({
  vertexColors: true,
  side: T.DoubleSide,
});
const puffShape = new T.DodecahedronGeometry(1);
const puffPaint = new T.MeshBasicMaterial();
function impact(base: T.Group) {
  const effect = new T.Group(),
    ring = new T.Group();
  const fire = new T.Mesh(wreath, flamePaint);
  const puffs = new T.InstancedMesh(puffShape, puffPaint, 9);
  const place = new T.Object3D();
  // All particles stay attached to the visible actor and share one draw.
  puffs.frustumCulled = false;
  const colors = [flare.color, amber.color, flash.color];
  for (let i = 0; i < puffs.count; i++) puffs.setColorAt(i, colors[i % 3]);
  ring.add(fire);
  effect.add(ring, puffs);
  effect.visible = false;
  base.add(effect);
  return (
    remaining: number,
    duration: number,
    lift: number,
    reduce: boolean,
  ) => {
    effect.visible = remaining > 0;
    if (!effect.visible) return;
    const age = reduce ? 0 : Math.max(0, duration - remaining);
    const burst = reduce ? 0 : Math.max(0, 1 - age / 0.3);
    const fade = reduce ? 1 : Math.min(1, remaining / 0.17);
    effect.position.y = lift;
    ring.scale.set(
      1.87 + 0.42 * burst,
      (1 + 0.36 * burst + 0.06 * Math.sin(age * 14)) * fade,
      1.03,
    );
    fire.rotation.y = -age * 2.9;
    puffs.count = reduce ? 3 : 9;
    for (let i = 0; i < puffs.count; i++) {
      const u = (age * 1.6 + i * 0.382) % 1;
      const size = (0.1 + 0.16 * (1 - u)) * (i % 3 === 2 ? 0.58 : 1) * fade;
      place.position.set(
        -1.15 - 1.85 * u,
        0.8 + u * 1.54 + 0.27 * Math.cos(i * 5),
        0.82 * Math.sin(i * 9),
      );
      place.scale.set(size, size * 1.2, size);
      place.updateMatrix();
      puffs.setMatrixAt(i, place.matrix);
    }
    puffs.instanceMatrix.needsUpdate = true;
  };
}
async function dinosaur(index: number) {
  const skin = racers[index];
  const armor = index === 3 ? ankylosaurus() : undefined;
  const gltf = armor ? undefined : await loader.loadAsync(modelUrl(skin));
  const model = armor?.model ?? gltf!.scene;
  const body = new T.Group();
  body.add(model);
  if (!armor) {
    const box = new T.Box3().setFromObject(model, true);
    const scale = (index === 4 ? 3.9 : 4.65) / (box.max.z - box.min.z);
    model.position.y = -box.min.y * scale;
    model.scale.setScalar(scale);
    model.rotation.y = Math.PI / 2;

    model.traverse((node) => {
      if (!(node instanceof T.Mesh)) return;
      node.frustumCulled = false;
      const m = node.material;
      if (m.name === "Black") return;
      const color: Record<string, number> = {
        LightBrown: index === 2 ? 0xffe6a7 : skin.accent,
        LightYellow: 0xffe3a3,
        Green: skin.colour,
        LightGreen: skin.accent,
        Brown: skin.colour,
        Purple: skin.accent,
        Red: index === 4 ? 0xff8d50 : 0xa93338,
      };
      if (color[m.name]) m.color.set(color[m.name]);
    });
  }
  const shadow = new T.Mesh(
    new T.CircleGeometry(1, 32),
    new T.MeshBasicMaterial({
      color: 0x28172e,
      transparent: true,
      depthWrite: false,
    }),
  );
  shadow.rotation.x = -Math.PI / 2;
  const base = new T.Group();
  const ice = new T.Mesh(
    new T.DodecahedronGeometry(1),
    new T.MeshPhongMaterial({
      color: 0x67eaff,
      emissive: 0x076495,
      transparent: true,
      opacity: 0.62,
      flatShading: true,
      depthWrite: false,
    }),
  );
  ice.scale.set(2.72, 1.69, 1.36);
  ice.visible = false;
  base.add(body, shadow, ice);
  const showImpact = impact(base);
  const streaks = Array.from({ length: 4 }, () => {
    const streak = new T.Mesh(spark, amber);
    streak.visible = false;
    base.add(streak);
    return streak;
  });
  const badge = new T.Group();
  const sides = [32, 3, 4, 5, 6][index];
  for (const [size, color, z] of [
    [0.33, 0x102932, 0],
    [0.262, 0xfff9d4, 0.01],
    [0.188, skin.colour, 0.02],
  ]) {
    const disc = new T.Mesh(
      new T.CircleGeometry(size, sides, index === 1 ? Math.PI / 2 : 0),
      new T.MeshBasicMaterial({ color, depthWrite: false, depthTest: false }),
    );
    disc.renderOrder = 5 + z * 100;
    disc.position.z = z;
    badge.add(disc);
  }
  badge.position.set(0.15, 2.4, 0);
  base.add(badge);
  const mixer = new T.AnimationMixer(model);
  const action = (end: string) =>
    mixer.clipAction(
      gltf?.animations.find((a) => a.name.endsWith(end)) ??
        new T.AnimationClip(end, 1, []),
    );
  const run = action("Run"),
    idle = action("Idle");
  let active = idle;
  idle.play();
  function update(
    x: number,
    lane: number,
    air: number,
    rate: number,
    dt: number,
    state?: Climb,
    smooth = false,
    reduce = false,
    frozen = !!state?.frozen,
    scorch = state?.scorch ?? 0,
    rapid = !!state?.rapid,
  ) {
    // Ease corrections from delayed remote inputs without changing scores.
    if (smooth && Math.abs(base.position.x - x) < 14)
      x = Math.min(
        base.position.x + dt * 12,
        T.MathUtils.damp(base.position.x, x, 13, dt),
      );
    base.position.set(x, altitude(x) + 0.055, bend(x) + lane);
    base.rotation.y = 0;
    base.rotation.z = slope(x);
    body.rotation.y = -Math.atan(0.106 * Math.cos(x * 0.066));
    const target = state?.caught
      ? reduce
        ? 0.35
        : 1.25 * Math.sin((Math.PI * state.caught) / captureTime)
      : jumpHeight(air) * (state?.spring ? 1.5 : 1);
    const lift = smooth
      ? T.MathUtils.damp(body.position.y, target, 16, dt)
      : target;
    body.scale.y = T.MathUtils.damp(
      body.scale.y,
      state?.duck ? 0.48 : state?.queued ? 0.81 : 1,
      23,
      dt || 1,
    );

    body.position.y = lift;
    badge.position.y = lift + (state?.duck ? 1.5 : 2.22);
    body.rotation.z = air ? 0.26 * Math.sin(air * 2 * Math.PI) : 0;
    if (state?.powers && state.dino === 1 && state.sweet && air && !reduce) {
      body.rotation.z -= Math.PI * 2 * (1 - air);
    }
    shadow.scale.set(1.54 - lift * 0.22, 0.66 - lift * 0.1, 1);
    shadow.material.opacity = 0.31 - lift * 0.085;
    const next = rate ? run : idle;
    if (active !== next) {
      active.stop();
      active = next;
      next.reset().play();
    }
    run.timeScale = run.getClip().duration * 2.05 * rate * (air ? 0.53 : 1);
    ice.visible = frozen;
    ice.position.y = lift + 1;
    showImpact(
      frozen || state?.done ? 0 : scorch,
      rapid ? 1.8 : 1.4,
      lift,
      reduce,
    );
    const surge = !!state?.surge;
    for (const [i, streak] of streaks.entries()) {
      streak.visible = !!rate && !frozen && surge && (!reduce || i < 2);
      if (!streak.visible) continue;
      const t = reduce ? 0.5 : ((state?.seconds ?? x / 6) * 2.3 + i * 0.31) % 1;
      const size = 0.07 + (1 - t) * 0.047;
      streak.material = i % 2 ? flash : amber;
      streak.scale.set(1.13 - 0.4 * t, size * 0.72, size * 0.75);
      streak.position.set(-1.28 - 1.7 * t, lift + 0.26 + i * 0.32, 0.56);
    }
    if (!frozen) {
      mixer.update(dt);
      armor?.animate(dt, rate, air);
    }
  }
  return { base, update, badge, body };
}

// Two mouths lead into the same crystal tunnel. The first appears before
// the last jump, the second after landing. Keep them clear of takeoff pads.
function tunnelMouth() {
  const mouth = new T.Group();
  const disc = new T.CircleGeometry(1, 24);
  const stone = new T.DodecahedronGeometry(1);
  const crystal = new T.OctahedronGeometry(1);
  // Nested rims darken toward the shaft. The raised back edge keeps the
  // opening legible even with the low solo camera.
  for (const [size, height, color] of [
    [1, 0.06, 0x2c1553],
    [0.94, 0.08, 0x49fff2],
    [0.89, 0.1, 0x5540ae],
    [0.78, 0.12, 0x291457],
    [0.68, 0.14, 0x090720],
  ]) {
    const ring = new T.Mesh(disc, new T.MeshBasicMaterial({ color }));
    ring.rotation.x = -Math.PI / 2;
    ring.scale.set(2.1 * size, 1.61 * size, 1);
    ring.position.set(0, height, (1 - size) * 0.58);
    mouth.add(ring);
  }
  const rock = [0x443374, 0x584487, 0x7663ad].map(
    (color) => new T.MeshLambertMaterial({ color, flatShading: true }),
  );
  const gems = [0x36eefe, 0xd677ff].map(
    (color) =>
      new T.MeshLambertMaterial({
        color,
        emissive: color,
        emissiveIntensity: 0.36,
        flatShading: true,
      }),
  );
  for (let i = 0; i < 16; i++) {
    const a = (i * Math.PI) / 8,
      back = Math.max(0, -Math.sin(a));
    const stoneWall = new T.Mesh(stone, rock[i % 3]);
    stoneWall.position.set(2.15 * Math.cos(a), 0.05, 1.64 * Math.sin(a));
    stoneWall.scale.set(0.34, 0.18 + back * (0.32 + 0.18 * (i % 2)), 0.51);
    stoneWall.rotation.y = -a;
    mouth.add(stoneWall);
    if (back > 0.25 && i !== 12) {
      const shard = new T.Mesh(crystal, gems[i % 2]);
      shard.scale.set(0.23, i % 2 ? 0.7 : 1.04, 0.24);
      shard.position.copy(stoneWall.position);
      shard.position.y = 0.42;
      shard.rotation.z = 0.55 * Math.cos(a);
      mouth.add(shard);
    }
  }
  return mouth;
}

// Reuse this scene across visits. Loading an alternate racer never changes
// the model shown on a wildlife card or a newer selection in the race.
export function dashScene() {
  const scene = new T.Scene(),
    camera = new T.PerspectiveCamera(43, 1, 0.1, 240);
  const { distant, hurdles, dress } = ridge(scene);
  const fly = dragon(scene);
  const holes = [tunnelMouth(), tunnelMouth()];
  scene.add(...holes);
  const center = new T.Vector3(),
    edge = new T.Vector3();
  const entrances = holes.map(() => ({ visible: false, x: 0, y: 0, size: 0 }));
  const cache = new Map<number, ReturnType<typeof dinosaur>>();
  function get(index: number) {
    if (!cache.has(index)) {
      cache.set(
        index,
        dinosaur(index)
          .then((d) => {
            scene.add(d.base);
            d.base.visible = false;
            return d;
          })
          .catch((e) => {
            cache.delete(index);
            throw e;
          }),
      );
    }
    return cache.get(index)!;
  }
  let player: Awaited<ReturnType<typeof dinosaur>> | undefined;
  let rival: typeof player;
  const lineup = new Map<number, Awaited<ReturnType<typeof dinosaur>>>();
  async function prepare() {
    await Promise.all(
      [0, 1, 2, 3].map(async (i) => lineup.set(i, await get(i))),
    );
  }
  let choice = 0;
  async function choose(index: number) {
    const id = ++choice;
    const [a, b] = await Promise.all([get(index), get(4)]);
    if (id !== choice) return;
    for (const racer of lineup.values()) racer.base.visible = false;
    if (player) player.base.visible = false;
    player = a;
    rival = b;
    player.base.visible = true;
  }
  const sun = new T.Mesh(
    new T.CircleGeometry(4.5, 40),
    new T.MeshBasicMaterial({ color: 0xfffbd8, fog: false }),
  );
  scene.add(sun);
  const sphere = new T.IcosahedronGeometry(0.4, 1);
  const frost = new T.MeshBasicMaterial({ color: 0xe7ffff });
  const blue = new T.MeshBasicMaterial({ color: 0x37dfff });
  const shots = racers.slice(0, 4).map(() =>
    Array.from({ length: 6 }, (_, i) => {
      const ball = new T.Mesh(sphere, i % 2 ? blue : frost);
      ball.scale.setScalar(1 - i * 0.155);
      scene.add(ball);
      return ball;
    }),
  );
  const from = new T.Vector3(),
    to = new T.Vector3();
  const stageX = finish + 10;
  const places = [stageX, stageX - 4.1, stageX + 4.1];
  const steps = places.map((x, i) => {
    const h = i === 0 ? 0.89 : 0.39;
    const step = new T.Group();
    const cap = new T.Mesh(
      new T.CylinderGeometry(1.92, 2.04, h, 12),
      new T.MeshLambertMaterial({ color: i === 0 ? 0xf9bb3c : 0x73cddd }),
    );
    const snow = new T.Mesh(
      new T.CylinderGeometry(1.93, 1.97, 0.105, 12),
      new T.MeshLambertMaterial({ color: 0xfff9eb }),
    );
    snow.position.y = h / 2;
    step.add(cap, snow);
    step.position.set(x, altitude(x) + h / 2, bend(x));
    scene.add(step);
    return { step, h, cap };
  });
  let time = 0,
    transition = 0,
    coast = 0;
  function render(
    renderer: T.WebGLRenderer,
    c: Climb,
    mode: "ready" | "run" | "paused" | "end",
    dt: number,
    reduce: boolean,
    competitors?: Climb[],
    theme = 0,
    podium?: { dino: number; champion: boolean }[],
  ) {
    if (!player || !rival) return;
    const aspect =
      renderer.domElement.clientWidth /
      Math.max(1, renderer.domElement.clientHeight);
    const intro = mode === "ready",
      running = mode === "run";
    if (!running && (mode === "paused" || reduce)) dt = 0;
    time += dt;
    transition = intro ? 0 : reduce ? 1 : Math.min(1, transition + dt * 0.82);
    const u = transition ** 2 * (3 - 2 * transition);
    // Follow the winner through the gate and let the player land on the plateau.
    // The official race clock stops at the line.
    coast = c.done ? (reduce ? 1 : Math.min(1, coast + dt)) : 0;
    const x = c.distance + 4 * (1 - (1 - coast) ** 2),
      ground = altitude(x),
      z = bend(x);
    const groupRace = !!competitors && !intro;
    const ceremony = !!podium && mode === "end";
    const below = underground(c) && !intro && !ceremony;
    dress(theme, ceremony ? stageX : x, time, reduce, below);
    sun.visible = !below;
    sun.material.color.setHex(theme === 2 ? 0xe2f7ff : 0xfffbd8);
    for (const d of lineup.values()) {
      d.base.scale.setScalar(groupRace && !ceremony ? 0.81 : 1);
      d.badge.visible = groupRace && !ceremony;
    }
    rival.badge.visible = false;
    player.badge.visible = groupRace && !ceremony;
    player.update(
      x,
      groupRace ? 2.03 : 1.55,
      Math.max(0, c.jump / airtime - coast),
      running && !c.done
        ? c.blocked || c.caught
          ? 0
          : strideRate(c)
        : c.done && coast < 0.9
          ? 1 - coast * 0.6
          : 0,
      dt,
      c,
      false,
      reduce,
    );
    rival.base.visible = !intro && !competitors && !below;
    for (const d of lineup.values()) if (d !== player) d.base.visible = false;
    if (competitors)
      for (const [i, other] of competitors.entries()) {
        const remote = lineup.get(other.dino)!;
        remote.base.visible =
          !intro && sameRoute(c, other) && Math.abs(other.distance - x) < 24;
        if (!remote.base.visible) continue;
        remote.update(
          other.distance,
          competitors.length === 1 ? -1.55 : -0.16 - i * 2.06,
          other.jump / airtime,
          running && !other.done && !other.blocked && !other.caught
            ? strideRate(other)
            : 0,
          dt,
          other,
          true,
          reduce,
        );
      }
    if (rival.base.visible) {
      const gap = c.logs.find((at) => Math.abs(at - c.rival) < 3.8);
      rival.update(
        c.rival,
        -1.55,
        gap === undefined ? 0 : 0.5 + (gap - c.rival) / 7.6,
        running && c.rival < finish
          ? c.pipScorch
            ? c.rapid
              ? 0.4
              : 0.72
            : 0.93
          : 0,
        dt,
        undefined,
        false,
        reduce,
        !!c.pipFrozen,
        c.pipScorch,
        c.rapid,
      );
    }
    steps.forEach(
      ({ step }, i) => (step.visible = ceremony && i < podium!.length),
    );
    if (ceremony) {
      for (const [i, { dino: id, champion }] of podium.entries()) {
        const height = champion ? 0.89 : 0.39;
        const { cap, step, h } = steps[i];
        cap.material.color.setHex(champion ? 0xf9bb3c : 0x73cddd);
        step.scale.y = height / h;
        step.position.y = altitude(step.position.x) + height / 2;
        const actor = lineup.get(id)!;
        actor.base.visible = true;
        const spot = places[i];
        actor.update(spot, 0, 0, 0, dt);
        actor.base.rotation.y = i === 2 ? -1.9 : -0.62;
        actor.base.position.y += height + (0.055 * height) / h;
        actor.base.position.y += reduce
          ? 0
          : Math.max(0, Math.sin((time - i * 0.25) * 3)) * 0.21;
      }
    }
    fly(c, time, reduce, ceremony || below);
    for (const trail of shots) for (const ball of trail) ball.visible = false;
    if (running || mode === "paused") {
      const runners = [c, ...(competitors ?? [])];
      function point(id: number, v: T.Vector3) {
        const actor =
          id === 4 ? rival : id === c.dino ? player : lineup.get(id);
        if (actor?.base.visible)
          return v
            .copy(actor.base.position)
            .addScaledVector(
              T.Object3D.DEFAULT_UP,
              actor.body.position.y + 1.35,
            );
        const d = runners.find((r) => r.dino === id)?.distance ?? x;
        return v.set(d, altitude(d) + 1.35, bend(d));
      }
      for (const r of runners) {
        if (!r.flight || r.done || !sameRoute(c, r)) continue;
        point(r.dino, from);
        point(r.target, to);
        shots[r.dino].forEach((ball, i) => {
          const t = 1 - r.flight / flightTime - i * 0.04;
          if (t < 0 || (reduce && i > 0)) return;
          ball.visible = true;
          ball.material = r.fiery
            ? i === 0
              ? amber
              : i < 3
                ? flash
                : flare
            : i % 2
              ? blue
              : frost;
          ball.position.lerpVectors(from, to, t);
          if (r.fiery) {
            // Skim the fireball along the road so a jump visibly clears it.
            ball.position.y =
              altitude(ball.position.x) +
              0.62 +
              (reduce ? 0 : 0.18 * Math.sin(t * Math.PI));
          } else if (!reduce) ball.position.y += 1.24 * Math.sin(t * Math.PI);
        });
      }
    }
    for (const [
      i,
      { star, emblem, pile, marker, launch, objects },
    ] of hurdles.entries()) {
      const at = c.logs[i];
      marker.visible = !ceremony && at - x > -16 && at - x < 38;
      if (!marker.visible) continue;
      const kind = c.kinds[i];
      if (marker.position.x !== at || marker.name !== kind) {
        marker.name = kind;
        const stripe = at - takeoff(kind);
        for (const item of objects) item.object.visible = item.kind === kind;
        star.position.y = kind === "spring" ? 3.85 : 2.87;
        marker.position.set(at, altitude(at), bend(at));
        launch.position.set(
          stripe - at,
          altitude(stripe) - altitude(at) + 0.075,
          bend(stripe) - bend(at) + 1.88,
        );
        launch.rotation.z = slope(stripe);
      }
      for (let h = 0; h < pile.length; h++)
        pile[h].visible = kind === "log" && h < c.stacks[i];
      if (emblem) {
        emblem.visible = c.items && i >= c.passed;
        emblem.position.copy(star.position);
        emblem.rotation.y = -0.48 + (reduce ? 0 : 0.16 * Math.sin(time * 2.4));
      }
      star.visible = i >= c.passed && !(c.items && emblem);
      star.rotation.y = -0.48 + (reduce ? 0 : Math.sin(time * 2.4) * 0.55);
      star.rotation.z = reduce ? 0 : Math.sin(time * 2.6) * 0.08;
    }
    // Start beside the chosen dinosaur, then pull back into a tracking shot.
    const portrait = aspect < 1;
    const widthScale = Math.max(
      1,
      (intro ? 0.96 : groupRace ? 1.13 : 1.24) / aspect,
    );
    const distance = (groupRace ? 12.75 : 7.8 + 4.45 * u) * widthScale;
    (scene.fog as T.FogExp2).density = Math.min(0.017, 0.19 / distance);
    const offset = portrait ? 0 : -1.55;
    const aim = offset + ((groupRace ? 3.05 : 2.65) - offset) * u;
    const rise = 0.96 + 1.18 * u;
    const angle = groupRace ? -0.37 : reduce ? -0.43 : 0.36 - 0.89 * u;
    const y = ground + rise;
    camera.position.set(
      x + aim + Math.sin(angle) * distance,
      y + distance * (groupRace ? 0.495 : 0.11 + 0.155 * u),
      z + 1.2 + Math.cos(angle) * distance,
    );
    camera.lookAt(
      x + aim,
      groupRace ? ground + 0.96 : y,
      z + (groupRace ? 0 : 1.2),
    );
    if (ceremony) {
      const wide = aspect > 1.19 && renderer.domElement.clientWidth >= 950;
      const dz = Math.max(12.5, (wide ? 32 : 16.8) / aspect);
      const focus = wide ? stageX + 6.6 : stageX;
      const high = altitude(stageX) + 1 - (wide ? 0 : dz * 0.225);
      camera.position.set(focus, high + dz * 0.12, dz);
      camera.lookAt(focus, high, 0);
    }
    for (const d of lineup.values()) {
      d.badge.quaternion
        .copy(d.base.quaternion)
        .invert()
        .multiply(camera.quaternion);
      d.badge.scale.setScalar(portrait ? 1.38 : 0.84);
    }
    camera.aspect = aspect;
    camera.updateProjectionMatrix();
    // The distant massif moves more slowly than the ridge underfoot.
    distant.position.set(
      x * 0.79,
      ground * 0.79 - (groupRace && !ceremony ? 34 : 6),
      z - 4,
    );
    sun.renderOrder = -1;
    sun.position
      .set(0.29 * aspect, 0.19, -1)
      .multiplyScalar(96)
      .applyQuaternion(camera.quaternion)
      .add(camera.position);
    sun.quaternion.copy(camera.quaternion);
    // Project the road openings into the same viewport as the touch controls.
    // Reuse the world coordinates after any resize or camera movement.
    const available = running && caveOpen(c);
    if (available) camera.updateMatrixWorld();
    for (const [i, hole] of holes.entries()) {
      const target = entrances[i];
      const at = c.attacks[c.dragon] - (i ? 5.7 : 23.8);
      const gap = at - x;
      target.visible = hole.visible = available && gap >= -3.8 && gap < 21;
      if (!hole.visible) continue;
      hole.position.set(at, altitude(at) + 0.09, bend(at) + 1.34);
      hole.rotation.z = slope(at);
      const width = renderer.domElement.clientWidth;
      const height = renderer.domElement.clientHeight;
      center.copy(hole.position).project(camera);
      edge.set(at + 2, altitude(at + 2), hole.position.z).project(camera);
      target.x = (center.x + 1) * width * 0.5;
      target.y = (1 - center.y) * height * 0.5;
      target.size = Math.max(54, Math.abs(edge.x - center.x) * width);
      target.visible =
        gap >= -1.6 &&
        target.x > 0 &&
        target.x < width &&
        target.y > 0 &&
        target.y < height;
    }
    renderer.render(scene, camera);
  }
  return { choose, render, prepare, entrances };
}
