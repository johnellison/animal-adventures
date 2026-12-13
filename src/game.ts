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
  ChevronRight,
  X,
  MapPin,
  Rotate3d,
  Binoculars,
  Ear,
  Lightbulb,
  PawPrint,
  ArrowRight,
  RotateCcw,
  RotateCw,
  Camera,
  Check,
  Egg,
  Sparkles,
  Eye,
  RefreshCw,
  Plane,
  Footprints,
} from "lucide";
import * as audio from "./audio";
import { animals, tile } from "./animals";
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
  ChevronRight,
  X,
  MapPin,
  Rotate3d,
  Binoculars,
  Ear,
  Lightbulb,
  PawPrint,
  ArrowRight,
  RotateCcw,
  RotateCw,
  Camera,
  Check,
  Egg,
  Sparkles,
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
const key = "wild-atlas-1";
let found = new Set<number>(),
  resume = -1;
try {
  const data = JSON.parse(localStorage.getItem(key) || "{}");
  found = new Set(
    animals.map((_, i) => i).filter((i) => data.found?.includes(i)),
  );
  if (Number.isInteger(data.resume) && animals[data.resume])
    resume = data.resume;
} catch {
  /* Private browsing can disable storage. */
}
function save() {
  try {
    localStorage.setItem(key, JSON.stringify({ found: [...found], resume }));
  } catch {
    /* The session still works in memory. */
  }
}
let index = -1,
  clue = -1,
  page = 0;
let mode: "home" | "mystery" | "reveal" | "fossil" | "complete" = "home";
let guessed = -1,
  seen = new Set<number>(),
  solo = false,
  choices: number[] = [];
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
const portrait = (i: number) => `<span class="art" style="${tile(i)}"></span>`;
function nav() {
  const home = mode === "home";
  header.innerHTML = `<div>${!home ? circle("home", "Expedition room", "House") : ""}${button("journal", "Field journal", "BookOpen", "glass journal", `<span>Field journal</span><b>${found.size}/5</b>`)}</div>
 <div>${circle("help", "How to play", "CircleHelp")}${circle("sound", audio.sound ? "Mute sound" : "Turn on sound", audio.sound ? "Volume2" : "VolumeX")}${document.fullscreenEnabled ? circle("full", document.fullscreenElement ? "Exit full screen" : "Full screen", document.fullscreenElement ? "Minimize" : "Maximize") : ""}</div>`;
}
function home() {
  document.querySelector(".fly")?.remove();
  index = -1;
  mode = "home";
  game.className = "home";
  audio.ambient(-1);
  stage.show(-1, false);
  nav();
  play.innerHTML = `<div class="brand">
 <div class="logo"><svg viewBox="0 0 360 100" class="trail" aria-hidden="true"><path d="M10 89Q54 5 111 35C166 66 96 75 129 42Q163 3 265 35" stroke="#ffedbc" stroke-width="3.5" stroke-dasharray="6 9" stroke-linecap="round" fill="none"/></svg>
 <i class="plane">${icon("Plane")}</i>
 <h1>Wild<br/><em>Atlas</em></h1></div>
 <p>Can you guess all 5 animals?</p>
 ${button("start", resume >= 0 ? "Continue expedition" : "Start expedition", "Play", "gold main")}
 <div class="smallnav">${button("map", "Destinations", "Map", "link")}${button("random", "Surprise me", "Compass", "link")}</div>
 </div>
 <div class="globe-label">${button("map", "The Americas", "MapPin", "plaque", "The Americas " + icon("ChevronRight"))}
 <small>${icon("Rotate3d")} Drag to spin</small></div>`;
}
function pop(title: string, content: string) {
  dialog.innerHTML = `<div class="dialoghead"><h2 id="dialogTitle">${title}</h2>${circle("close", "Close", "X")}</div>${content}`;
  if (!dialog.open) dialog.showModal();
  dialog.scrollTop = 0;
}
function journal() {
  pop(
    "Field journal",
    `<p>${found.size} of 5 discovered · Pick a stamp to see it again.</p><div class="grid">${animals
      .map((a, i) =>
        found.has(i)
          ? `<button class="stamp" data-do="view:${i}">${portrait(i)}${a.name}</button>`
          : `<div class="stamp empty">${icon(i === 4 ? "Egg" : "PawPrint")}${i === 4 ? "Fossil" : a.place.split(",")[0]}</div>`,
      )
      .join("")}</div>
 ${button("start", resume >= 0 ? "Continue expedition" : "Start expedition", "Play", "gold")}`,
  );
}
function map() {
  pop(
    "Where shall we go?",
    `<div class="places">${["Yellowstone", "California", "Arizona", "Suriname", "Colorado", "Bali, Indonesia"].map((place, i) => `<button data-do="${i < 4 ? "go:" + i : "preview:" + i}" class="place"><span class="art" style="${tile(i === 4 ? 0 : i)}"></span><span>${place}<small>${i < 4 ? ["Pine forest", "Pacific Ocean", "Desert", "Rainforest"][i] : "Sneak peek"}</small></span>${icon("ChevronRight")}</button>`).join("")}
 </div>${found.has(4) ? button("go:4", "Prehistoric Earth", "Egg", "teal") : ""}${button("restart", "Play the full expedition", "Play", "gold")}`,
  );
}
function peek(i: number) {
  const bali = i === 5;
  pop(
    bali ? "Bali, Indonesia" : "Colorado, USA",
    `<div class="preview art" style="${tile(bali ? 5 : 0)}"></div><p>${bali ? "Imagine gliding over a reef beside Nusa Penida. Manta rays flap their giant fins like wings. What would you look for under the waves?" : "Imagine a night beneath the Rocky Mountains. The sun sets, the stars come out and an elk calls across the valley. What would you listen for?"}</p><p class="note">A glimpse of a future expedition</p>${button("map", "More destinations", "Map", "teal")}`,
  );
}
function encounter(n: number, single = false, review = false) {
  index = n;
  solo = single;
  clue = -1;
  page = 0;
  guessed = -1;
  seen.clear();
  if (!solo) {
    resume = n;
    save();
  }
  choices = [n, (n + 1) % 4, 5];
  if (n === 4) choices = [4, 0, 2];
  for (let j = 2; j > 0; j--) {
    let k = Math.floor(Math.random() * (j + 1));
    [choices[k], choices[j]] = [choices[j], choices[k]];
  }
  habitat.style.cssText = tile(n);
  audio.ambient(n);
  game.className = "field";
  if (!review) {
    const fly = document.createElement("div");
    fly.className = "fly";
    fly.innerHTML =
      icon(n === 4 ? "Egg" : "Plane") + "<span>" + animals[n].place + "</span>";
    fly.setAttribute("aria-hidden", "true");
    fly.onanimationend = () => fly.remove();
    document.querySelector(".fly")?.remove();
    if (!matchMedia("(prefers-reduced-motion: reduce)").matches)
      game.append(fly);
  }
  mode = review ? "reveal" : "mystery";
  nav();
  render();
}
// Show only a tiny patch of the portrait through the magnifier.
function magnifier(i: number) {
  const [x, y] = [
    [35, 42],
    [54, 26],
    [42, 77],
    [45, 53],
    [62, 19],
  ][i];
  return `<div class="lens" aria-hidden="true"><span class="art" style="${tile(i)};left:${50 - 4 * x}%;top:${50 - 4 * y}%"></span></div>`;
}
function render() {
  const a = animals[index];
  const open = mode === "reveal";
  game.classList.toggle("open", open);
  stage.show(index, open, clue);

  const next = solo
    ? "Back to room"
    : index === 4
      ? "Finish expedition"
      : index === 3
        ? "Back to camp"
        : "Next animal";
  const chips = ["Look", "Listen", "Discover"]
    .map((label, i) =>
      button(
        "clue:" + i,
        label,
        (["Binoculars", "Ear", "Lightbulb"] as Icon[])[i],
        "clue " + (clue === i ? "chosen" : "") + (seen.has(i) ? " read" : ""),
      ),
    )
    .join("");
  play.innerHTML = `<div class="location">${icon("MapPin")}${a.place}</div>
 ${!open && clue === 0 ? magnifier(index) : ""}
 <div class="panel">
 <div class="counter">${icon(open ? "Check" : "PawPrint")}${open ? (guessed < 0 ? "Field journal · " + found.size + "/5" : guessed === index ? "You got it!" : "Mystery solved!") : solo ? "Mystery animal" : index === 4 ? "Fossil bonus" : "Mystery " + (index + 1) + " of 5"}</div>
 <h2>${open ? a.name : a.question}</h2>
 ${
   open
     ? `<p class="fact">${page === 3 ? a.ask : a.facts[page]}</p>
 <div class="tabs">${["1", "2", "3", "?"].map((x, i) => `<button data-do="fact:${i}" aria-label="${i === 3 ? "Discussion question" : "Fact " + x}" aria-pressed="${i === page}">${x}</button>`).join("")}</div>
 ${button("next", next, "ArrowRight", "gold forward")}`
     : `
 <p class="hint">${clue === -1 ? "Choose a clue, then say your guess out loud." : a.clues[clue]}</p>
 <div class="clues">${chips}</div>
 <div class="guessbar">${button("guess", guessed < 0 ? "Guess" : "Your pick", "PawPrint", "teal")}${button("reveal", "Reveal", "Eye", "gold")}</div>`
 }
 </div>
 ${
   open
     ? `<div class="orbit">${circle("left", "Turn left", "RotateCcw")}${button("move", "Replay movement", "Footprints", "glass", "Move")}${circle("photo", "Close-up", "Camera")}${circle("right", "Turn right", "RotateCw")}</div>`
     : `<div class="mysterytag">${guessed >= 0 ? portrait(guessed) : icon("PawPrint")}${guessed >= 0 ? "Your pick · " + (animals[guessed]?.name ?? "Sea turtle") : "Who am I?"}</div>`
 }`;
}
function reveal() {
  mode = "reveal";
  found.add(index);
  save();
  audio.chime(true);
  nav();
  render();
}
function finale(done: boolean) {
  mode = done ? "complete" : "fossil";
  game.className = "finale";
  stage.show(-1, false);
  nav();
  audio.ambient(-1);
  audio.chime(true);
  play.innerHTML = `<div class="ending"><div class="medal">${icon(done ? "Sparkles" : "Egg")}</div>
 <h2>${done ? "Expedition complete!" : "Something’s moving…"}</h2>
 <p>${done ? "Five discoveries across two worlds! Which animal would you most like to meet?" : "Our last clue is inside a fossil. Ready to travel back 68 million years?"}</p>
 ${done ? '<div class="row">' + animals.map((_, i) => portrait(i)).join("") + "</div>" : ""}
 ${done ? button("journal", "Open field journal", "BookOpen", "gold") : button("fossil", "Travel back in time", "Egg", "gold")}
 ${button(done ? "restart" : "home", done ? "Play again" : "Expedition room", done ? "RefreshCw" : "House", "link")}</div>`;
}
function act(value: string) {
  const [action, id] = value.split(":"),
    n = Number(id);
  if (!["sound", "clue", "reveal", "close", "home"].includes(action))
    audio.chime();
  if (dialog.open) dialog.close();
  switch (action) {
    case "sound":
      audio.toggle();
      nav();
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
    case "journal":
      journal();
      break;
    case "map":
      map();
      break;
    case "preview":
      peek(n);
      break;
    case "help":
      pop(
        "How to play",
        `<p><strong>Scout</strong> · Pick Look, Listen or Discover. Try each clue in any order.</p><p><strong>Detective</strong> · Call out a guess or pick a picture. Switch roles for the next animal.</p><p><strong>Leader</strong> · Press Reveal when everyone is ready. Turn the animal, try the facts and tap ? for a question.</p><p>Press 1, 2 or 3 for clues, G to guess, R to reveal and N to move on. Use the arrow keys to spin.</p><p class="note">Sounds are imaginative recreations. Discoveries stay on this device.</p>${button("close", "Got it", "Check", "teal")}`,
      );
      break;
    case "start":
      if (resume === 4 && !found.has(4)) finale(false);
      else encounter(Math.max(resume, 0));
      break;
    case "restart":
      encounter(0);
      break;
    case "random":
      encounter(Math.floor(Math.random() * (found.has(4) ? 5 : 4)), true);
      break;
    case "go":
      encounter(n, true);
      break;
    case "view":
      encounter(n, true, true);
      break;
    case "clue":
      clue = n;
      seen.add(n);
      if (n === 1) audio.listen(index);
      else audio.chime();
      render();
      break;
    case "guess":
      pop(
        "Who do you think it is?",
        `<p>Pick a picture or say your guess out loud.</p><div class="grid">${choices.map((i) => `<button class="stamp" data-do="pick:${i}">${portrait(i)}${animals[i]?.name ?? "Sea turtle"}</button>`).join("")}</div>`,
      );
      break;
    case "pick":
      guessed = n;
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
        `<div class="art closeup" style="${tile(index)}"></div><p>${animals[index].place}</p>`,
      );
      break;
    case "next":
      if (solo) home();
      else if (index === 4) {
        resume = -1;
        save();
        finale(true);
      } else if (index === 3) {
        resume = 4;
        save();
        finale(false);
      } else encounter(index + 1);
      break;
    case "fossil":
      encounter(4);
      break;
  }
}
document.addEventListener("click", (e) => {
  const btn = (e.target as HTMLElement).closest<HTMLButtonElement>(
    "button[data-do]",
  );
  if (btn) {
    const key = btn.dataset.do!;
    act(key);
    if (!e.detail && !dialog.open) {
      const target =
        document.querySelector<HTMLButtonElement>(`button[data-do="${key}"]`) ||
        play.querySelector("button");
      target?.focus({ preventScroll: true });
    }
  }
});
document.addEventListener("keydown", (e) => {
  if (dialog.open || e.repeat || e.ctrlKey || e.metaKey || e.altKey) return;
  const k = e.key.toLowerCase();
  if (k === "arrowleft" || k === "arrowright")
    stage.rotate(k === "arrowleft" ? -1 : 1);
  if (k === "escape") home();
  if (mode === "mystery") {
    if (["1", "2", "3"].includes(k)) act("clue:" + (+k - 1));
    if (k === "g") act("guess");
    if (k === "r") act("reveal");
  }
  if (mode === "reveal" && k === "n") act("next");
});
document.addEventListener("fullscreenchange", nav);
stage.init((i) => {
  if (mode === "home") act(i < 0 ? "map" : i === 4 ? "preview:5" : "go:" + i);
});
home();
