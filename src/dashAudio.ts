// Original score in D major. Eight eighth notes per bar, zero for a rest.
// The rising D–F#–A call returns at the summit.
import type { Climb } from "./climb";
import { danger } from "./climb";

const tunes = [
  [
    [62, 0, 66, 69, 0, 71, 69, 0],
    [66, 0, 0, 64, 62, 0, 0, 0],
    [59, 62, 0, 66, 0, 69, 66, 0],
    [64, 0, 0, 0, 0, 0, 57, 61],
    [62, 0, 66, 69, 0, 71, 74, 0],
    [73, 0, 0, 69, 66, 0, 0, 0],
    [71, 0, 69, 66, 64, 0, 62, 0],
    [64, 0, 0, 0, 0, 0, 0, 0],
  ],
  [
    [69, 74, 0, 73, 0, 69, 66, 0],
    [64, 0, 66, 0, 0, 69, 0, 0],
    [67, 71, 0, 74, 0, 71, 67, 0],
    [69, 0, 0, 0, 64, 0, 0, 0],
    [66, 69, 0, 74, 0, 78, 76, 0],
    [73, 0, 69, 0, 0, 66, 0, 0],
    [67, 0, 66, 62, 0, 64, 67, 0],
    [64, 0, 0, 0, 0, 0, 0, 0],
  ],
  [
    [74, 0, 0, 0, 69, 0, 66, 0],
    [71, 0, 0, 0, 0, 0, 0, 0],
    [67, 0, 0, 71, 0, 0, 74, 0],
    [76, 0, 0, 0, 73, 0, 0, 0],
    [74, 0, 0, 0, 78, 0, 76, 0],
    [73, 0, 0, 0, 69, 0, 0, 0],
    [71, 0, 0, 69, 0, 67, 66, 0],
    [64, 0, 0, 0, 0, 0, 0, 0],
  ],
];
const chords = [
  [38, 54, 57, 64],
  [35, 50, 54, 57],
  [43, 55, 59, 62],
  [45, 52, 57, 61],
  [38, 54, 57, 62],
  [42, 54, 57, 61],
  [43, 55, 59, 62],
  [45, 52, 57, 61],
];
const hz = (note: number) => 440 * 2 ** ((note - 69) / 12);
export type Cue =
  | "fireball"
  | "surge"
  | "ice"
  | "cave"
  | "spring"
  | "jump"
  | "duck"
  | "star"
  | "gold"
  | "roar"
  | "catch"
  | "save"
  | "bump"
  | "finish"
  | "cup"
  | "pick";

// Two rough vocal registers share a pitch contour. A slowly opening throat
// shapes the growl, and faster turbulent air rides over it as the fire peaks.
// Render once per context, with a soft onset and a bounded peak.
const roars = new WeakMap<BaseAudioContext, AudioBuffer>();
function dragonVoice(ctx: BaseAudioContext) {
  const cached = roars.get(ctx);
  if (cached) return cached;
  const rate = 24000;
  const buffer = ctx.createBuffer(1, Math.round(rate * 1.32), rate);
  const data = buffer.getChannelData(0);
  let phase = 0,
    rumble = 0,
    jitter = 0,
    breath = 0,
    body = 0,
    throat = 0,
    velocity = 0;
  const tau = Math.PI * 2;
  for (let i = 0; i < data.length; i++) {
    const t = i / rate;
    const open = Math.min(1, t / 0.18) * Math.max(0, 1 - (t - 0.18) / 1.14);
    const air = Math.random() * 2 - 1;
    jitter += 0.009 * (air - jitter);
    const pitch = 51 + 71 * open + 4 * Math.sin(31 * t) + jitter * 119;
    phase += (tau * pitch) / rate;
    rumble += (tau * (pitch * 0.493 + 3 * Math.sin(15 * t))) / rate;
    const growl =
      Math.sin(phase + 0.7 * Math.sin(rumble)) + 0.68 * Math.sin(rumble);
    const pulse =
      0.79 + 0.15 * Math.sin(tau * 27 * t) + 0.06 * Math.sin(tau * 41 * t);
    const rasp = Math.tanh(3.7 * growl + air * 0.87) * pulse;
    body += 0.065 * (rasp - body);
    breath += 0.21 * (air - breath);
    const f = (tau * (305 + 390 * open)) / rate;
    velocity += f * (rasp - throat - 0.26 * velocity);
    throat += f * velocity;
    const envelope =
      Math.min(1, t / 0.085) *
      Math.min(1, (data.length - i - 1) / (rate * 0.51));
    const value =
      0.48 * body +
      0.34 * throat +
      0.53 * breath * open +
      0.13 * Math.sin(rumble);
    data[i] = 0.119 * envelope * Math.tanh(value);
  }
  roars.set(ctx, buffer);
  return buffer;
}

// All voices have a finite stop.
export function instruments(ctx: BaseAudioContext, output: GainNode) {
  const wind = ctx.createBuffer(
    1,
    Math.ceil(ctx.sampleRate * 0.55),
    ctx.sampleRate,
  );
  const samples = wind.getChannelData(0);
  for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1;
  function voice(
    t: number,
    f: number,
    duration: number,
    level: number,
    attack = 0.012,
    end = f,
    type: OscillatorType = "sine",
  ) {
    const tone = ctx.createOscillator(),
      env = ctx.createGain();
    tone.type = type;
    tone.frequency.setValueAtTime(f, t);
    if (end !== f)
      tone.frequency.exponentialRampToValueAtTime(end, t + duration * 0.76);
    env.gain.setValueAtTime(0, t);
    env.gain.linearRampToValueAtTime(level, t + attack);
    env.gain.exponentialRampToValueAtTime(0.00001, t + duration);
    tone.connect(env).connect(output);
    tone.start(t);
    tone.stop(t + duration);
  }
  function air(
    t: number,
    duration: number,
    level: number,
    from: number,
    to: number,
  ) {
    const src = ctx.createBufferSource(),
      filter = ctx.createBiquadFilter(),
      env = ctx.createGain();
    src.buffer = wind;
    filter.type = "bandpass";
    filter.frequency.setValueAtTime(from, t);
    filter.frequency.exponentialRampToValueAtTime(to, t + duration);
    env.gain.setValueAtTime(0, t);
    env.gain.linearRampToValueAtTime(level, t + duration * 0.32);
    env.gain.linearRampToValueAtTime(0, t + duration);
    src.connect(filter).connect(env).connect(output);
    src.start(t);
    src.stop(t + duration);
  }
  function bell(t: number, note: number, level: number, length = 1) {
    voice(t, hz(note), length, level);
    voice(t, hz(note) * 2.007, length * 0.46, level * 0.2);
    voice(t, hz(note) * 3.01, length * 0.22, level * 0.07);
  }
  function beat(t: number, step: number, trail: number, eighth: number) {
    const bar = Math.floor(step / 8) % 8,
      i = step % 8;
    const [bass, ...chord] = chords[bar];
    const ice = trail === 2,
      falls = trail === 1;
    if (!i) {
      for (const n of chord)
        voice(t, hz(n), eighth * 11, 0.013, ice ? 0.58 : 0.28);
      voice(t, hz(bass), 1.28, 0.043, 0.024, hz(bass), "triangle");
    }
    if (i === 4 && !ice) voice(t, hz(bass + 7), 0.73, 0.028);
    if (!ice && (i === 0 || i === 5)) voice(t, 144, 0.28, 0.043, 0.009, 61);
    if (!ice && (i === 2 || i === 6)) air(t, 0.083, 0.023, 2600, 1350);
    if ((i % 2 && !ice) || (ice && (i === 2 || i === 6))) {
      const n = chord[[0, 1, 2, 1][i >> 1]] + (falls ? 12 : 0);
      bell(t, n, ice ? 0.012 : 0.016, falls ? 0.58 : 0.83);
    }
    const note = tunes[trail][bar][i];
    // Leave space on the second pass for a lower, answering phrase.
    const reply = step % 128 >= 64;
    if (note && !(reply && i > 4 && bar % 2)) {
      const n = note - (reply && bar % 2 === 0 ? 12 : 0);
      if (ice) bell(t, n, 0.03, 2.25);
      else {
        bell(t, n, 0.032, falls ? 0.96 : 0.69);
        voice(t, hz(n) * 0.998, 0.8, 0.012, 0.065, hz(n), "triangle");
        if (falls) bell(t + eighth * 1.5, n, 0.007, 0.69);
      }
    }
  }
  function cue(t: number, kind: Cue, dino = 0) {
    const base = [196, 330, 247, 165][dino];
    switch (kind) {
      case "pick":
        bell(t, [62, 69, 66, 57][dino], 0.058, 0.69);
        break;
      case "fireball":
        voice(t, 180, 0.4, 0.042, 0.025, 65, "triangle");
        air(t, 0.45, 0.071, 1300, 190);
        break;
      case "surge":
        air(t, 0.46, 0.055, 270, 1600);
        [62, 69, 74, 78].forEach((note, i) =>
          bell(t + i * 0.065, note, 0.034, 0.55),
        );
        break;
      case "ice":
        air(t, 0.25, 0.055, 460, 1900);
        bell(t + 0.06, 83, 0.036, 0.4);
        break;
      case "cave":
        bell(t, 57, 0.047, 1.1);
        bell(t + 0.16, 50, 0.04, 1.4);
        break;
      case "spring":
        voice(t, base, 0.5, 0.063, 0.043, base * 3, "triangle");
        bell(t + 0.18, 81, 0.035, 0.48);
        break;
      case "jump":
        voice(t, base, 0.36, 0.064, 0.034, base * 2.25, "triangle");
        air(t, 0.16, 0.024, 550, 1550);
        break;
      case "duck":
        voice(t, base * 1.7, 0.26, 0.054, 0.021, base * 0.65);
        break;
      case "star":
      case "gold":
        bell(t, 74, 0.061, 0.78);
        bell(t + 0.085, kind === "gold" ? 81 : 78, 0.042, 0.81);
        if (kind === "gold") bell(t + 0.17, 86, 0.028, 1.05);
        break;
      case "roar": {
        const roar = ctx.createBufferSource();
        roar.buffer = dragonVoice(ctx);
        roar.connect(output);
        roar.start(t);
        air(t + 0.08, 0.48, 0.065, 480, 1700);
        air(t + 0.42, 0.54, 0.074, 1500, 280);
        break;
      }
      case "catch":
        voice(t, 220, 0.57, 0.055, 0.049, 131);
        break;
      case "save":
        bell(t, 69, 0.05);
        bell(t + 0.11, 76, 0.044);
        break;
      case "bump":
        voice(t, 166, 0.23, 0.063, 0.009, 78, "triangle");
        break;
      case "finish":
      case "cup": {
        const cup = kind === "cup";
        const phrase = cup
          ? [62, 66, 69, 0, 71, 74, 0, 78, 76, 0, 74]
          : [62, 66, 69, 74];
        phrase.forEach((n, i) => {
          if (n)
            bell(t + i * 0.145, n, 0.056, i === phrase.length - 1 ? 1.9 : 0.89);
        });
        for (const n of [50, 57, 66])
          voice(t + (cup ? 1.45 : 0.435), hz(n), 1.86, 0.026, 0.11);
      }
    }
  }
  return { beat, cue };
}

export function dashAudio() {
  let music = true;
  try {
    music = localStorage.getItem("dash-music") !== "off";
  } catch {}
  let ctx: AudioContext | undefined, bus: GainNode | undefined;
  let band: ReturnType<typeof instruments> | undefined;
  let step = 0,
    next = 0,
    enabled = false;
  let previous: ReturnType<typeof snapshot> | undefined;
  let lastFinish = false,
    lastRoar = -1;
  // Retire a whole mix at once. A quick unmute cannot revive a scheduled note.
  function hush() {
    if (bus && ctx) {
      bus.gain.setTargetAtTime(0, ctx.currentTime, 0.008);
      const old = bus;
      setTimeout(() => old.disconnect(), 90);
    }
    bus = undefined;
    band = undefined;
    next = 0;
  }
  function unlock(on: boolean) {
    enabled = on;
    if (!on) {
      hush();
      return;
    }
    if (document.hidden || !window.AudioContext) return;
    try {
      ctx ??= new AudioContext();
      if (ctx.state !== "running") void ctx.resume().catch(() => {});
    } catch {
      /* A race must work even without audio output. */
    }
  }
  function mix() {
    if (!enabled || document.hidden || !ctx || ctx.state !== "running") return;
    if (!band) {
      bus = ctx.createGain();
      bus.connect(ctx.destination);
      band = instruments(ctx, bus);
    }
    return band;
  }
  function cue(kind: Cue, dino = 0) {
    const output = mix();
    if (output) output.cue(ctx!.currentTime, kind, dino);
  }
  function snapshot(c: Climb) {
    return {
      jump: !!c.jump,
      duck: !!c.duck,
      warning: danger(c),
      blocked: c.blocked,
      star: c.stars,
      shots: c.shots,
      boosts: c.boosts,
      tunnels: c.tunnels,
      attack: c.dragon,
      seconds: c.seconds,
      passed: c.passed,
    };
  }
  function start(c: Climb, resume: boolean) {
    hush();
    if (!resume) {
      step = 0;
      lastRoar = -1;
    }
    previous = snapshot(c);
    lastFinish = false;
  }
  function tick(c: Climb, trail: number) {
    const before = previous;
    const now = snapshot(c);
    previous = now;
    if (!before || document.hidden) return;
    if (c.done) {
      finish(false);
      return;
    }
    const output = mix();
    if (!output) return;
    // Only the local runner makes sounds. Drop old events on a replay correction.
    if (c.seconds >= before.seconds && c.seconds - before.seconds < 0.4) {
      if (now.shots > before.shots) cue(c.fiery ? "fireball" : "ice");
      if (now.boosts > before.boosts) cue("surge");
      if (now.tunnels > before.tunnels) cue("cave");
      if (now.jump && !before.jump) cue(c.spring ? "spring" : "jump", c.dino);
      if (now.duck && !before.duck) cue("duck", c.dino);
      if (now.blocked && !before.blocked) cue("bump");
      if (now.star > before.star && now.passed === before.passed + 1)
        cue(c.sweet ? "gold" : "star");
      if (
        now.warning &&
        !before.warning &&
        now.attack === before.attack &&
        now.attack > lastRoar
      ) {
        lastRoar = now.attack;
        cue("roar");
      }
      if (now.attack === before.attack + 1) cue(c.caught ? "catch" : "save");
    }
    if (!music) return;
    const eighth = 30 / [104, 114, 94][trail],
      time = ctx!.currentTime;
    if (next < time) next = time + 0.018;
    if (next < time + 0.2) {
      output.beat(next, step++, trail, eighth);
      next += eighth;
    }
  }
  function finish(cup: boolean) {
    if (lastFinish && !cup) return;
    lastFinish = true;
    hush();
    cue(cup ? "cup" : "finish");
  }
  return {
    unlock,
    hush,
    start,
    tick,
    finish,
    cue,
    get music() {
      return music;
    },
    toggleMusic() {
      music = !music;
      try {
        localStorage.setItem("dash-music", music ? "on" : "off");
      } catch {}
    },
    close() {
      hush();
      void ctx?.close().catch(() => {});
    },
  };
}
