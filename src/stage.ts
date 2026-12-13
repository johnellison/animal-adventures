import * as T from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { animals, tile } from "./animals";
import { scenery } from "./habitat";
import { mapSource, buildGlobe } from "./globe";

const canvas = document.querySelector<HTMLCanvasElement>("#world")!;
const stage = document.querySelector<HTMLElement>("#stage")!;
const still = document.querySelector<HTMLElement>("#still")!;
const reduce = matchMedia("(prefers-reduced-motion: reduce)");
const loader = new GLTFLoader();
let needsPaint = true;
const globe = buildGlobe(() => {
  needsPaint = true;
});
reduce.addEventListener("change", () => {
  needsPaint = true;
});
const scene = new T.Scene();
const camera = new T.OrthographicCamera(-1, 1, 1, -1, 0.1, 50);
camera.position.z = 7;
const light = new T.DirectionalLight(0xffefd3, 2.25);
light.position.set(-3, 5, 4);
const rim = new T.DirectionalLight(0xffdda2, 2.5);
rim.position.set(3, 3, -3);
scene.add(
  globe.room,
  light,
  rim,
  new T.HemisphereLight(0xfff9f0, 0xc5d7fe, 1.62),
);
const display = new T.Group();
scene.add(display);
const habitats = new Map<number, ReturnType<typeof scenery>>();
let floor = 0,
  arrival = 0,
  flare = 0;
const shade = new T.MeshBasicMaterial({ color: 0x102634 });
const natural = new Map<T.Mesh, T.Material | T.Material[]>();
let renderer: T.WebGLRenderer | undefined;
let active = -1,
  revealed = false,
  detail = 0,
  loaded = false;
let heading = 0,
  goal = 0,
  zoom = 1,
  mixer: T.AnimationMixer | undefined,
  elapsed = 0;
let gesture: { id: number; x: number; start: number } | undefined;
let onSelect: (i: number) => void = () => {};
let turns = 0,
  playingMotion = false;
const rattle = new T.Group();
let returnToIdle: (() => void) | undefined;
const pool = new Map<
  number,
  Promise<{ model: T.Group; clips: T.AnimationClip[]; foot: number }>
>();
function sidewinder() {
  const model = new T.Group();
  const sand = new T.MeshStandardMaterial({ color: 0xd99c56, roughness: 0.81 });
  const brown = new T.MeshStandardMaterial({ color: 0x794022 });
  function ellipsoid(
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    mat: T.Material,
  ) {
    const e = new T.Mesh(new T.SphereGeometry(1, 20, 12), mat);
    e.scale.set(w, h, d);
    e.position.set(x, y, z);
    model.add(e);
    return e;
  }
  const path = [
    new T.Vector3(0.37, 0.7, 0.52),
    new T.Vector3(0.32, 0.58, 0.33),
    new T.Vector3(0.42, 0.3, 0.1),
  ];
  for (let j = 0; j <= 55; j++) {
    const angle = j * 0.182;
    path.push(
      new T.Vector3(
        Math.cos(angle) * (0.46 + j * 0.006),
        0.217 - j * 0.002,
        Math.sin(angle) * (0.34 + j * 0.004),
      ),
    );
  }
  path.push(
    new T.Vector3(-0.88, 0.22, -0.14),
    new T.Vector3(-0.93, 0.46, -0.07),
  );
  const curve = new T.CatmullRomCurve3(path);
  model.add(new T.Mesh(new T.TubeGeometry(curve, 160, 0.108, 14, false), sand));
  for (let k = 1; k < 44; k++) {
    const p = curve.getPointAt(k / 44);
    const spot = ellipsoid(p.x, p.y + 0.083, p.z, 0.082, 0.037, 0.046, brown);
    spot.quaternion.setFromUnitVectors(
      new T.Vector3(0, 0, 1),
      curve.getTangentAt(k / 44),
    );
  }
  ellipsoid(0.37, 0.71, 0.57, 0.19, 0.114, 0.215, sand);
  const black = new T.MeshStandardMaterial({ color: 0x1d1109 });
  for (const side of [-1, 1]) {
    ellipsoid(0.37 + 0.13 * side, 0.746, 0.673, 0.042, 0.045, 0.042, black);
    ellipsoid(0.37 + 0.13 * side, 0.802, 0.648, 0.044, 0.043, 0.049, brown);
    ellipsoid(0.37 + 0.06 * side, 0.73, 0.772, 0.01, 0.014, 0.012, black);
  }
  rattle.position.set(-0.93, 0.46, -0.07);
  model.add(rattle);
  for (let k = 0; k < 5; k++)
    rattle.attach(
      ellipsoid(
        -0.93 - k * 0.012,
        0.46 + k * 0.05,
        -0.07,
        0.104 - k * 0.014,
        0.054,
        0.092 - k * 0.012,
        k % 2 ? sand : brown,
      ),
    );
  return { model, clips: [] as T.AnimationClip[] };
}
function load(i: number) {
  if (!pool.has(i)) {
    const item = animals[i];
    const p =
      i === 2
        ? Promise.resolve(sidewinder())
        : loader
            .loadAsync("/models/" + item.model + ".glb")
            .then((g) => ({ model: g.scene, clips: g.animations }));
    pool.set(
      i,
      p.then(({ model, clips }) => {
        const bounds = new T.Box3().setFromObject(model, true);
        const size = bounds.getSize(new T.Vector3());
        const scale = Math.min(2.14 / Math.max(size.x, size.z), 1.52 / size.y);
        const pivot = new T.Group();
        pivot.position
          .copy(bounds.getCenter(new T.Vector3()))
          .multiplyScalar(-scale);
        pivot.scale.setScalar(scale);
        pivot.add(model);
        model.traverse((o) => {
          if (o instanceof T.Mesh) {
            const mat = o.material;
            if (i === 4 && mat.color) {
              mat.color.set(
                (
                  {
                    LightBrown: 0xffdfa5,
                    Purple: 0x678372,
                    Brown: 0x90542c,
                  } as Record<string, number>
                )[mat.name] || 0x769686,
              );
            }
            if (i === 1 && mat.color)
              mat.color.set(mat.name === "Top" ? 0x467993 : 0xe4f6f9);
            if (i === 3 && mat.color) {
              mat.color.set(
                (
                  {
                    Green: 0x104fe4,
                    Yellow: 0x228bfa,
                    Red: 0x101c37,
                    Black: 0x081026,
                  } as Record<string, number>
                )[mat.name] || 0x133799,
              );
            }
            if (i === 3 && mat.name === "Green") {
              // Use rest-pose coordinates so the markings stay on the skin during a jump.
              const box = new T.Box3().setFromBufferAttribute(
                o.geometry.attributes.position,
              );
              mat.onBeforeCompile = (
                shader: T.WebGLProgramParametersWithUniforms,
              ) => {
                shader.uniforms.freq = {
                  value: 12 / box.getSize(new T.Vector3()).length(),
                };
                shader.vertexShader =
                  "varying vec3 skinPos;\n" +
                  shader.vertexShader.replace(
                    "#include <begin_vertex>",
                    "#include <begin_vertex>\n skinPos = position;",
                  );
                shader.fragmentShader =
                  "varying vec3 skinPos; uniform float freq;\n" +
                  shader.fragmentShader.replace(
                    "#include <color_fragment>",
                    `#include <color_fragment>
        vec3 p = skinPos*freq;
        vec3 cell = floor(p);
        vec3 center = 0.5+0.39*sin(vec3(dot(cell,vec3(45.,7.,29.)),dot(cell,vec3(9.,24.,17.)),dot(cell,vec3(31.,11.,5.))));
        float s = smoothstep(0.215,0.25,length(fract(p)-center));
        diffuseColor.rgb=mix(vec3(0.003,0.008,0.018),diffuseColor.rgb,s);`,
                  );
              };
            }
            natural.set(o, mat);
          }
        });
        return { model: pivot, clips, foot: (size.y * scale) / 2 };
      }),
    );
  }
  return pool.get(i)!;
}
function fallback() {
  const needed = active < 0 ? !renderer : !renderer || !loaded;
  still.hidden = !needed;
  canvas.hidden = needed;
  if (!needed) return;
  still.className = active < 0 ? "map" : revealed ? "portrait" : "unknown";
  still.style.cssText = active < 0 ? "" : tile(active);
  still.innerHTML = active < 0 ? "" : revealed ? "" : "?";
  if (active < 0) {
    const map = new Image();
    map.alt = "";
    map.src = mapSource;
    still.append(map);
  }
}
function resize() {
  needsPaint = true;
  if (!renderer) return;
  const w = stage.clientWidth,
    h = stage.clientHeight;
  if (!w || !h) return;
  renderer.setSize(w, h, false);
  const aspect = w / h;
  const height =
    active < 0 ? Math.max(2.85, 2.43 / aspect) : Math.max(2.26, 2.7 / aspect);
  const offset = active < 0 ? -0.14 : 0;
  camera.top = height / 2 + offset;
  camera.bottom = -height / 2 + offset;
  camera.left = (-height * aspect) / 2;
  camera.right = -camera.left;
  camera.updateProjectionMatrix();
}
function lost() {
  renderer = undefined;
  fallback();
}
function applyMaterial() {
  needsPaint = true;
  display.traverse((o) => {
    if (o instanceof T.Mesh) o.material = revealed ? natural.get(o) : shade;
  });
}
export function show(index: number, open: boolean, clue = -1) {
  const changed = index !== active;
  const entering = !revealed && open;
  active = index;
  revealed = open;
  detail = clue;
  if (changed) {
    arrival = reduce.matches ? 0 : 1;
    if (index >= 0 && !habitats.has(index) && renderer) {
      const habitat = scenery(index);
      scene.add(habitat.root);
      habitats.set(index, habitat);
    }
    habitats.forEach((h, i) => (h.root.visible = i === index));
    elapsed = 0;
    turns = 0;
    rattle.rotation.z = 0;
    playingMotion = false;
    returnToIdle?.();
    returnToIdle = undefined;
    loaded = false;
    mixer?.stopAllAction();
    mixer = undefined;
    display.clear();
    heading = goal = index < 0 ? 0 : [-1.07, -1.24, 0.18, -0.73, -1.06][index];
    globe.room.visible = index < 0;
    display.visible = index >= 0;
    zoom = index < 0 || reduce.matches ? 1 : 0.45;
    resize();
    if (index >= 0 && renderer) {
      load(index)
        .then(({ model, clips, foot }) => {
          if (index !== active) return;
          display.add(model);
          loaded = true;
          floor = foot;
          if (clips.length) {
            mixer = new T.AnimationMixer(model);
            const idle = clips.find((c) => /idle$|swim$/i.test(c.name));
            if (idle) mixer.clipAction(idle).play();
          }
          applyMaterial();
          fallback();
        })
        .catch(() => {
          pool.delete(index);
          fallback();
        });
    }
  }
  if (entering && !reduce.matches) {
    zoom = 0.75;
    heading = goal - 0.72;
    flare = 1;
  }
  applyMaterial();
  fallback();
}
export function rotate(direction: number) {
  goal += direction * 0.65;
}
export function replay() {
  elapsed = 0;
  playingMotion = true;
  if (active === 2) {
    turns = 1;
    return;
  }
  const item = pool.get(active);
  if (item && mixer) {
    const playing = mixer;
    item.then(({ clips }) => {
      if (playing !== mixer) return;
      const walk =
        clips.find((c) => /walk$|jump$/i.test(c.name)) ||
        clips.find((c) => /swim$/i.test(c.name));
      if (!walk) return;
      returnToIdle?.();
      playing.stopAllAction();
      const a = playing.clipAction(walk).reset().setLoop(T.LoopOnce, 1);
      a.clampWhenFinished = true;
      a.play();
      function end() {
        playing.removeEventListener("finished", end);
        returnToIdle = undefined;
        playing.stopAllAction();
        const idle = clips.find((c) => /idle$|swim$/i.test(c.name));
        if (idle) {
          const action = playing
            .clipAction(idle)
            .reset()
            .setLoop(T.LoopRepeat, Infinity);
          action.clampWhenFinished = false;
          action.play();
        }
      }
      returnToIdle = end;
      playing.addEventListener("finished", end);
    });
  }
}
export function init(select: (i: number) => void) {
  onSelect = select;
  try {
    renderer = new T.WebGLRenderer({
      canvas,
      antialias: true,
      alpha: true,
      powerPreference: "high-performance",
    });
    renderer.setPixelRatio(Math.min(1.65, devicePixelRatio));
  } catch {
    lost();
  }
  canvas.addEventListener("webglcontextlost", lost);
  new ResizeObserver(resize).observe(stage);
  resize();
  stage.onpointerdown = (e) => {
    gesture = { id: e.pointerId, x: e.clientX, start: goal };
    stage.setPointerCapture(e.pointerId);
  };
  stage.onpointermove = (e) => {
    if (gesture?.id === e.pointerId)
      goal = gesture.start + ((e.clientX - gesture.x) * 5) / stage.clientWidth;
  };
  stage.onpointercancel = () => {
    gesture = undefined;
  };
  stage.onpointerup = (e) => {
    if (gesture && Math.abs(e.clientX - gesture.x) < 7 && active < 0) {
      const rect = stage.getBoundingClientRect();
      const ray = new T.Raycaster();
      ray.setFromCamera(
        new T.Vector2(
          ((e.clientX - rect.left) * 2) / rect.width - 1,
          1 - (2 * (e.clientY - rect.top)) / rect.height,
        ),
        camera,
      );
      const hit = ray.intersectObjects([globe.earth, ...globe.pins], false)[0];
      onSelect(hit?.object.userData.stop ?? -1);
    }
    gesture = undefined;
  };
  let last = 0,
    slowFrames = 0;
  function draw(ms: number) {
    if (!renderer) return;
    requestAnimationFrame(draw);
    if (document.hidden || ms - last < 1000 / 45) return;
    // Reduced motion keeps the last rendered frame until the player acts.
    if (reduce.matches && !needsPaint && heading === goal && !playingMotion) {
      last = ms;
      return;
    }
    needsPaint = false;
    const dt = Math.min((ms - last) / 1000, 0.07);
    last = ms;
    // Keep the canvas responsive when screen sharing on a small GPU.
    slowFrames = dt > 0.04 ? slowFrames + 1 : Math.max(0, slowFrames - 1);
    if (slowFrames >= 18 && renderer.getPixelRatio() > 0.85) {
      renderer.setPixelRatio(Math.max(0.85, renderer.getPixelRatio() * 0.76));
      slowFrames = 0;
    }
    elapsed += dt;
    if (elapsed > 2.5) playingMotion = false;
    const t = reduce.matches ? 0 : elapsed;
    const smooth = reduce.matches ? 1 : 1 - Math.exp(-8 * dt);
    heading =
      reduce.matches || gesture ? goal : heading + (goal - heading) * smooth;
    arrival = Math.max(0, arrival - dt * 0.95);
    flare = Math.max(0, flare - dt * 1.6);
    camera.position.z = 7;
    camera.position.x = active < 0 ? 0 : 0.75 * arrival ** 3;
    camera.position.y = active < 0 ? 0 : 0.68 * arrival ** 3;
    camera.zoom = 1 - 0.27 * arrival ** 2 + 0.065 * Math.sin(flare * Math.PI);
    camera.updateProjectionMatrix();
    light.intensity = 2.25 + flare * 2.1;
    if (active < 0) {
      globe.spin.rotation.y = heading + Math.sin(t * 0.55) * 0.082;
      globe.room.rotation.x = 0.14;
    } else {
      zoom += ((revealed ? 1 : detail === 0 ? 0.99 : 0.73) - zoom) * smooth;
      if (!reduce.matches || playingMotion) mixer?.update(dt);
      display.rotation.y = heading + Math.sin(t * 0.62) * 0.12;
      display.rotation.x = active === 2 ? 0.31 : 0.1;
      display.scale.setScalar(zoom);
      display.position.y =
        active === 1 ? Math.sin(t * 1.8) * 0.086 : (floor - 0.56) * zoom;
      habitats.get(active)?.animate(t, heading, arrival, zoom);
      if (active === 2) {
        display.scale.y *= 1 + 0.025 * Math.sin(t * 2.3);
        if (turns) {
          rattle.rotation.z = 0.31 * Math.sin(elapsed * 76);
          display.position.x = 0.05 * Math.sin(elapsed * 4);
          display.rotation.y += 0.35 * Math.sin(elapsed * 4);
          if (elapsed > Math.PI / 2) {
            turns = 0;
            rattle.rotation.z = 0;
            display.position.x = 0;
          }
        }
      } else display.position.x = 0;
    }
    renderer.render(scene, camera);
  }
  requestAnimationFrame(draw);
}
