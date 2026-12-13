import { openDash, mountainIcon } from "./dash";
import { calls, environment } from "./recordings";
import {
  BookOpen,
  Volume2,
  VolumeX,
  Maximize,
  Minimize,
  CircleHelp,
  Map,
  Compass,
  Play,
  House,
  Earth,
  ChevronRight,
  X,
  MapPin,
  Rotate3d,
  Binoculars,
  Ear,
  Waves,
  Lightbulb,
  PawPrint,
  ArrowRight,
  RotateCcw,
  RotateCw,
  Camera,
  Check,
  Egg,
  Sparkles,
  Trophy,
  Star,
  Flag,
  Eye,
  RefreshCw,
  Plane,
  Footprints,
} from "lucide";
import { newRace, restoreRace, result, goal, limit, type Race } from "./race";
import * as audio from "./audio";
import {
  animals,
  tile,
  portraitStyle,
  habitatStyle,
  regions,
  itinerary,
  shuffle,
  allIds,
} from "./animals";
import * as stage from "./stage";

const icons = {
  BookOpen,
  Volume2,
  VolumeX,
  Maximize,
  Minimize,
  CircleHelp,
  Map,
  Compass,
  Play,
  House,
  Earth,
  ChevronRight,
  X,
  MapPin,
  Rotate3d,
  Binoculars,
  Ear,
  Waves,
  Lightbulb,
  PawPrint,
  ArrowRight,
  RotateCcw,
  RotateCw,
  Camera,
  Check,
  Egg,
  Sparkles,
  Trophy,
  Star,
  Flag,
  Eye,
  RefreshCw,
  Plane,
  Footprints,
};
type Icon = keyof typeof icons;
const game = document.querySelector<HTMLElement>("#game")!;
const header = document.querySelector("header")!;
const play = document.querySelector<HTMLElement>("#play")!;
const dialog = document.querySelector("dialog")!;
const habitat = document.querySelector<HTMLElement>("#habitat")!;
let race: Race | undefined,
  racing = false;
const key = "wild-atlas-2";
let found = new Set<number>(),
  route: number[] = [],
  position = 0,
  started = false;
let index = -1,
  clue = 0,
  page = 0,
  guessed = -1,
  choices: number[] = [],
  peek = false,
  playing: "habitat" | "listen" | undefined,
  unavailable: "habitat" | "listen" | undefined,
  spinning = false;
let mode: "dash" | "home" | "mystery" | "reveal" | "complete" = "home";
const size = animals.length;
let visited = new Set<number>();
try {
  const data = JSON.parse(
    localStorage.getItem(key) ?? localStorage.getItem("wild-atlas-1") ?? "{}",
  );
  race = restoreRace(data.race);
  found = new Set(allIds.filter((i) => data.found?.includes(i)));
  if (
    Array.isArray(data.route) &&
    data.route.length > 0 &&
    data.route.length <= size &&
    new Set(data.route).size === data.route.length &&
    data.route.every((i: number) => Number.isInteger(i) && animals[i]) &&
    Number.isInteger(data.position) &&
    data.position >= 0 &&
    data.position < data.route.length
  ) {
    // Keep a saved trip playable when new cards are appended to the deck.
    route = [
      ...data.route,
      ...itinerary().filter((i) => !data.route.includes(i)),
    ];
    position = data.position;
    started = true;
  }
} catch {
  /* Storage can be disabled. */
}
function save() {
  try {
    localStorage.setItem(
      key,
      JSON.stringify({
        found: [...found],
        race,
        route: started ? route : [],
        position,
      }),
    );
  } catch {}
}
function icon(name: Icon) {
  const el = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  for (const [k, v] of Object.entries({
    viewBox: "0 0 24 24",
    fill: name === "Play" ? "currentColor" : "none",
    stroke: "currentColor",
    "stroke-width": "2.4",
    "stroke-linecap": "round",
    "stroke-linejoin": "round",
    "aria-hidden": "true",
  }))
    el.setAttribute(k, v);
  for (const [tag, attrs] of icons[name]) {
    const p = document.createElementNS(el.namespaceURI, tag);
    for (const [k, v] of Object.entries(attrs)) p.setAttribute(k, String(v));
    el.appendChild(p);
  }
  return el.outerHTML;
}
function button(
  action: string,
  label: string,
  symbol: Icon,
  cls = "glass",
  text = label,
) {
  return `<button data-do="${action}" class="${cls}" aria-label="${label}" title="${label}">${icon(symbol)}${text}</button>`;
}
const circle = (action: string, label: string, symbol: Icon) =>
  button(action, label, symbol, "glass round", "");
const portrait = (i: number) =>
  `<span class="art" style="${portraitStyle(i)}"></span>`;
function nav() {
  if (mode === "dash") return;
  const home = mode === "home";
  header.innerHTML = `<div>${!home ? circle("home", "Expedition room", "House") : ""}${button("journal", "Field journal", "BookOpen", "glass journal", `<span>Field journal</span><b>${found.size}/${size}</b>`)}</div>
 <div>${circle("help", "How to play", "CircleHelp")}${circle("sound", audio.sound ? "Mute sound" : "Turn on sound", audio.sound ? "Volume2" : "VolumeX")}${document.fullscreenEnabled ? circle("full", document.fullscreenElement ? "Exit full screen" : "Full screen", document.fullscreenElement ? "Minimize" : "Maximize") : ""}</div>`;
}
function home() {
  stopSpin();
  stopAudio();
  racing = false;
  index = -1;
  mode = "home";
  game.className = "home";

  stage.show(-1, false);
  nav();
  play.innerHTML = `<div class="brand">
 <div class="logo"><svg viewBox="0 0 360 100" class="trail" aria-hidden="true"><path d="M10 89Q54 5 111 35C166 66 96 75 129 42Q163 3 265 35" stroke="#ffedbc" stroke-width="3.5" stroke-dasharray="6 9" stroke-linecap="round" fill="none"/></svg>
 <i class="plane">${icon("Plane")}</i>
 <h1>Wild<br/><em>Atlas</em></h1></div>
 <p>Can you solve ${size} animal mysteries?</p>
 ${button("start", started ? "Continue expedition" : "Start expedition", "Play", "gold main")}
 <button class="teal dash-enter" data-do="dash">${mountainIcon} Dino Dash</button>
 <div class="smallnav">${button("map", "Destinations", "Map", "link")}${button("race", "Race the Fox", "Trophy", "link")}</div>
 </div>
 <div class="globe-label">${button("random", "Spin the globe", "Rotate3d", "plaque", "Spin the globe")}
 <small>Drag to explore · Tap a pin to visit</small></div>`;
}
function pop(title: string, content: string) {
  dialog.innerHTML = `<div class="dialoghead"><h2 id="dialogTitle">${title}</h2>${circle("close", "Close", "X")}</div>${content}`;
  if (!dialog.open) dialog.showModal();
  dialog.scrollTop = 0;
}
function journal() {
  const filled = allIds.filter((i) => found.has(i));
  pop(
    "Field journal",
    `<p>${filled.length} of ${size} discovered. ${filled.length ? "Choose a stamp to revisit an animal." : "Reveal an animal to earn your first stamp."}</p>
 ${button("start", started ? "Continue expedition" : "Start expedition", "Play", "gold")}
 <div class="grid">${filled.map((i) => `<button class="stamp" data-do="view:${i}">${portrait(i)}${animals[i].name}</button>`).join("")}</div>`,
  );
}
function map() {
  // Show the short themed trails alongside the geographic starting points.
  const stops = [0, 1, 12, 5, 2, 9, 10, 11, 7, 8, 3, 4, 6];
  pop(
    "Where shall we go?",
    `<p>Choose your first stop. Keep playing to explore the rest of the world.</p>
 <div class="places">${stops
   .map((i) => {
     const r = regions[i];
     return `<button data-do="go:${i}" class="place"><span class="art" style="${tile(r.image % 6)};${r.image >= 6 ? "background-image:url(/places.webp)" : ""}"></span><span>${r.name}<small>${r.ids.filter((n) => found.has(n)).length} of ${r.ids.length} found</small></span>${icon("ChevronRight")}</button>`;
   })
   .join("")}</div>
 ${button("restart", "New world tour", "Earth", "gold")}`,
  );
}
function stopSpin() {
  stage.cancelSpin();
  spinning = false;
  const b = play.querySelector<HTMLElement>(".plaque");
  if (b) {
    b.innerHTML = icon("Rotate3d") + "Spin the globe";
    b.setAttribute("aria-label", "Spin the globe");
  }
}
function spin(velocity: number) {
  if (mode !== "home") return;
  spinning = true;
  const unseen = allIds.filter((i) => !found.has(i));
  const pool = unseen.length ? unseen : allIds;
  const id = pool[Math.floor(Math.random() * pool.length)];
  const b = play.querySelector<HTMLElement>(".plaque")!;
  b.innerHTML = icon("Compass") + "Stop spin";
  b.setAttribute("aria-label", "Stop spin");
  stage.spinTo(id, velocity, (i) => {
    if (!spinning || mode !== "home" || dialog.open) return;
    stopSpin();
    begin([i], true);
  });
}
function stopAudio() {
  audio.stop();
  playing = undefined;
  unavailable = undefined;
}
function freshFirst(ids: number[]) {
  return [
    ...ids.filter((i) => !found.has(i)),
    ...ids.filter((i) => found.has(i)),
  ];
}
function begin(first: number[], random = false, review = false) {
  racing = false;
  const tail = (random ? shuffle(allIds) : itinerary()).filter(
    (i) => !first.includes(i),
  );
  route = [...first, ...freshFirst(tail)];
  position = 0;
  started = true;
  encounter(review);
}
function raceIntro() {
  pop(
    "Race the Fox",
    `<div class="faceoff">${portrait(101)}<p>Work together. Get <strong>${goal} right</strong> before the fox gets <strong>${limit} misses</strong>. Take as long as you like.</p></div>
 <p>Choose a picture and lock in your answer. A correct pick earns a star. A miss earns the fox a paw print.</p>
 ${race ? button("resumeRace", result(race).over ? "See result" : "Resume race", "Play", "gold") : ""}
 <p class="note">Start a new race with three clues and a peek, or try Expert with just two clues and no peek.</p>
 ${button("newRace:0", "New race", "Flag", "teal")}${button("newRace:1", "Expert race", "Star", "glass")}`,
  );
}
function track(r: Race) {
  const { team, fox } = result(r);
  const marks = (n: number, max: number, name: Icon) =>
    Array.from(
      { length: max },
      (_, i) => `<i class="${i < n ? "earned" : ""}">${icon(name)}</i>`,
    ).join("");
  return `<div class="score" aria-label="Team ${team} of ${goal}, Fox ${fox} of ${limit}"><span>Team ${marks(team, goal, "Star")}</span><span>Fox ${marks(fox, limit, "PawPrint")}</span></div>`;
}
function finishRace() {
  if (!race) return;
  const { won, team, fox } = result(race);
  const last = race;
  const played = last.ids.slice(0, last.answers.length);
  stopAudio();
  mode = "complete";
  game.className = "finale";
  stage.show(-1, false);
  nav();
  play.innerHTML = `<div class="ending race-end"><div class="medal">${icon(won ? "Trophy" : "PawPrint")}</div>
 <h2>${won ? "Your team wins!" : "The fox wins!"}</h2>
 ${track(last)}
 <p>${team} stars and ${fox} paw prints. ${won ? "Which clue cracked the case?" : "Can you beat the fox next time?"}</p>
 <div class="row">${played.map((id, i) => `<button data-do="photoRace:${id}" aria-label="${animals[id].name}" class="review ${last.answers[i] === id ? "right" : "miss"}">${portrait(id)}${icon(last.answers[i] === id ? "Star" : "PawPrint")}</button>`).join("")}</div>
 ${button("newRace:" + Number(last.expert), "Race again", "RefreshCw", "gold")}
 ${button("home", "Expedition room", "House", "link")}</div>`;
}
function advance() {
  if (racing && race) {
    if (result(race).over) finishRace();
    else encounter();
    return;
  }
  if (position + 1 >= route.length) {
    started = false;
    save();
    complete();
    return;
  }
  position++;
  encounter();
}
const families = [
  [101, 0, 47, 57],
  [102, 58, 28, 53],
  [103, 48, 8, 14],
  [104, 22, 50, 17],
  [105, 10, 5, 54],
  [106, 42, 53, 28],
  [65, 66, 75, 88],
  [67, 74, 78, 81, 96, 2, 15],
  [68, 51, 58, 56],
  [69, 76, 77, 23, 35],
  [70, 8, 14, 55, 48],
  [71, 72, 84, 85, 79, 61],
  [73, 3, 24, 25],
  [80, 64, 86, 45, 40],
  [82, 97, 11, 6],
  [83, 87, 1, 59, 60],
  [89, 90, 91, 92, 93, 32, 29, 31, 34],
  [94, 95, 98, 99, 5, 56],
  [100, 43, 55, 52],
  [0, 47, 57, 58],
  [6, 11, 1, 35],
  [2, 15, 25, 23, 35, 44],
  [3, 24, 41, 25],
  [4, 29, 30, 31, 32, 33, 34],
  [5, 10, 54, 56],
  [7, 9, 17, 13, 41, 22, 50],
  [8, 14, 26, 37, 43, 46, 48, 52, 55],
  [18, 45, 64, 40],
  [19, 20, 49, 63, 59],
  [1, 38, 59, 60, 61, 62, 39],
  [12, 16, 28, 42, 53],
  [36, 51, 6, 58],
  [21, 23, 28, 33],
  [27, 26, 39, 37],
];
function distractors(i: number) {
  const others = shuffle(families.find((f) => f.includes(i)) ?? allIds).filter(
    (n) => n !== i,
  );
  return shuffle([i, ...others.slice(0, 2)]);
}
function encounter(review = false) {
  stopAudio();
  stopSpin();
  index = racing && race ? race.ids[race.answers.length] : route[position];
  clue = 0;
  guessed = -1;
  peek = false;
  page = 0;
  visited = new Set([0]);
  choices = distractors(index);
  stage.depart();
  habitat.style.cssText = habitatStyle(index);
  game.className = "field";
  mode = review ? "reveal" : "mystery";
  nav();
  render();
  save();
}
function magnifier(i: number) {
  const [x, y] = [
    [35, 42],
    [54, 26],
    [42, 77],
    [45, 53],
    [62, 19],
  ][i] ?? [43, 52];
  return `<div class="lens" aria-hidden="true"><span class="art" style="${portraitStyle(i)};left:${50 - 4 * x}%;top:${50 - 4 * y}%"></span></div>`;
}
function recordingButton() {
  const id = animals[index].id;
  if (!audio.sound) return '<small class="recNote">Sound off</small>';
  const call = calls[id];
  const control = (kind: "listen" | "habitat", label: string, symbol: Icon) =>
    button(
      kind,
      playing === kind ? "Stop" : unavailable === kind ? "Retry" : label,
      playing === kind ? "VolumeX" : symbol,
      "glass clip",
    );
  return (
    control("habitat", environment(id).label, "Waves") +
    (call
      ? control(
          "listen",
          id === "snake"
            ? "Hear a relative"
            : call.example
              ? "Hear example"
              : "Listen",
          "Ear",
        )
      : "")
  );
}
function recordingNotes() {
  if (mode !== "reveal" && mode !== "mystery") return "";
  const id = animals[index].id;
  const call = calls[id];
  return `<p><strong>Habitat recording</strong> · ${environment(id).note}. ${regions[1].ids.includes(index) ? "We use sounds from today to imagine the past." : "The recording place may differ from the map pin."}</p>
  ${mode === "reveal" && call ? `<p><strong>Animal recording</strong> · ${call.note}.</p>` : ""}`;
}
function render() {
  const a = animals[index];
  const open = mode === "reveal";
  game.classList.toggle("open", open);
  game.classList.toggle("peek", peek && !open);
  stage.show(index, open, clue);
  const prompt = page === 3 ? a.ask : a.facts[page];
  const status =
    guessed < 0
      ? `Field journal · ${found.size}/${size}`
      : guessed === index
        ? "You got it!"
        : "Mystery solved!";
  const expert = racing && race?.expert;
  const buttons = (expert ? [0, 1] : [0, 1, 2])
    .map(
      (i) =>
        `<button class="clue ${i === clue ? "chosen" : ""} ${visited.has(i) ? "read" : ""}" data-do="clue:${i}" aria-pressed="${clue === i}">Clue ${i + 1}</button>`,
    )
    .join("");
  const next =
    racing && race
      ? result(race).over
        ? "See result"
        : "Next animal"
      : position + 1 === size
        ? "Finish expedition"
        : "Next animal";
  play.innerHTML = `<div class="location">${icon("MapPin")}${a.place}</div>
 ${peek && !open ? magnifier(index) : ""}
 <div class="panel">
 ${racing && race ? track(race) + `<div class="race-status">${open ? (guessed === index ? "A star for your team!" : "A paw print for the fox!") : (expert ? "Expert · " : "") + "Round " + (race.answers.length + 1)}</div>` : `<div class="counter">${icon(open ? "Check" : "Compass")}${open ? status : "Mystery " + (position + 1) + " of " + size}</div>`}
 <h2>${open ? a.name : a.question}</h2>
 ${
   open
     ? `<p class="fact">${prompt}</p>
 <div class="tabs">${["1", "2", "3", "?"].map((x, i) => `<button data-do="fact:${i}" aria-label="${i === 3 ? "Discussion question" : "Fact " + x}" aria-pressed="${i === page}">${x}</button>`).join("")}</div>
 ${button("next", next, "ArrowRight", "gold forward")}`
     : `
 <p class="hint">${a.clues[clue]}</p>
 <div class="clues">${buttons}</div>
 <div class="guessbar">${button("guess", guessed < 0 ? "Guess" : "Your pick", "PawPrint", "teal")}${racing ? (guessed >= 0 ? button("reveal", "Lock in", "Check", "gold") : "") : button("reveal", "Reveal", "Eye", "gold")}</div>`
 }
 </div>
 ${!open && guessed >= 0 ? `<div class="selection">${portrait(guessed)}${animals[guessed].name}</div>` : ""}
 <div class="orbit">
 ${
   open
     ? `${circle("left", "Turn left", "RotateCcw")}${button("move", "Replay movement", "Footprints", "glass", "Move")}${circle("photo", "Close-up", "Camera")}${circle("right", "Turn right", "RotateCw")}`
     : expert
       ? ""
       : button("peek", peek ? "Hide peek" : "Tiny peek", "Binoculars", "glass")
 }
 ${recordingButton()}
 </div>`;
}
function reveal() {
  if (mode !== "mystery") return;
  if (racing && race) {
    if (guessed < 0) {
      act("guess");
      return;
    }
    race.answers.push(guessed);
  }
  if (playing === "listen") stopAudio();
  mode = "reveal";
  found.add(index);
  save();
  if (!racing || guessed === index) audio.success();
  nav();
  render();
}
function complete() {
  stopAudio();
  mode = "complete";
  game.className = "finale";
  stage.show(-1, false);
  nav();
  play.innerHTML = `<div class="ending"><div class="medal">${icon("Sparkles")}</div><h2>Expedition complete!</h2>
 <p>${size} discoveries! Which animal would you most like to meet?</p>
 <div class="row">${route.slice(-5).map(portrait).join("")}</div>
 ${button("journal", "Field journal", "BookOpen", "gold")}${button("shuffle", "Play again", "RefreshCw", "link")}</div>`;
}
function act(value: string) {
  const [action, id] = value.split(":"),
    n = Number(id);
  if (dialog.open) dialog.close();
  if (spinning) {
    stopSpin();
    if (action === "random") return;
  }
  if (
    action !== "listen" &&
    playing &&
    (playing === "listen" || action === "sound")
  ) {
    stopAudio();
    render();
  }
  switch (action) {
    case "sound":
      audio.toggle();
      nav();
      if (mode === "mystery" || mode === "reveal") render();
      break;
    case "full":
      void (
        document.fullscreenElement
          ? document.exitFullscreen()
          : document.documentElement.requestFullscreen()
      ).catch(() => {});
      break;
    case "home":
      home();
      break;
    case "map":
      map();
      break;
    case "journal":
      journal();
      break;
    case "help":
      pop(
        "How to play",
        `${recordingNotes()}<p>Race the Fox as a team. Lock in five correct picks before three misses. Return home to pause a race.</p><p>Start with Clue 1. Let everyone take a guess before trying Clue 2 or Clue 3. Try Tiny peek for a close-up or Guess for three pictures.</p>
 <p>Choose Reveal to meet the animal. Tap the numbered facts and ? for a question. Next animal stays on the trail.</p>
 <p>Drag to turn the globe. Hover over a pin to see the place, then click to visit. Choose Spin the globe for a surprise. Tap Stop spin to cancel. Tap during a flight to skip the journey. At Destinations, choose a region to explore first.</p>
 <p>Keys · 1, 2, 3 for clues, G to guess, R to reveal, N for next. Use the arrows to rotate.</p>
 <p class="note">Tap the waves for quiet habitat sounds. Tap the ear to hear an animal once where available. Some are examples from the same animal group. Open Help after the reveal to learn what you heard. Stop, mute or leave the encounter to end the recording. Mute silences all sounds. Progress stays on this device.</p>
 ${button("close", "Got it", "Check", "teal")}`,
      );
      break;
    case "dash":
      stopAudio();
      mode = "dash";
      game.className = "dash";
      header.innerHTML = "";
      openDash(play, home);
      break;
    case "race":
      raceIntro();
      break;
    case "newRace":
      race = newRace(n === 1);
      racing = true;
      encounter();
      break;
    case "resumeRace":
      if (race) {
        racing = true;
        if (result(race).over) finishRace();
        else encounter();
      }
      break;
    case "photoRace":
      pop(
        animals[n].name,
        `<div class="art closeup" style="${portraitStyle(n)}"></div><p>${animals[n].facts[0]}</p>`,
      );
      break;
    case "start":
      racing = false;
      if (started) encounter();
      else begin(freshFirst(itinerary()));
      break;
    case "restart":
      begin(itinerary());
      break;
    case "shuffle":
      begin(shuffle(allIds));
      break;
    case "random":
      spin(4);
      break;
    case "go":
      begin(freshFirst(regions[n].ids));
      break;
    case "view":
      begin([n], false, true);
      break;
    case "clue":
      if (racing && race?.expert && n === 2) break;
      clue = n;
      visited.add(n);
      render();
      break;
    case "peek":
      peek = !peek;
      render();
      break;
    case "habitat":
    case "listen": {
      const id = animals[index].id;
      const clip = action === "habitat" ? environment(id) : calls[id];
      if (!clip || !audio.sound) break;
      if (playing === action) stopAudio();
      else {
        playing = action;
        unavailable = undefined;
        void audio.recording(clip.src, action === "habitat", (failed) => {
          playing = undefined;
          unavailable = failed ? action : undefined;
          render();
        });
      }
      render();
      break;
    }
    case "guess":
      pop(
        "Who do you think it is?",
        `<p>${racing ? "Choose a picture. You can change it before locking in." : "Pick a picture or say your guess out loud."}</p><div class="grid">${choices.map((i) => `<button class="stamp" data-do="pick:${i}">${portrait(i)}${animals[i].name}</button>`).join("")}</div>`,
      );
      break;
    case "pick":
      guessed = n;
      peek = false;
      render();
      break;
    case "reveal":
      reveal();
      break;
    case "fact":
      page = n;
      render();
      break;
    case "left":
      stage.rotate(-1);
      break;
    case "right":
      stage.rotate(1);
      break;
    case "move":
      stage.replay();
      break;
    case "photo":
      pop(
        animals[index].name,
        `<div class="art closeup" style="${portraitStyle(index)}"></div><p>${animals[index].place}</p>`,
      );
      break;
    case "next":
      advance();
      break;
  }
}
document.addEventListener("click", (e) => {
  const btn = (e.target as HTMLElement).closest<HTMLButtonElement>(
    "button[data-do]",
  );
  if (!btn) return;
  const action = btn.dataset.do!;
  act(action);
  if (!e.detail && !dialog.open) {
    const target =
      game.querySelector<HTMLButtonElement>(`button[data-do="${action}"]`) ||
      play.querySelector("button");
    target?.focus({ preventScroll: true });
  }
});
document.addEventListener("keydown", (e) => {
  if (
    mode === "dash" ||
    dialog.open ||
    e.repeat ||
    e.ctrlKey ||
    e.metaKey ||
    e.altKey
  )
    return;
  const k = e.key.toLowerCase();
  if (k === "arrowleft" || k === "arrowright") {
    if (spinning) stopSpin();
    stage.rotate(k === "arrowleft" ? -1 : 1);
  }
  if (k === "escape") home();
  if (mode === "mystery") {
    if (["1", "2", "3"].includes(k)) act("clue:" + (+k - 1));
    if (k === "g") act("guess");
    if (k === "r") act("reveal");
  }
  if (mode === "reveal" && k === "n") act("next");
});
document.addEventListener("fullscreenchange", nav);
document.addEventListener("visibilitychange", () => {
  if (document.hidden && playing) {
    stopAudio();
    render();
  }
});
stage.init((i) => {
  if (mode === "home") {
    stopSpin();
    begin([i]);
  }
}, stopSpin);
home();
if (/^#join=[A-Z2-9]{8}$/i.test(location.hash)) act("dash");
