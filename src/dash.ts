import {
  ArrowUp,
  Users,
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
  timeout,
  type Climb,
} from "./climb";
import { dashScene, racers } from "./dashScene";
import { sideQuest } from "./stage";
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
export const mountainIcon = icon(MountainSnow);
export function openDash(
  panel: HTMLElement,
  exit: () => void,
  standalone = false,
) {
  let c = newClimb(false, selected);
  let network: ReturnType<typeof connectRoom> | undefined;
  let others: Climb[] | undefined;
  let view = "",
    busy = false;
  let menu = false;
  const marks = ["●", "▲", "◆"];
  const tag = (i: number) => marks[i] + " " + racers[i].name;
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
    best = Number(localStorage.getItem("wild-atlas-dash")) || 0;
  } catch {}
  const events = new AbortController();
  const options = { signal: events.signal };
  window.addEventListener("hashchange", invite, options);
  window.addEventListener("pagehide", () => network?.stop(), options);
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
    '<div class="dash-top">' + home + extra + "</div>";
  function leave() {
    network?.close();
    closed = true;
    events.abort();
    sideQuest();
    panel.setAttribute("aria-live", "polite");
    exit();
  }
  function error() {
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
    mode = "ready";
    c = newClimb(c.expert, selected);
    loaded = false;
    const ticket = ++revision;
    const party =
      location.protocol === "file:"
        ? ""
        : `<button class="teal party" data-dash="online" disabled>${standalone ? icon(Users) : ""}Play together</button>`;
    const level = `<button class="glass" data-dash="level" aria-pressed="${c.expert}">${standalone ? "Solo · " + (c.expert ? "Expert" : "Family") : c.expert ? "Expert" : "Easy"}</button>`;
    panel.innerHTML =
      (standalone
        ? `<div class="dash-top">${level}<button class="glass round" aria-label="Sound" aria-pressed="${audio.sound}" data-dash="sound">${soundIcon()}</button></div>`
        : top(party)) +
      `<div class="dash-title"><h2>Dino <em>Dash</em></h2>
      <p>${standalone ? "Race to the summit!" : "Beat Pip to the summit!"}</p></div>
      <div class="dash-picker glass">
        <button data-dash="prev" aria-label="Previous dinosaur">${icon(ChevronLeft)}</button>
        <strong aria-live="polite">${racers[selected].name}</strong>
        <button data-dash="next" aria-label="Next dinosaur">${icon(ChevronRight)}</button>
      </div>
      <div class="dash-launch">
        <p>Jump the logs. Duck the dragon!<br/>Tap or press Space for both.</p>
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
      `<div class="dash-bottom"><span class="dash-tip"></span><button data-dash="jump" class="gold">${icon(ArrowUp)} Jump</button></div>`;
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
      (o) => o.distance > c.distance || (o.done && o.seconds < c.seconds),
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
        ?.map((o) => name(o.dino) + " ★ " + o.stars + (o.done ? " ✓" : ""))
        .join("   ·   ") ?? "";
    if (scores.textContent !== summary) scores.textContent = summary;
    const dist = c.logs[c.passed] - c.distance;
    const count = c.stacks[c.passed];
    const warning = danger(c);
    const jump =
      (c.blocked || (dist < 5.7 && dist > 0.65)) &&
      !c.jump &&
      !c.duck &&
      !c.caught;
    const tip = find(".dash-tip");
    const label = c.done
      ? "Watching the other racers"
      : c.caught
        ? "Caught! Hang on…"
        : c.dodged && !jump
          ? "Dragon dodged!"
          : c.duck
            ? "Stay low!"
            : warning
              ? "Dragon! Duck now!"
              : c.blocked
                ? "Jump to get over!"
                : jump
                  ? count === 0
                    ? "Jump for a star!"
                    : count === 1
                      ? "Jump now!"
                      : count + " logs · Jump!"
                  : c.boost
                    ? "Star boost!"
                    : c.passed === 0
                      ? "Tap anywhere to jump"
                      : c.passed === c.logs.length
                        ? "Summit ahead!"
                        : "";
    if (tip.textContent !== label) tip.textContent = label;
    tip.classList.toggle("now", jump || (warning && !c.duck));
    const btn = find('[data-dash="jump"]');
    const duck = warning || !!c.duck;
    if (btn.classList.contains("duck") !== duck) {
      btn.classList.toggle("duck", duck);
      btn.innerHTML = duck
        ? icon(ArrowDown) + " Duck"
        : icon(ArrowUp) + " Jump";
    }
    btn.hidden = c.done;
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
      if (c.done && !find(".arrival").childElementCount)
        find(".arrival").innerHTML =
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
    mode = "paused";
    panel.innerHTML =
      top() +
      `<div class="dash-sheet"><h2>Race paused</h2><p>Jump the logs. Tap Duck when the dragon swoops!</p>
     <button class="gold" data-dash="resume">${icon(Play)} Resume race</button>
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
      confetti +
      `<div class="dash-sheet dash-result">${icon(c.won ? Trophy : MountainSnow)}
      <h2>${c.won ? "You win!" : "Pip wins!"}</h2>
      <p>You reached the summit in ${c.seconds.toFixed(1)}s.<br/>${c.stars} of ${c.logs.length} stars · ${record ? "New best time!" : "Best " + best.toFixed(1) + "s"}</p>
      <button class="gold" data-dash="again">${icon(Flag)} Race again</button>
      <button class="link" data-dash="reset">Choose a dinosaur</button></div>`;
  }
  function message(text: string) {
    const status = panel.querySelector(".room-status");
    if (status) status.textContent = text;
  }
  function onlineMenu(code = previousCode()) {
    const createRoom = `<button class="${code ? "link" : "gold"}" data-dash="create">${code ? "Start a new room" : "Create room"}</button>`;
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
      ${code ? createRoom : ""}<button class="link" data-dash="reset">Back to Dino Dash</button></div>`;
    (find("input") as HTMLInputElement).value = code;
  }
  function disconnect() {
    network?.close();
    network = undefined;
    others = undefined;
    menu = false;
    busy = false;
    view = "";
  }
  async function enter(create: boolean) {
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
    const net = connectRoom(code, selected, (text) => {
      if (net !== network) return;
      disconnect();
      c = newClimb(c.expert, selected);
      onlineMenu("");
      message(text);
    });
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
    busy = true;
    message("Connecting…");
    try {
      await network.call(op, undefined, choice, accept);
      view = "";
    } catch (e) {
      message(e instanceof Error ? e.message : "Please retry.");
    } finally {
      busy = false;
    }
  }
  function onlineFrame() {
    const r = network!.snapshot()!;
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
      const key = "lobby" + r.version + presence;
      if (view === key) return;
      view = key;
      c = newClimb(false, selected, r.course);
      const swap = r.players.find((p) => p.wish === r.me);
      const picker =
        '<div class="dino-options" aria-label="Choose your dinosaur">' +
        [0, 1, 2]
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
            return `<button data-dash="choose" data-accept="${state === "Accept swap"}" data-dino="${i}" aria-pressed="${i === r.me}"><b>${tag(i)}</b><small>${state}</small></button>`;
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
        `<div class="dash-sheet lobby"><h2>Race room</h2>
      <div class="room-code">${r.code.slice(0, 4)} ${r.code.slice(4)}</div>
      <button class="glass invite" data-dash="copy">Copy invite link</button>
      ${picker}
      <div class="seats">${r.players.map((p) => `<div><b>${tag(p.dino)}${p.dino === r.me ? " · You" : ""}</b><span>${p.host ? "Host · " : ""}${p.away ? "Away" : p.ready ? "Ready ✓" : "Joined"}</span>${r.host && p.away ? `<button class="link" data-dash="release" data-dino="${p.dino}">Free seat</button>` : ""}</div>`).join("")}</div>
      ${r.lost ? '<button class="teal" data-dash="rejoin">Rejoin</button>' : action}
      <small class="room-status" role="status">${r.late ? "Reconnecting…" : swap ? name(swap.dino) + " wants to swap with you." : myself.wish !== undefined ? "Waiting for a swap. Tap your dinosaur to cancel." : !myself.ready ? "Your dinosaur runs in the front lane." : r.players.length < 2 ? "Share the code with your racers." : !all ? "Waiting for everyone to be ready…" : r.host ? "All ready!" : "Waiting for the host…"}</small>
      ${closeButton}</div>`;
      return;
    }
    if (r.ms < 0) {
      mode = "ready";
      const seconds = Math.ceil(-r.ms / 1000);
      if (view === "count" + seconds) return;
      view = "count" + seconds;
      panel.innerHTML = `<div class="dash-sheet"><h2>${seconds}</h2><p>You’re ${name(r.me)}. Race in the front lane!<br/>Jump the logs. Duck the dragon!<br/>Tap or press Space for both.</p></div>`;
      return;
    }
    const results = standings(r.players, r.ms, r.course).filter(
      (p) =>
        p.done || !r.players.find((player) => player.dino === p.dino)?.left,
    );
    c = results.find((p) => p.dino === r.me)!;
    others = results.filter((p) => p !== c);
    if (r.final) {
      const key = "result" + r.version + presence;
      if (view === key) return;
      view = key;
      mode = "end";
      const winners = r.final.filter((row) => row.place === 1);
      const headline = !winners.length
        ? "Time’s up!"
        : winners.length > 1
          ? "It’s a tie!"
          : winners[0].dino === r.me
            ? "You win!"
            : name(winners[0].dino) + " wins!";
      panel.innerHTML =
        top() +
        (!c.done ? confetti : "") +
        `<div class="dash-sheet lobby dash-result">${icon(Trophy)}<h2>${headline}</h2>
        <div class="seats">${r.final.map((row) => `<div><b>${tag(row.dino)}${row.dino === r.me ? " · You" : ""}</b><span>${row.place ? (row.ticks / 10).toFixed(1) + "s" : row.progress + "% · " + (r.players.find((p) => p.dino === row.dino)?.left ? "Left" : "Time up")} · ★ ${row.stars}</span></div>`).join("")}</div>
        ${r.host ? '<button class="gold" data-dash="rematch">Race again</button>' : "<p>Waiting for the host</p>"}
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
    world!.render(renderer, c, mode, dt, reduce.matches, others);
  }
  function move() {
    if (mode !== "run" || c.done || c.jump || c.duck || c.caught) return;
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
      switch (target?.dataset.dash) {
        case "sound":
          audio.toggle();
          target.innerHTML = soundIcon();
          target.setAttribute("aria-pressed", String(audio.sound));
          break;
        case "home":
          if (network && !window.confirm("Leave the race?")) return;
          disconnect();
          if (standalone && loaded) ready();
          else leave();
          break;
        case "online":
          if (loaded) onlineMenu();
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
        case "host":
          void request("host");
          break;
        case "release":
          if (confirm("Free this away seat?"))
            void request("release", Number(target.dataset.dino));
          break;
        case "rejoin":
          location.reload();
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
          selected = (selected + (target.dataset.dash === "next" ? 1 : 2)) % 3;
          ready();
          find('[data-dash="' + target.dataset.dash + '"]').focus({
            preventScroll: true,
          });
          break;
        case "level":
          c.expert = !c.expert;
          ready();
          find('[data-dash="level"]').focus({ preventScroll: true });
          break;
        case "again":
          c = newClimb(c.expert, selected);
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
          move();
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
      if (mode === "run" && ["Space", "ArrowUp"].includes(e.code)) {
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
