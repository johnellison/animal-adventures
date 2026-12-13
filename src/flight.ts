import type { OrthographicCamera } from "three";
import type { buildGlobe } from "./globe";
import { animals } from "./animals";
import "./flight.css";

function smooth(t: number, start: number, end: number) {
  const x = Math.min(1, Math.max(0, (t - start) / (end - start)));
  return x * x * (3 - 2 * x);
}
const radians = Math.PI / 180;
const bearing = (i: number) => -(90 + animals[i].coords[1]) * radians;

// A single continuous camera move from the desk (or the previous coordinates)
// to a point on the sphere. We keep the original canvas and map texture.
export function fly(
  globe: ReturnType<typeof buildGlobe>,
  camera: OrthographicCamera,
  from: number,
  to: number,
  heading: number,
  departure: DOMRect,
) {
  const game = document.querySelector<HTMLElement>("#game")!;
  const origin = game.getBoundingClientRect();
  const [lat, lon] = animals[to].coords;
  const desk = from < 0;
  const startHeading = desk ? heading : bearing(from);
  const turn = bearing(to) - startHeading;
  const arc = Math.atan2(Math.sin(turn), Math.cos(turn));
  const pitch = desk ? 0 : animals[from].coords[0] * radians - 0.14;
  const duration = desk ? 2650 : 1720;
  const start = performance.now();
  const radius = desk
    ? departure.height /
      Math.max(2.85, (2.43 * departure.height) / departure.width)
    : Math.min(origin.width, origin.height) * 0.42;
  const dx = desk
    ? departure.left + departure.width / 2 - origin.left - origin.width / 2
    : 0;
  const dy = desk
    ? departure.top +
      departure.height / 2 -
      origin.top -
      origin.height / 2 -
      radius * 0.14
    : 0;
  const overlay = document.createElement("div");
  overlay.className = "sky";
  overlay.setAttribute("aria-hidden", "true");
  const coord = (n: number, a: string, b: string) =>
    Math.abs(n).toFixed(1) + "° " + (n >= 0 ? a : b);
  overlay.innerHTML = `<div class="air"><i></i><i></i><i></i><i></i></div>
   <div class="target"></div>
   <div class="route-label"><small>${coord(lat, "N", "S")} &nbsp; ${coord(lon, "E", "W")}</small>
   ${animals[to].place}</div>
   <span class="skip-flight">Tap to skip</span>`;
  game.append(overlay);
  delete game.dataset.landed;
  game.dataset.diving = "";
  globe.room.visible = true;
  globe.room.rotation.x = 0.14;
  globe.mark(to);
  camera.position.set(0, 0, 7);
  camera.zoom = 1;
  function step(ms: number) {
    const t = Math.max(0, (ms - start) / duration);
    const w = game.clientWidth,
      h = game.clientHeight;
    const pan = smooth(t, 0, 0.49);
    // Level the desk's tilted axis as we face the chosen longitude and latitude.
    globe.spin.rotation.y = startHeading + arc * pan;
    globe.tilt.rotation.z = desk ? -0.22 * (1 - pan) : 0;
    globe.tilt.rotation.x = pitch + (lat * radians - 0.14 - pitch) * pan;
    const push = smooth(t, 0.17, 0.84);
    const size = radius * Math.pow((Math.max(w, h) * 3.6) / radius, push);
    const left = -(w * 0.5 + dx * (1 - pan)) / size;
    const top = (h * 0.5 + dy * (1 - pan)) / size;
    camera.left = left;
    camera.right = left + w / size;
    camera.top = top;
    camera.bottom = top - h / size;
    camera.updateProjectionMatrix();
    const shrink = 1 - smooth(t, 0.18, 0.42);
    for (const ornament of globe.ornaments) ornament.scale.setScalar(shrink);
    globe.dotted.visible = t < 0.3;
    globe.destination.scale.setScalar(
      (1 - smooth(t, 0.49, 0.65)) * Math.min(1, 14 / size / 0.067),
    );
    overlay.style.setProperty(
      "--mist",
      String(0.73 * smooth(t, 0.44, 0.66) * (1 - smooth(t, 0.71, 0.98))),
    );
    overlay.style.setProperty(
      "--rush",
      String(0.54 + smooth(t, 0.35, 0.98) * 2.55),
    );
    overlay.style.setProperty(
      "--pin",
      String(smooth(t, 0.42, 0.49) * (1 - smooth(t, 0.57, 0.69))),
    );
    overlay.style.setProperty(
      "--title",
      String(smooth(t, 0.04, 0.19) * (1 - smooth(t, 0.75, 0.94))),
    );
    game.style.setProperty("--airborne", String(1 - smooth(t, 0.58, 0.83)));
    game.style.setProperty("--approach", String(1 - smooth(t, 0.6, 1)));
    return t >= 1;
  }
  function dispose() {
    overlay.remove();
    delete game.dataset.diving;
    game.dataset.landed = "";
    game.style.removeProperty("--airborne");
    game.style.removeProperty("--approach");
    globe.tilt.rotation.z = -0.22;
    globe.tilt.rotation.x = 0;
    globe.mark(-1);
    globe.destination.scale.setScalar(1);
    globe.dotted.visible = true;
    for (const ornament of globe.ornaments) ornament.scale.setScalar(1);
  }
  return { step, dispose, to };
}
