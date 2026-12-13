import {
  ArrowUp,
  ChevronLeft,
  ChevronRight,
  Flag,
  House,
  MountainSnow,
  Pause,
  Play,
  Star,
  Trophy,
  type IconNode,
} from "lucide";
import { advanceClimb, finish, leap, logs, newClimb } from "./climb";
import { dashScene, racers } from "./dashScene";
import { sideQuest } from "./stage";
import * as audio from "./audio";
import "./dash.css";

let world: ReturnType<typeof dashScene> | undefined;
let selected = 0;
const reduce = matchMedia("(prefers-reduced-motion: reduce)");
function icon(nodes: IconNode) {
  return (
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
    nodes
      .map(
        ([tag, attrs]) =>
          "<" +
          tag +
          " " +
          Object.entries(attrs)
            .map(([k, v]) => k + '="' + v + '"')
            .join(" ") +
          "/>",
      )
      .join("") +
    "</svg>"
  );
}
export const mountainIcon = icon(MountainSnow);
export function openDash(panel: HTMLElement, exit: () => void) {
  let c = newClimb();
  let mode: "ready" | "run" | "paused" | "end" = "ready";
  let loaded = false,
    revision = 0,
    closed = false;
  let best = 0;
  try {
    best = Number(localStorage.getItem("wild-atlas-dash")) || 0;
  } catch {}
  const events = new AbortController();
  const options = { signal: events.signal };
  const find = (q: string) => panel.querySelector<HTMLElement>(q)!;
  const home =
    '<button class="glass round" aria-label="Expedition room" data-dash="home">' +
    icon(House) +
    "</button>";
  const pause =
    '<button class="glass round" aria-label="Pause race" data-dash="pause">' +
    icon(Pause) +
    "</button>";
  const top = (extra = "") =>
    '<div class="dash-top">' + home + extra + "</div>";
  function leave() {
    closed = true;
    events.abort();
    sideQuest();
    panel.setAttribute("aria-live", "polite");
    exit();
  }
  function error() {
    loaded = false;
    mode = "ready";
    revision++;
    panel.innerHTML =
      top() +
      '<div class="dash-sheet"><h2>Dino Dash</h2><p>The 3D trail couldn’t load. Check your connection and that 3D graphics are enabled.</p><button data-dash="home" class="gold">Back to the globe</button></div>';
  }
  function ready() {
    mode = "ready";
    c = newClimb(c.expert);
    loaded = false;
    const ticket = ++revision;
    panel.innerHTML =
      top() +
      `<div class="dash-title"><h2>Dino <em>Dash</em></h2>
      <p>Beat Pip to the summit!</p></div>
      <div class="dash-picker glass">
        <button data-dash="prev" aria-label="Previous dinosaur">${icon(ChevronLeft)}</button>
        <strong aria-live="polite">${racers[selected].name}</strong>
        <button data-dash="next" aria-label="Next dinosaur">${icon(ChevronRight)}</button>
      </div>
      <div class="dash-launch">
        <p>Tap or press Space to jump logs.<br/>Catch stars for a burst of speed!</p>
        <div><button class="gold" data-dash="start" disabled>${icon(Play)} Loading…</button>
        <button class="glass" data-dash="level" aria-pressed="${c.expert}">${c.expert ? "Expert" : "Easy"}</button></div>
      </div>`;
    world!
      .choose(selected)
      .then(() => {
        if (closed || revision !== ticket) return;
        loaded = true;
        const button = find('[data-dash="start"]') as HTMLButtonElement;
        button.disabled = false;
        button.innerHTML = icon(Flag) + "Start race";
      })
      .catch(() => {
        if (!closed && revision === ticket) error();
      });
  }
  function run() {
    if (!loaded) return;
    mode = "run";
    panel.innerHTML =
      top(
        `<div class="dash-stats glass"><span class="star-score">${icon(Star)}<b></b></span>
      <div class="dash-course"><div><span class="height"></span><span class="lead"></span></div>
      <div class="dash-track"><i></i><i></i></div></div>${mountainIcon}</div>` +
          pause,
      ) +
      `<div class="dash-bottom"><span class="dash-tip"></span><button data-dash="jump" class="gold">${icon(ArrowUp)} Jump</button></div>`;
    stats();
  }
  function stats() {
    find(".star-score b").textContent = c.stars + "/" + logs.length;
    find(".height").textContent = Math.floor((c.distance / finish) * 100) + "%";
    find(".lead").textContent =
      c.distance >= c.rival ? "You lead" : "Pip leads";
    find(".dash-track i").style.left = (c.distance / finish) * 100 + "%";
    find(".dash-track i+i").style.left = (c.rival / finish) * 100 + "%";
    const ahead = logs[c.passed] - c.distance;
    const jump = ahead < 5.7 && ahead > 0.65 && !c.jump;
    const tip = find(".dash-tip");
    tip.textContent = c.stumble
      ? "Keep going!"
      : c.boost
        ? "Star boost!"
        : jump
          ? "Jump now!"
          : c.passed === 0
            ? "Tap anywhere to jump"
            : c.passed === logs.length
              ? "Summit ahead!"
              : "";
    tip.classList.toggle("now", jump);
  }
  function stop() {
    if (mode !== "run") return;
    mode = "paused";
    panel.innerHTML =
      top() +
      `<div class="dash-sheet"><h2>Race paused</h2><p>Jump when the star gets close.</p><button class="gold" data-dash="resume">${icon(Play)} Resume race</button>
    <button class="link" data-dash="reset">Choose a dinosaur</button></div>`;
  }
  function end() {
    mode = "end";
    const record = best === 0 || c.seconds < best;
    if (record) {
      best = c.seconds;
      try {
        localStorage.setItem("wild-atlas-dash", String(best));
      } catch {}
    }
    if (c.won) audio.success();
    panel.innerHTML =
      top() +
      `<div class="dash-sheet dash-result">
      ${icon(c.won ? Trophy : MountainSnow)}
      <h2>${c.won ? "You win!" : "Pip wins!"}</h2>
      <p>You reached the summit in ${c.seconds.toFixed(1)}s.<br/>${c.stars} of ${logs.length} stars · ${record ? "New best time!" : "Best " + best.toFixed(1) + "s"}</p>
      <button class="gold" data-dash="again">${icon(Flag)} Race again</button>
      <button class="link" data-dash="reset">Choose a dinosaur</button></div>`;
  }
  let painted = "";
  function frame(renderer: import("three").WebGLRenderer, dt: number) {
    if (!loaded) return;
    const still = mode === "paused" || (mode !== "run" && reduce.matches);
    const key =
      mode +
      "-" +
      revision +
      "-" +
      renderer.domElement.width +
      "-" +
      renderer.domElement.height;
    if (still && key === painted) return;
    painted = key;
    if (mode === "run") {
      advanceClimb(c, dt);
      if (c.done) end();
      else stats();
    }
    world!.render(renderer, c, mode, dt, reduce.matches);
  }
  panel.setAttribute("aria-live", "off");
  panel.addEventListener(
    "click",
    (e) => {
      const target = (e.target as HTMLElement).closest<HTMLElement>(
        "[data-dash]",
      );
      switch (target?.dataset.dash) {
        case "home":
          leave();
          break;
        case "prev":
        case "next":
          selected = (selected + (target.dataset.dash === "next" ? 1 : 2)) % 3;
          ready();
          break;
        case "level":
          c.expert = !c.expert;
          ready();
          break;
        case "again":
          c = newClimb(c.expert);
          run();
          break;
        case "start":
        case "resume":
          run();
          break;
        case "pause":
          stop();
          break;
        case "reset":
          ready();
          break;
        default:
          if (mode === "run") leap(c);
      }
    },
    options,
  );
  document.addEventListener(
    "keydown",
    (e) => {
      if (e.repeat && e.code === "Space" && mode === "run") e.preventDefault();
      if (e.ctrlKey || e.metaKey || e.altKey || e.repeat) return;
      if (e.key === "Escape" || e.code === "KeyP") {
        if (mode === "run") stop();
        else if (mode === "paused") run();
        else if (e.key === "Escape") leave();
      } else if (
        mode === "run" &&
        (e.code === "Space" || e.key === "ArrowUp")
      ) {
        e.preventDefault();
        leap(c);
      }
    },
    options,
  );
  document.addEventListener(
    "visibilitychange",
    () => {
      if (document.hidden) stop();
    },
    options,
  );
  window.addEventListener("blur", stop, options);
  if (sideQuest(frame, error)) {
    world ??= dashScene();
    ready();
  } else error();
}
