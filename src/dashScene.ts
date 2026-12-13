import * as T from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { modelUrl } from "./stage";
import { altitude, bend, ridge, slope } from "./ridge";
import { dragon } from "./dragon";
import { airtime, finish, captureTime, jumpHeight, type Climb } from "./climb";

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
  { model: "Parasaurolophus", name: "Pip", colour: 0x20609c, accent: 0x45bfdf },
];
const loader = new GLTFLoader();
async function dinosaur(index: number) {
  const skin = racers[index];
  const { scene: model, animations } = await loader.loadAsync(modelUrl(skin));
  const box = new T.Box3().setFromObject(model, true);
  const scale = (index === 3 ? 3.9 : 4.65) / (box.max.z - box.min.z);
  model.position.y = -box.min.y * scale;
  model.scale.setScalar(scale);
  model.rotation.y = Math.PI / 2;
  const body = new T.Group();
  body.add(model);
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
      Red: index === 3 ? 0xff8d50 : 0xa93338,
    };
    if (color[m.name]) m.color.set(color[m.name]);
  });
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
  base.add(body, shadow);
  const mixer = new T.AnimationMixer(model);
  const action = (end: string) =>
    mixer.clipAction(animations.find((a) => a.name.endsWith(end))!);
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
  ) {
    // Ease corrections from delayed remote inputs without changing scores.
    if (smooth && Math.abs(base.position.x - x) < 14)
      x = Math.min(
        base.position.x + dt * 12,
        T.MathUtils.damp(base.position.x, x, 13, dt),
      );
    base.position.set(x, altitude(x) + 0.055, bend(x) + lane);
    base.rotation.z = slope(x);
    body.rotation.y = -Math.atan(0.106 * Math.cos(x * 0.066));
    const target = state?.caught
      ? reduce
        ? 0.35
        : 1.25 * Math.sin((Math.PI * state.caught) / captureTime)
      : jumpHeight(air);
    const lift = smooth
      ? T.MathUtils.damp(body.position.y, target, 16, dt)
      : target;
    body.scale.y = T.MathUtils.damp(
      body.scale.y,
      state?.duck ? 0.48 : 1,
      23,
      dt || 1,
    );

    body.position.y = lift;
    body.rotation.z = air ? 0.26 * Math.sin(air * 2 * Math.PI) : 0;
    shadow.scale.set(1.54 - lift * 0.22, 0.66 - lift * 0.1, 1);
    shadow.material.opacity = 0.31 - lift * 0.085;
    const next = rate ? run : idle;
    if (active !== next) {
      active.stop();
      active = next;
      next.reset().play();
    }
    run.timeScale = run.getClip().duration * 2.05 * rate * (air ? 0.53 : 1);
    mixer.update(dt);
  }
  return { base, update };
}

// Reuse this scene across visits. Loading an alternate racer never changes
// the model shown on a wildlife card or a newer selection in the race.
export function dashScene() {
  const scene = new T.Scene(),
    camera = new T.PerspectiveCamera(43, 1, 0.1, 240);
  const { distant, hurdles } = ridge(scene);
  const fly = dragon(scene);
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
    await Promise.all([0, 1, 2].map(async (i) => lineup.set(i, await get(i))));
  }
  let choice = 0;
  async function choose(index: number) {
    const id = ++choice;
    const [a, b] = await Promise.all([get(index), get(3)]);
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
    player.update(
      x,
      1.55,
      Math.max(0, c.jump / airtime - coast),
      running && !c.done
        ? c.blocked || c.caught
          ? 0
          : c.boost
            ? 1.22
            : 1
        : c.done && coast < 0.9
          ? 1 - coast * 0.6
          : 0,
      dt,
      c,
      false,
      reduce,
    );
    rival.base.visible = !intro && !competitors;
    for (const d of lineup.values()) if (d !== player) d.base.visible = false;
    if (competitors)
      for (const [i, other] of competitors.entries()) {
        const remote = lineup.get(other.dino)!;
        remote.base.visible = !intro && Math.abs(other.distance - x) < 24;
        if (!remote.base.visible) continue;
        remote.update(
          other.distance,
          competitors.length === 1 ? -1.55 : -0.25 - i * 1.94,
          other.jump / airtime,
          running && !other.done && !other.blocked && !other.caught
            ? other.boost
              ? 1.22
              : 1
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
        running && c.rival < finish ? 0.93 : 0,
        dt,
      );
    }
    fly(c, time, reduce);
    for (const [i, { star, pile, marker }] of hurdles.entries()) {
      const at = c.logs[i];
      marker.visible = at - x > -16 && at - x < 38;
      if (!marker.visible) continue;
      if (marker.position.x !== at)
        marker.position.set(at, altitude(at), bend(at));
      for (let h = 0; h < pile.length; h++) pile[h].visible = h < c.stacks[i];
      star.visible = i >= c.passed;
      star.rotation.y = -0.48 + (reduce ? 0 : Math.sin(time * 2.4) * 0.55);
      star.rotation.z = reduce ? 0 : Math.sin(time * 2.6) * 0.08;
    }
    // Start beside the chosen dinosaur, then pull back into a tracking shot.
    const portrait = aspect < 1;
    const widthScale = Math.max(1, (intro ? 0.96 : 1.24) / aspect);
    const distance = (7.8 + 3.65 * u) * widthScale;
    const offset = portrait ? 0 : -1.55;
    const aim = offset + (2.65 - offset) * u;
    const rise = 0.96 + 0.94 * u;
    const angle = reduce ? -0.43 : 0.36 - 0.89 * u;
    const y = ground + rise;
    camera.position.set(
      x + aim + Math.sin(angle) * distance,
      y + distance * (0.11 + 0.155 * u),
      z + 1.2 + Math.cos(angle) * distance,
    );
    camera.lookAt(x + aim, y, z + 1.2);
    camera.aspect = aspect;
    camera.updateProjectionMatrix();
    // The distant massif moves more slowly than the ridge underfoot.
    distant.position.set(x * 0.79, ground * 0.79 - 6, z - 4);
    sun.position
      .set(0.29 * aspect, 0.19, -1)
      .multiplyScalar(96)
      .applyQuaternion(camera.quaternion)
      .add(camera.position);
    sun.quaternion.copy(camera.quaternion);
    renderer.render(scene, camera);
  }
  return { choose, render, prepare };
}
