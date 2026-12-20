import {
  ArrowUp,
  Hourglass,
  Snowflake,
  Flame,
  Zap,
  Users,
  Music2,
  Volume2,
  VolumeX,
  ArrowDown,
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
import {
  advanceClimb,
  finish,
  newClimb,
  standings,
  act,
  danger,
  prompt,
  takeoff,
  caveOpen,
  dive,
  fire,
  underground,
  pickup,
  held,
  powerInput,
  cupTable,
  type Score,
  timeout,
  type Climb,
} from "./climb";
import { dashScene, racers } from "./dashScene";
import { sideQuest } from "./stage";
import { dashAudio } from "./dashAudio";
import * as audio from "./audio";
import "./dash.css";
import { connectRoom, previousCode } from "./online";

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
const climbs = ["Sunrise Grove", "Rainbow Falls", "Starlight Peak"];
function portrait(i: number) {
  if (i === 3)
    return `<svg class="face" viewBox="0 0 76 60" aria-hidden="true">
    <path d="M4 50 8 24 27 13 51 16 68 30 72 43 64 49 49 48 33 55Z" fill="#29d8bf" stroke="#092c30" stroke-width="3"/>
    <path fill="#22608b" d="M3 41 7 19 27 9 50 14 58 26 32 19 18 36Z"/>
    <path fill="#ffba33" d="M6 30 1 12 18 20ZM18 16 20 1 33 13ZM34 13 43 3 48 16ZM26 32 8 40 19 25Z"/>
    <circle cx="41" cy="29" r="7" fill="#ffffed"/><circle cx="43" cy="29" r="4" fill="#092c30"/><circle cx="63" cy="37" r="2" fill="#092c30"/></svg>`;
  const outline = [
    "M12 53L18 30Q13 6 39 9L64 16Q71 21 69 32L43 32L59 40Q57 48 36 44L31 55Z",
    "M5 55L23 28L13 25L27 19L18 14Q34 6 45 18L70 26Q73 30 66 34L41 32L57 39Q50 45 38 40L30 55Z",
    "M8 50L14 37Q-1 31 8 22Q4 8 21 11Q30 3 36 15L48 23L62 28L71 39L61 47L40 43L28 55Z",
  ][i];
  return `<svg class="face" viewBox="0 0 76 60" aria-hidden="true"><path d="${outline}" fill="${["#50c27a", "#fb7348", "#ab92fb"][i]}" stroke="#092c30" stroke-width="3" stroke-linejoin="round"/>
  <path fill="#ffdf89" d="${i === 2 ? "M34 23L57 4L45 27ZM54 32L66 20L64 36Z" : i === 1 ? "M14 45L21 47L11 52ZM22 35L27 38L18 40Z" : "M14 42L24 43L14 48ZM17 34L27 35L16 40Z"}"/>
  ${i === 0 ? '<path fill="#fff8dc" d="M46 31l4 6 4-6 4 6 4-6Z"/>' : ""}
  <circle cx="35" cy="${i === 2 ? 30 : 22}" r="6" fill="#fff9da"/><circle cx="37" cy="${i === 2 ? 30 : 22}" r="3.6" fill="#082f32"/><circle cx="62" cy="${i === 2 ? 39 : 26}" r="1.8" fill="#12292d"/></svg>`;
}
function award(row: Pick<Score, "clean" | "saves" | "precise" | "stars">) {
  if ("dino" in row && row.dino === 0 && row.clean > 0)
    return row.clean + " clean clears";
  if ("dino" in row && row.dino === 2 && row.saves > 0)
    return row.saves + " dragon dodges";
  if (row.precise >= 2) return row.precise + " golden jumps";
  if (row.saves >= 2) return row.saves + " dragon dodges";
  if (row.clean) return row.clean + " clean clears";
  if (row.stars) return row.stars + " stars collected";
  return "Trail explorer";
}
export const mountainIcon = icon(MountainSnow);
export function openDash(
  panel: HTMLElement,
  exit: () => void,
  standalone = false,
) {
  let c = newClimb(false, selected);
  const powerKey = powerInput();
  let network: ReturnType<typeof connectRoom> | undefined;
  let others: Climb[] | undefined;
  let view = "",
    busy = false;
  let menu = false;
  let practiceDuck = false;
  let environment = 0;
  let podium: { dino: number; champion: boolean }[] | undefined;
  let soloExpert = false,
    tricks = false;
  let relay: { course: number; results: Climb[]; first: number } | undefined;
  const skills = [
    "Tall obstacles give a longer boost.",
    "Flip on gold for a longer boost.",
    "A shield saves one missed jump.",
    "Three clean jumps give extra turbo.",
  ];

  const marks = ["●", "▲", "◆", "⬟"];
  const tag = (i: number) => marks[i] + " " + racers[i].name;
  const track = standalone ? dashAudio() : undefined;
  let celebrated = -1;
  const controls = () =>
    track
      ? `<div class="dash-audio"><button class="glass round" aria-label="Race music" title="Race music" data-dash="music" aria-pressed="${track.music}">${icon(Music2)}</button>${soundButton()}</div>`
      : "";
  const soundButton = () =>
    `<button class="glass round" aria-label="Sound" data-dash="sound" aria-pressed="${audio.sound}">${soundIcon()}</button>`;
  function invite() {
    if (
      !loaded ||
      network ||
      busy ||
      mode !== "ready" ||
      !location.hash.startsWith("#join=")
    )
      return;
    const code = location.hash.slice(6).toUpperCase();
    history.replaceState(null, "", location.pathname + location.search);
    if (/^[A-Z2-9]{8}$/.test(code)) onlineMenu(code);
  }
  let mode: "ready" | "run" | "paused" | "end" = "ready";
  let loaded = false,
    revision = 0,
    closed = false;
  let best = 0;
  try {
    best = Number(localStorage.getItem("wild-atlas-dash-440")) || 0;
  } catch {}
  const events = new AbortController();
  const options = { signal: events.signal };
  window.addEventListener("hashchange", invite, options);
  window.addEventListener(
    "pagehide",
    () => {
      track?.hush();
      network?.stop();
    },
    options,
  );
  window.addEventListener(
    "pageshow",
    (e) => {
      if (e.persisted && network) location.reload();
    },
    options,
  );
  const find = (q: string) => panel.querySelector<HTMLElement>(q)!;
  const home =
    `<button class="glass round" aria-label="${standalone ? "Dino Dash menu" : "Expedition room"}" data-dash="home">` +
    icon(House) +
    "</button>";
  const pause =
    '<button class="glass round" aria-label="Pause race" data-dash="pause">' +
    icon(Pause) +
    "</button>";
  const top = (extra = "") =>
    '<div class="dash-top">' + home + (extra || controls()) + "</div>";
  function leave() {
    track?.close();
    network?.close();
    closed = true;
    events.abort();
    sideQuest();
    panel.setAttribute("aria-live", "polite");
    exit();
  }
  function error() {
    track?.hush();
    network?.stop();
    network = undefined;
    loaded = false;
    mode = "ready";
    revision++;
    panel.innerHTML =
      top() +
      `<div class="dash-sheet"><h2>Dino Dash</h2><p>The 3D trail couldn’t load. Check your connection and that 3D graphics are enabled.</p><button data-dash="home" class="gold">${standalone ? "Try again" : "Back to the globe"}</button></div>`;
  }
  function soundIcon() {
    return icon(audio.sound ? Volume2 : VolumeX);
  }
  function ready() {
    track?.hush();
    mode = "ready";
    relay = undefined;
    environment = 0;
    podium = undefined;
    c = newClimb(soloExpert, selected);
    c.powers = tricks;
    loaded = false;
    const ticket = ++revision;
    const party =
      location.protocol === "file:"
        ? ""
        : `<button class="teal party" data-dash="online" disabled>${standalone ? icon(Users) : ""}Play together</button>`;
    const level = `<button class="glass" data-dash="${standalone ? "setup" : "level"}" aria-pressed="${c.expert}">${standalone ? "Solo · " + (c.expert ? "Expert" : "Family") : c.expert ? "Expert" : "Easy"}</button>`;
    panel.innerHTML =
      (standalone
        ? `<div class="dash-top">${level}${controls()}</div>`
        : top(party)) +
      `<div class="dash-title"><h2>Dino <em>Dash</em></h2>
      <p>${standalone ? "440 m · 23 stars" : "Beat Pip to the summit!"}</p></div>
      <div class="dash-picker glass">
        <button data-dash="prev" aria-label="Previous dinosaur">${icon(ChevronLeft)}</button>
        <strong aria-live="polite">${racers[selected].name}</strong>
        <button data-dash="next" aria-label="Next dinosaur">${icon(ChevronRight)}</button>
      </div>
      <div class="dash-launch">
        <p>${tricks ? skills[selected] : "Space to jump or duck."}<br/>↓ Cave · → Use your power</p>
        <div><button class="gold" data-dash="start" disabled>${icon(Play)} Loading…</button>
        ${standalone ? party : level}</div>
      </div>`;
    world!
      .choose(selected)
      .then(() => {
        if (closed || revision !== ticket) return;
        loaded = true;
        const button = find('[data-dash="start"]') as HTMLButtonElement;
        button.disabled = false;
        const party = panel.querySelector<HTMLButtonElement>(
          '[data-dash="online"]',
        );
        if (party) party.disabled = false;
        button.innerHTML =
          icon(Flag) + (standalone ? "Race solo" : "Start race");
        if (standalone && previousCode() && !menu && !location.hash) {
          find(".dash-launch").insertAdjacentHTML(
            "afterbegin",
            '<button class="gold rejoin" data-dash="return">Rejoin my race</button>',
          );
          find(".dash-launch p").hidden = true;
        }
        invite();
      })
      .catch(() => {
        if (!closed && revision === ticket) error();
      });
  }
  const confetti =
    '<div class="summit-stars" aria-hidden="true">' +
    Array.from(
      { length: 15 },
      (_, i) =>
        '<i style="left:' +
        ((i * 29) % 100) +
        "%;animation-delay:" +
        ((i * 7) % 11) * 0.035 +
        's">★</i>',
    ).join("") +
    "</div>";
  function run() {
    if (!loaded) return;
    powerKey.clear();
    track?.start(c, mode === "paused");
    mode = "run";
    panel.innerHTML =
      top(
        (standalone ? soundButton() : "") +
          `<div class="dash-stats glass"><span class="star-score">${icon(Star)}<b></b></span>
      <div class="dash-course"><div><span class="height"></span><span class="lead"></span></div>
      <div class="dash-track"><i></i><i></i>${others?.length === 2 ? "<i></i>" : ""}</div></div>${mountainIcon}</div>` +
          (network ? '<span class="live-label">Live</span>' : pause),
      ) +
      '<div class="race-scores"></div><div class="arrival"></div><div class="recovery" role="status"></div>' +
      [0, 1]
        .map(
          (i) =>
            `<button class="tunnel-mouth" data-dash="hole" data-mouth="${i}" aria-label="Dive into the crystal cave" hidden><svg viewBox="0 0 60 58" aria-hidden="true"><path d="M8 8 30 23 52 8 M8 28 30 43 52 28"/><path d="M8 8 30 23 52 8 M8 28 30 43 52 28"/></svg></button>`,
        )
        .join("") +
      `<div class="dash-bottom"><span class="dash-chain"></span><span class="dash-tip"></span><div class="race-actions"><button data-dash="tunnel" class="cave-key" hidden>↓ Cave</button><button data-dash="jump" class="gold">${icon(ArrowUp)} Jump</button><button data-dash="ice" class="ice-key" hidden>${icon(Snowflake)} Ice →</button></div></div>`;
    stats();
  }
  const name = (id: number) => racers[id].name;
  function setLabel(selector: string, value: string) {
    const label = find(selector);
    if (label.textContent !== value) label.textContent = value;
  }
  function stats() {
    setLabel(".star-score b", c.stars + "/" + c.logs.length);
    setLabel(".height", Math.floor((c.distance / finish) * 100) + "%");
    const ahead = others?.filter(
      (o) =>
        o.distance > c.distance ||
        (o.done && Math.round(o.seconds * 10) < Math.round(c.seconds * 10)),
    ).length;
    setLabel(
      ".lead",
      others
        ? ahead
          ? ahead === 1
            ? "2nd"
            : "3rd"
          : "1st"
        : c.distance >= c.rival
          ? "You lead"
          : "Pip leads",
    );
    const markers = panel.querySelectorAll<HTMLElement>(".dash-track i");
    if (others)
      [c, ...others].forEach((o, i) => {
        const marker = markers[i];
        const id = String(o.dino);
        if (marker.dataset.id !== id) {
          marker.dataset.id = id;
          marker.textContent = marks[o.dino];
        }
      });
    [c.distance, ...(others?.map((o) => o.distance) ?? [c.rival])].forEach(
      (d, i) => {
        markers[i].style.left = (d / finish) * 100 + "%";
      },
    );
    for (let i = 1; i < markers.length; i++)
      markers[i].hidden = !!others && i > others.length;
    const scores = find(".race-scores");
    const summary =
      others
        ?.map((o) => {
          const gap = Math.round(o.distance - c.distance);
          return (
            (o.frozen ? "❄" : o.scorch ? "🔥" : marks[o.dino]) +
            " " +
            ["Rex", "Raptor", "Trike", "Anky"][o.dino] +
            " ★" +
            o.stars +
            (underground(o) ? " ↓ " : " ") +
            (o.done
              ? "✓"
              : c.done
                ? Math.floor((o.distance / finish) * 100) + "%"
                : gap > 0
                  ? "→" + gap + "m"
                  : gap < 0
                    ? "←" + -gap + "m"
                    : "=")
          );
        })
        .join("   ") ?? "";
    if (scores.textContent !== summary) scores.textContent = summary;
    const dist = c.logs[c.passed] - c.distance;
    const count = c.stacks[c.passed];
    const kind = c.kinds[c.passed];
    const jumpCue =
      kind === "rock"
        ? "Boulders · Jump!"
        : kind === "spring"
          ? "Mushrooms · Bounce!"
          : kind === "crystal"
            ? "Crystals · Jump!"
            : kind === "rail"
              ? "Hurdle · Jump!"
              : count === 0
                ? "Jump for a star!"
                : count === 1
                  ? "Jump now!"
                  : count + " logs · Jump!";
    const warning = danger(c);
    const jump = prompt(c);
    const tip = find(".dash-tip");
    const ice = find('[data-dash="ice"]');
    const tunnel = find('[data-dash="tunnel"]');
    const state = powerKey.tick(c, others, performance.now(), () => {
      if (network) return network.move("ice");
      fire(c);
      return true;
    });
    const power = held(c),
      prize = pickup(c, c.passed);
    ice.hidden = !power || c.done;
    if (ice.dataset.item !== power || ice.dataset.state !== state) {
      ice.dataset.item = power;
      ice.dataset.state = state;
      const symbol =
        power === "boost" ? Zap : power === "fire" ? Flame : Snowflake;
      const name =
        power === "boost" ? "Boost" : power === "fire" ? "Fire" : "Ice";
      ice.innerHTML =
        state === "end"
          ? icon(Flag) + " Safe"
          : state === "queued"
            ? icon(symbol) + " " + icon(Hourglass)
            : icon(symbol) + " " + name + " →";
      ice.setAttribute("aria-disabled", String(state === "end"));
      ice.setAttribute(
        "aria-label",
        state === "end"
          ? "No racers left to target"
          : state === "queued"
            ? name + " queued"
            : power === "boost"
              ? "Use super boost"
              : power === "fire"
                ? "Shoot fireball"
                : "Shoot ice",
      );
    }
    tunnel.hidden = !caveOpen(c);
    const label = c.done
      ? others?.some((o) => !o.done)
        ? "Cheer them on!"
        : "Checking times…"
      : c.frozen
        ? "Frozen! ❄"
        : c.queued
          ? "Jump ready ✓"
          : c.sweet && c.jump && !c.rush && !c.spring
            ? "Golden jump!"
            : c.caught
              ? "Caught! Hang on…"
              : c.dodged && !jump
                ? underground(c)
                  ? "Safe underground!"
                  : "Dragon dodged!"
                : c.duck
                  ? "Stay low!"
                  : warning
                    ? "Dragon! Duck now!"
                    : c.blocked
                      ? "Jump to get over!"
                      : jump
                        ? prize && !power
                          ? prize === "boost"
                            ? "Boost · Jump!"
                            : prize === "fire"
                              ? "Fireball · Jump!"
                              : "Ice star · Jump!"
                          : jumpCue
                        : c.rush
                          ? c.streak + " in a row · Turbo!"
                          : c.spring && c.jump
                            ? "Super bounce!"
                            : c.boost
                              ? c.sweet
                                ? "Golden boost!"
                                : "Star boost!"
                              : c.passed === 0
                                ? "Tap anywhere to jump"
                                : c.passed === c.logs.length
                                  ? "Summit ahead!"
                                  : "";
    tip.classList.toggle(
      "perfect",
      (jump && Math.abs(dist - takeoff(kind)) <= 0.5) ||
        (!!c.rush && !jump && !warning),
    );
    const feedback =
      c.powerTime && !c.frozen && !jump && !warning && !c.caught
        ? ["Rex rush!", "Flip boost!", "Shield save!", "Armour rush!"][c.dino]
        : label;
    if (tip.textContent !== feedback) tip.textContent = feedback;
    tip.classList.toggle("now", jump || (warning && !c.duck));
    const btn = find('[data-dash="jump"]');
    const duck = warning || !!c.duck;
    if (btn.classList.contains("duck") !== duck) {
      btn.classList.toggle("duck", duck);
      btn.innerHTML = duck
        ? icon(ArrowDown) + " Duck"
        : icon(ArrowUp) + " Jump";
    }
    btn.classList.toggle("wound", c.queued);
    const action = c.caught
      ? "caught"
      : c.queued
        ? "ready"
        : c.jump
          ? "air"
          : c.duck
            ? "low"
            : c.blocked
              ? "stop"
              : warning
                ? "duck"
                : jump
                  ? "jump"
                  : "run";
    if (btn.dataset.action !== action) btn.dataset.action = action;
    btn.hidden = c.done;
    const badge = find(".dash-chain");
    const chain = c.done
      ? ""
      : c.streak > 0
        ? "⚡ " +
          c.streak +
          " " +
          "●".repeat(((c.streak - 1) % 3) + 1) +
          "○".repeat(2 - ((c.streak - 1) % 3))
        : "";
    const info = c.done
      ? ""
      : c.frozen
        ? "❄ Thawing…"
        : c.incoming
          ? c.burning
            ? warning || c.duck
              ? "Fire!"
              : "Fire! Jump!"
            : "❄ Ice incoming"
          : c.flight
            ? c.fiery
              ? "Fire away!"
              : "Ice away!"
            : state === "queued" && power
              ? power === "boost"
                ? "Boost queued"
                : "Aiming…"
              : c.surge
                ? "⚡ Super boost!"
                : c.evaded
                  ? "Fire dodged!"
                  : c.scorch
                    ? "🔥 Slowed!"
                    : underground(c)
                      ? "◆ Crystal cave"
                      : chain;
    if (badge.textContent !== info) badge.textContent = info;
    const waiting = find(".arrival");
    if (network) {
      const live = find(".live-label");
      const clock = network.snapshot()!;
      const recovery = find(".recovery");
      const status = clock.lost
        ? "lost"
        : clock.late
          ? "late"
          : clock.missed
            ? "missed"
            : "";
      if (recovery.dataset.state !== status) {
        recovery.dataset.state = status;
        recovery.innerHTML = clock.lost
          ? 'Reconnecting… <button data-dash="rejoin" class="teal">Rejoin</button> <button data-dash="home" class="link">Exit</button>'
          : clock.late
            ? "Reconnecting…"
            : clock.missed
              ? "Tap missed · Try again"
              : "";
      }
      const badge = clock.late
        ? "Sync…"
        : Math.max(0, Math.ceil((timeout - clock.ms) / 1000)) + "s";
      if (live.textContent !== badge) live.textContent = badge;
      if (!c.done && waiting.childElementCount) waiting.replaceChildren();
      if (clock.ms >= timeout && !c.done) {
        tip.classList.remove("now");
        tip.textContent = "Checking times…";
        btn.hidden = true;
      }
      if (c.done && !waiting.childElementCount)
        waiting.innerHTML =
          confetti +
          '<div class="summit-badge">' +
          icon(Trophy) +
          " Summit! · " +
          c.seconds.toFixed(1) +
          "s</div>";
    }
  }
  function stop() {
    if (mode !== "run" || network) return;
    track?.hush();
    mode = "paused";
    panel.innerHTML =
      top() +
      `<div class="dash-sheet"><h2>Race paused</h2><p>Space jumps or ducks. ↓ takes the cave. Jump for ice, fire or a boost. Press → to use it!</p>
     <button class="gold" data-dash="resume">${icon(Play)} Resume race</button>
     <button class="link" data-dash="reset">Choose a dinosaur</button></div>`;
  }
  function setup() {
    panel.innerHTML =
      top() +
      `<div class="dash-sheet lobby"><h2>Solo race</h2>
    <p>Jump on gold for a longer boost. Clear three in a row for turbo!</p>
    <div class="dino-options">${["Family", "Expert"].map((text, i) => `<button aria-pressed="${!!i === soloExpert}" data-dash="difficulty" data-index="${i}">${text}</button>`).join("")}</div>
    <p>${soloExpert ? "Later cues and a faster Pip" : "Earlier cues and a slower Pip"}</p>
    <button class="glass" data-dash="tricks" aria-pressed="${tricks}">Dino powers · ${tricks ? "On" : "Off"}</button>
    <p>${tricks ? name(selected) + " · " + skills[selected] : "All dinosaurs run the same."}</p>
    <button class="gold" data-dash="reset">Done</button></div>`;
  }
  function handoff() {
    if (!relay) return;
    mode = "end";
    const rows = relay.results
      .slice()
      .sort((a, b) => Math.round(a.seconds * 10) - Math.round(b.seconds * 10));
    const next = rows.length;
    const title =
      next === 3
        ? rows[0].seconds.toFixed(1) === rows[1].seconds.toFixed(1)
          ? "Shared victory!"
          : name(rows[0].dino) + " wins!"
        : "Pass to " + name((relay.first + next) % 4);
    panel.innerHTML =
      top() +
      (next === 3 ? confetti : "") +
      `<div class="dash-sheet lobby"><p>One screen · Weekly trail</p><h2>${title}</h2>
      ${next === 3 ? icon(Trophy) : portrait((relay.first + next) % 4)}
      <p>${next === 3 ? "Three turns complete!" : "Turn " + (next + 1) + " of 3 · Same trail for everyone"}</p>
      <div class="seats">${rows.map((row) => `<div><b>${tag(row.dino)}</b><span>${row.seconds.toFixed(1)}s · ★ ${row.stars}</span></div>`).join("")}</div>
      <button class="gold" data-dash="${next === 3 ? "local" : "turn"}">${next === 3 ? "Play again" : "Start turn"}</button><button class="link" data-dash="reset">Back to Dino Dash</button></div>`;
  }
  async function turn() {
    if (!relay || busy) return;
    const ticket = ++revision;
    busy = true;
    try {
      selected = (relay.first + relay.results.length) % 4;
      await world!.choose(selected);
      if (ticket !== revision || closed || !relay) return;
      c = newClimb(false, selected, relay.course);
      run();
    } catch {
      if (ticket === revision) error();
    } finally {
      busy = false;
    }
  }
  function end() {
    track?.finish(false);
    mode = "end";
    if (relay) {
      relay.results.push(c);
      handoff();
      return;
    }
    const record = !tricks && (best === 0 || c.seconds < best);
    if (record) {
      best = c.seconds;
      try {
        localStorage.setItem("wild-atlas-dash-440", String(best));
      } catch {}
    }
    if (!standalone && c.won) audio.success();
    panel.innerHTML =
      top() +
      confetti +
      `<div class="dash-sheet dash-result">${icon(c.won ? Trophy : MountainSnow)}
      <h2>${c.won ? "You win!" : "Pip wins!"}</h2>
      <p>You reached the summit in ${c.seconds.toFixed(1)}s.<br/>${c.stars} of ${c.logs.length} stars · ${c.bestStreak} in a row<br/> ${tricks ? award(c) : record ? "New best time!" : "Best " + best.toFixed(1) + "s"}</p>
      <button class="gold" data-dash="again">${icon(Flag)} Race again</button>
      <button class="link" data-dash="reset">Choose a dinosaur</button></div>`;
  }
  function message(text: string) {
    const status = panel.querySelector(".room-status");
    if (status) status.textContent = text;
  }
  function onlineMenu(code = previousCode()) {
    const createRoom = `${standalone ? `<button class="gold cup" data-dash="cup">${icon(Trophy)} Sunday Championship</button><p class="cup-copy">Three climbs · One trophy</p>` : ""}<button class="${code ? "link" : standalone ? "glass" : "gold"}" aria-label="Create room" data-dash="create">${code ? "Start a new room" : standalone ? "Create room · Quick race" : "Create room"}</button>`;
    menu = true;
    mode = "ready";
    view = "";
    others = undefined;
    panel.innerHTML =
      top() +
      `<div class="dash-sheet lobby"><h2>Play together</h2>
      <p>2–3 players · One screen each</p>
      ${code ? "" : createRoom}
      <p>${code ? "Your private race" : "Or join with a private code"}</p>
      <div class="enter-code"><input autocomplete="off" aria-label="Room code" maxlength="24" autocapitalize="characters" placeholder="Room code" spellcheck="false">
      <button class="${code ? "gold" : "teal"}" data-dash="join">${code && code === previousCode() ? "Rejoin" : "Join"}</button></div>
      <small class="room-status" role="status">Use a dinosaur instead of your name.</small>
      ${standalone ? '<button class="link local" data-dash="local">One screen · Take turns</button>' : ""}
      ${code ? createRoom : ""}<button class="link" data-dash="reset">Back to Dino Dash</button></div>`;
    (find("input") as HTMLInputElement).value = code;
  }
  function disconnect() {
    powerKey.clear();
    track?.hush();
    celebrated = -1;
    network?.close();
    network = undefined;
    others = undefined;
    menu = false;
    busy = false;
    view = "";
  }
  async function enter(create: boolean, cup = false) {
    if (busy) return;
    const code = create
      ? ""
      : (find("input") as HTMLInputElement).value
          .toUpperCase()
          .replace(/[\s-]/g, "");
    if (!create && !/^[A-HJ-NP-Z2-9]{8}$/.test(code)) {
      message("Enter the eight letters or numbers.");
      return;
    }
    busy = true;
    const ticket = ++revision;
    message("Getting your dinosaurs ready…");
    const net = connectRoom(
      code,
      selected,
      (text) => {
        if (net !== network) return;
        disconnect();
        c = newClimb(c.expert, selected);
        onlineMenu("");
        message(text);
      },
      cup,
    );
    try {
      await world!.prepare();
      if (ticket !== revision || closed) return;
      await net.open();
      if (ticket !== revision || closed) {
        net.close();
        return;
      }
      selected = net.snapshot()!.me;
      await world!.choose(selected);
      if (ticket !== revision || closed) {
        net.close();
        return;
      }
      c = newClimb(true, selected);
      network = net;
      view = "";
    } catch (e) {
      net.close();
      if (ticket === revision)
        message(e instanceof Error ? e.message : "Could not join. Try again.");
    } finally {
      if (ticket === revision) busy = false;
    }
  }
  async function request(op: string, choice?: number, accept = false) {
    if (!network || busy) return;
    const active = network;
    busy = true;
    message("Connecting…");
    try {
      await active.call(op, undefined, choice, accept);
      if (active !== network) return;
      view = "";
    } catch (e) {
      if (active === network)
        message(e instanceof Error ? e.message : "Please retry.");
    } finally {
      if (active === network) busy = false;
    }
  }
  function onlineFrame() {
    const r = network!.snapshot()!;
    const leg = r.cup ? Math.max(0, r.history.length - (r.final ? 1 : 0)) : 0;
    environment = leg;
    if (!r.final) podium = undefined;
    const myself = r.players.find((p) => p.dino === r.me)!;
    if (r.me !== selected) {
      selected = r.me;
      void world!.choose(selected);
      revision++;
    }
    const takeOver =
      !r.host && r.players.some((p) => p.host && p.away)
        ? '<button class="teal" data-dash="host">Take host role</button>'
        : "";
    const closeButton =
      takeOver + `<button class="link" data-dash="home">Leave room</button>`;
    const presence =
      r.players.map((p) => Number(p.away)).join("") + r.late + r.lost;
    if (!r.start) {
      mode = "ready";
      others = undefined;
      const key =
        "lobby" + r.round + JSON.stringify(r.players) + presence + r.host;
      if (view === key) return;
      view = key;
      c = newClimb(false, selected, r.course);
      const swap = r.players.find((p) => p.wish === r.me);
      const recap = r.previous;
      const leaders = recap ? cupTable(recap) : [];
      const previous = recap
        ? `<details class="recap"><summary>Last ${r.cup ? "cup" : "race"} · ${
            leaders[0].points
              ? leaders
                  .filter((row) => row.points === leaders[0].points)
                  .map((row) => name(row.dino))
                  .join(" + ")
              : "Time’s up"
          }</summary>
        ${r.cup ? leaders.map((row) => `<div>${tag(row.dino)} · ${row.points} pts</div>`).join("") : ""}
        ${recap.map((rows, index) => `<p>${r.cup ? climbs[index] : "Quick race"}</p>${rows.map((row) => `<div>${tag(row.dino)} · ${row.place ? (row.ticks / 10).toFixed(1) + "s" : row.progress + "%"} · ★ ${row.stars}</div>`).join("")}`).join("")}
        </details>`
        : "";
      const picker =
        '<div class="dino-options" aria-label="Choose your dinosaur">' +
        [0, 1, 2, 3]
          .map((i) => {
            const taken = r.players.some((p) => p.dino === i);
            const state =
              i === r.me
                ? "You"
                : r.players.some((p) => p.dino === i && p.wish === r.me)
                  ? "Accept swap"
                  : i === myself.wish
                    ? "Requested"
                    : taken
                      ? "Ask to swap"
                      : "Choose";
            return `<button data-dash="choose" data-accept="${state === "Accept swap"}" data-dino="${i}" aria-pressed="${i === r.me}" aria-label="${name(i)} · ${state}">${portrait(i)}<b>${["T. rex", "Raptor", "Trike", "Anky"][i]}</b><small>${state}</small></button>`;
          })
          .join("") +
        "</div>";
      const all =
        r.players.length > 1 && r.players.every((p) => p.ready && !p.away);
      const action = !myself.ready
        ? '<button class="gold" data-dash="ready">I’m ready</button>'
        : r.host && all
          ? '<button class="gold" data-dash="launch">Start together</button>'
          : '<button class="glass" data-dash="unready">Change pick</button>';
      panel.innerHTML =
        top() +
        `<div class="dash-sheet lobby"><h2>${r.cup ? "Sunday Championship" : "Quick race"}</h2>
      ${r.cup ? '<p class="cup-copy">3 climbs · 3, 2 or 1 point per finish</p>' : ""}
      <div class="share-row"><div class="room-code">${r.code.slice(0, 4)} ${r.code.slice(4)}</div>
      <button class="glass invite" data-dash="copy">Copy invite link</button></div>
      ${picker}
      <div class="seats">${r.players.map((p) => `<div><b>${tag(p.dino)}${p.dino === r.me ? " · You" : ""}</b><span>${p.host ? "Host · " : ""}${p.away ? "Away" : p.ready ? "Ready ✓" : "Joined"}</span>${r.host && p.away ? `<button class="link" data-dash="release" data-dino="${p.dino}">Free seat</button>` : ""}</div>`).join("")}</div>
      ${r.lost ? '<button class="teal" data-dash="rejoin">Rejoin</button>' : action}
      <small class="room-status" role="status">${r.late ? "Reconnecting…" : swap ? name(swap.dino) + " wants to swap with you." : myself.wish !== undefined ? "Waiting for a swap. Tap your dinosaur to cancel." : !myself.ready ? "Your dinosaur runs in the front lane." : r.players.length < 2 ? "Share the code with your racers." : !all ? "Waiting for everyone to be ready…" : r.host ? "All ready!" : "Waiting for the host…"}</small>
      ${previous}<div class="room-footer">${standalone ? `<button class="link practice" data-dash="practice">${portrait(r.me)}${practiceDuck ? icon(ArrowDown) + "Duck" : icon(ArrowUp) + "Jump"}</button>` : ""}${closeButton}</div></div>`;
      return;
    }
    if (r.ms < 0) {
      mode = "ready";
      others = undefined;
      c = newClimb(false, selected, r.course);
      const seconds = Math.ceil(-r.ms / 1000);
      if (!view.startsWith("count")) track?.hush();
      if (view === "count" + seconds) return;
      view = "count" + seconds;
      panel.innerHTML = `<div class="dash-sheet countdown">${r.cup ? `<p>Climb ${leg + 1} of 3</p><h2>${climbs[leg]}</h2>` : ""}<strong>${seconds}</strong><p>You’re ${tag(r.me)}. Race in the front lane!<br/>Space to jump or duck.<br/>↓ Cave · → Use your power</p></div>`;
      return;
    }
    const results = standings(
      r.players,
      r.ms,
      r.course,
      !!r.shelter,
      !!r.items,
      !!r.rapid,
    ).filter(
      (p) =>
        p.done || !r.players.find((player) => player.dino === p.dino)?.left,
    );
    c = results.find((p) => p.dino === r.me)!;
    others = results.filter((p) => p !== c);
    if (r.final) {
      const key =
        "result" +
        r.round +
        presence +
        r.host +
        r.players.map((p) => Number(p.left)).join("");
      if (view === key) return;
      view = key;
      mode = "end";
      const last = r.cup && r.history.length === 3;
      if (celebrated !== r.round) {
        celebrated = r.round;
        if (last && r.history.some((rows) => rows.some((row) => row.place)))
          track?.finish(true);
        else if (!c.done) track?.hush();
      }
      const table = r.cup ? cupTable(r.history) : [];
      const champs = table.filter(
        (row) => row.points > 0 && row.points === table[0].points,
      );
      const winners = last ? champs : r.final.filter((row) => row.place === 1);
      const headline = !winners.length
        ? "Time’s up!"
        : winners.length > 1
          ? "Shared victory!"
          : name(winners[0].dino) + (last ? " wins the cup!" : " wins!");
      const continuing =
        r.cup && !last && r.players.filter((p) => !p.left).length >= 2;
      if (last)
        podium = table.map((row) => ({
          dino: row.dino,
          champion: champs.includes(row),
        }));
      const rows = last ? table : r.final;
      const body = rows
        .map((row) => {
          const round = r.final!.find((p) => p.dino === row.dino);
          const points = table.find((t) => t.dino === row.dino)?.points;
          const time = round?.place
            ? (round.ticks / 10).toFixed(1) + "s"
            : round
              ? round.progress + "% · " + (round.left ? "Left" : "Time up")
              : "";
          return `<div><b>${tag(row.dino)}${row.dino === r.me ? " · You" : ""}<small>${award(row)}</small></b><span>${last ? "" : time + " · "}★ ${row.stars}${r.cup ? `<strong>${points} pts</strong>` : ""}</span></div>`;
        })
        .join("");
      panel.innerHTML =
        top() +
        (last || !c.done ? confetti : "") +
        `<div class="dash-sheet lobby dash-result ${last ? "champions" : ""}">${icon(Trophy)}
        ${r.cup ? `<p class="leg-name">${last ? "Sunday Championship" : climbs[leg] + " · " + (leg + 1) + " of 3"}</p>` : ""}
        <h2>${headline}</h2>
        <div class="seats">${body}</div>
        ${last ? `<details><summary>All three races</summary>${r.history.map((round, index) => `<p>${climbs[index]}</p>${round.map((row) => `<div>${tag(row.dino)} · ${row.place ? (row.ticks / 10).toFixed(1) + "s" : row.progress + "%"} · ★ ${row.stars} · ${row.points} pts</div>`).join("")}`).join("")}</details>` : ""}
        ${r.host ? `<button class="gold" data-dash="rematch">${continuing ? "Next · " + climbs[leg + 1] : last ? "Play another cup" : "Race again"}</button>` : "<p>Waiting for the host</p>"}
        <small class="room-status" role="status">${r.late ? "Reconnecting…" : ""}</small>${closeButton}</div>`;
      return;
    }
    if (view !== "racing") {
      view = "racing";
      run();
    }
    stats();
  }
  let painted = "";
  function frame(renderer: import("three").WebGLRenderer, dt: number) {
    if (!loaded) return;
    if (network) onlineFrame();
    const still = mode === "paused" || (mode !== "run" && reduce.matches);
    const key =
      mode +
      "-" +
      environment +
      "-" +
      revision +
      "-" +
      renderer.domElement.width +
      "-" +
      renderer.domElement.height;
    if (still && key === painted) return;
    painted = key;
    if (!network && mode === "run") {
      advanceClimb(c, dt);
      if (c.done) end();
      else stats();
    }
    if (mode === "run") track?.tick(c, environment);
    world!.render(
      renderer,
      c,
      mode,
      dt,
      reduce.matches,
      others,
      environment,
      podium,
    );
    for (const [i, target] of world!.entrances.entries()) {
      const button = panel.querySelector<HTMLElement>(
        '[data-mouth="' + i + '"]',
      );
      if (!button) continue;
      button.hidden = !target.visible;
      if (!target.visible) continue;
      button.style.width = target.size + "px";
      button.style.transform =
        "translate(" + target.x + "px," + target.y + "px) translate(-50%,-68%)";
    }
  }
  // Touch down predicts immediately. The synthetic click is ignored in the
  // same turn so one gesture cannot turn into two actions.
  let touched = -Infinity;
  panel.addEventListener(
    "pointerdown",
    (e) => {
      if (mode !== "run" || !e.isPrimary) return;
      if (
        e.button === 0 &&
        (e.target as HTMLElement).closest("[data-dash=hole]")
      ) {
        e.preventDefault();
        touched = performance.now();
        special("tunnel");
        return;
      }
      if (e.pointerType !== "touch") return;
      const target = (e.target as HTMLElement).closest<HTMLElement>("button");
      if (target && target.dataset.dash !== "jump") return;
      touched = performance.now();
      move();
    },
    options,
  );
  function special(op: "tunnel" | "ice") {
    if (mode !== "run" || c.done) return;
    if (op === "ice") powerKey.press(c, performance.now());
    else if (caveOpen(c)) {
      if (network) void network.move(op);
      else dive(c);
    }
  }
  function move() {
    if (mode !== "run" || c.done || c.queued || c.jump || c.duck || c.caught)
      return;
    track?.unlock(audio.sound);
    if (network) void network.move();
    else act(c);
  }
  panel.setAttribute("aria-live", "off");
  panel.addEventListener(
    "click",
    (e) => {
      const target = (e.target as HTMLElement).closest<HTMLElement>(
        "[data-dash]",
      );
      if (target?.dataset.dash !== "sound") track?.unlock(audio.sound);
      switch (target?.dataset.dash) {
        case "hole":
          if (!e.detail) special("tunnel");
          break;
        case "tunnel":
        case "ice":
          special(target.dataset.dash);
          break;
        case "music":
          track?.toggleMusic();
          target.setAttribute("aria-pressed", String(track?.music));
          if (track?.music) track.cue("pick", selected);
          break;
        case "sound":
          audio.toggle();
          track?.unlock(audio.sound);
          target.innerHTML = soundIcon();
          target.setAttribute("aria-pressed", String(audio.sound));
          if (mode === "run" && e.detail) target.blur();
          break;
        case "home":
          if (network && !window.confirm("Leave the race?")) return;
          disconnect();
          if (standalone && loaded) ready();
          else leave();
          break;
        case "return":
          onlineMenu();
          void enter(false);
          break;
        case "online":
          if (loaded) onlineMenu();
          break;
        case "cup":
          void enter(true, true);
          break;
        case "create":
          void enter(true);
          break;
        case "join":
          void enter(false);
          break;
        case "choose":
          void request(
            "choose",
            Number(target.dataset.dino),
            target.dataset.accept === "true",
          );
          break;
        case "unready":
          void request("choose", selected);
          break;
        case "practice": {
          track?.cue(practiceDuck ? "duck" : "jump", selected);
          const face = target.querySelector("svg")!;
          if (!reduce.matches)
            face.animate(
              practiceDuck
                ? [
                    { transform: "none" },
                    { transform: "translateY(6px) scaleY(.45)" },
                    { transform: "none" },
                  ]
                : [
                    { transform: "none" },
                    { transform: "translateY(-26px)" },
                    { transform: "none" },
                  ],
              { duration: 550, easing: "ease-in-out" },
            );
          message(
            practiceDuck
              ? "Dragon dodged! Try a jump."
              : "Nice jump! Now duck.",
          );
          practiceDuck = !practiceDuck;
          target.lastChild?.remove();
          target.querySelector("svg+svg")?.remove();
          target.insertAdjacentHTML(
            "beforeend",
            practiceDuck ? icon(ArrowDown) + "Duck" : icon(ArrowUp) + "Jump",
          );
          break;
        }
        case "host":
          void request("host");
          break;
        case "release":
          if (confirm("Free this away seat?"))
            void request("release", Number(target.dataset.dino));
          break;
        case "rejoin":
          if (network) {
            const code = network.snapshot()!.code;
            network.stop();
            disconnect();
            onlineMenu(code);
            void enter(false);
          }
          break;
        case "ready":
          void request("ready");
          break;
        case "launch":
          void request("start");
          break;
        case "rematch":
          void request("again");
          break;
        case "copy": {
          const link =
            location.origin +
            location.pathname +
            "#join=" +
            network!.snapshot()!.code;
          if (!navigator.clipboard) {
            message("Read the code aloud instead.");
            break;
          }
          void navigator.clipboard.writeText(link).then(
            () => message("Invite link copied."),
            () => message("Read the code aloud instead."),
          );
          break;
        }
        case "prev":
        case "next":
          selected = (selected + (target.dataset.dash === "next" ? 1 : 3)) % 4;
          ready();
          track?.cue("pick", selected);
          find('[data-dash="' + target.dataset.dash + '"]').focus({
            preventScroll: true,
          });
          break;
        case "setup":
          if (loaded) setup();
          break;
        case "difficulty":
          soloExpert = target.dataset.index === "1";
          setup();
          break;
        case "tricks":
          tricks = !tricks;
          setup();
          break;
        case "local":
          if (busy) break;
          menu = false;
          relay = {
            course: Math.floor((Date.now() + 3 * 86400000) / 604800000),
            results: [],
            first: selected,
          };
          environment = relay.course % 3;
          handoff();
          break;
        case "turn":
          void turn();
          break;
        case "level":
          soloExpert = !soloExpert;
          ready();
          find('[data-dash="level"]').focus({ preventScroll: true });
          break;
        case "again":
          c = newClimb(soloExpert, selected);
          c.powers = tricks;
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
          disconnect();
          ready();
          break;
        default:
          if (!e.detail || performance.now() - touched > 450) move();
      }
    },
    options,
  );
  document.addEventListener(
    "keydown",
    (e) => {
      if (e.target instanceof HTMLInputElement) {
        if (e.key === "Enter") void enter(false);
        return;
      }
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      if (
        e.code === "Space" &&
        (e.target as HTMLElement)?.closest?.('[data-dash="sound"]')
      )
        return;
      if (
        mode === "run" &&
        (e.code === "ArrowDown" || e.code === "ArrowRight")
      ) {
        e.preventDefault();
        if (!e.repeat) special(e.code === "ArrowDown" ? "tunnel" : "ice");
      } else if (mode === "run" && ["Space", "ArrowUp"].includes(e.code)) {
        e.preventDefault();
        if (!e.repeat) move();
      } else if (!e.repeat && (e.key === "Escape" || e.code === "KeyP")) {
        if (network) return;
        if (mode === "run") stop();
        else if (mode === "paused") run();
        else if (e.key === "Escape") {
          if (menu) {
            disconnect();
            ready();
          } else if (standalone && loaded) ready();
          else leave();
        }
      }
    },
    options,
  );
  document.addEventListener(
    "visibilitychange",
    () => {
      if (document.hidden) {
        powerKey.clear();
        track?.hush();
        stop();
      }
    },
    options,
  );
  window.addEventListener("blur", stop, options);
  if (sideQuest(frame, error)) {
    world ??= dashScene();
    ready();
  } else error();
}
