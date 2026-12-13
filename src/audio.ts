// All cues are synthesized locally. No microphone or remote sound requests.
let ctx: AudioContext | undefined;
let volume: GainNode, bed: AudioBufferSourceNode | undefined;
export let sound = true;
let biome = -1;
function start() {
  if (!ctx) {
    if (!window.AudioContext) return;
    try {
      ctx = new AudioContext();
    } catch {
      sound = false;
      return;
    }
    volume = ctx.createGain();
    volume.connect(ctx.destination);
  }
  if (ctx.state === "suspended") void ctx.resume().catch(() => {});
  volume.gain.value = sound ? 0.44 : 0;
}
export function toggle() {
  sound = !sound;
  start();
  ambient(biome);
  chime();
}
function tone(
  a: number,
  b: number,
  t: number,
  d: number,
  g = 0.13,
  type: OscillatorType = "sine",
) {
  if (!ctx || !sound) return;
  let o = ctx.createOscillator(),
    v = ctx.createGain(),
    at = ctx.currentTime + t;
  o.type = type;
  o.frequency.setValueAtTime(a, at);
  o.frequency.exponentialRampToValueAtTime(b, at + d);
  v.gain.setValueAtTime(0, at);
  v.gain.linearRampToValueAtTime(g, at + d * 0.17);
  v.gain.exponentialRampToValueAtTime(0.0001, at + d);
  o.connect(v).connect(volume);
  o.start(at);
  o.stop(at + d);
}
export function chime(big = false) {
  start();
  (big ? [392, 494, 587, 784, 988] : [520, 740]).forEach((n, i) =>
    tone(n, n, i * 0.108, big ? 0.8 : 0.22, 0.14, "triangle"),
  );
}
export function ambient(i: number) {
  biome = i;
  bed?.stop();
  bed = undefined;
  if (!sound || i < 0 || !ctx) return;
  const buffer = ctx.createBuffer(1, ctx.sampleRate * 3, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let j = 0; j < data.length; j++)
    data[j] =
      (Math.random() - 0.5) *
      (0.24 + 0.08 * Math.sin((j / data.length) * 2 * Math.PI));
  bed = ctx.createBufferSource();
  bed.buffer = buffer;
  bed.loop = true;
  const f = ctx.createBiquadFilter();
  f.type = "lowpass";
  f.frequency.value = [550, 820, 300, 1350, 500][i];
  bed.connect(f).connect(volume);
  bed.start();
}
export function listen(i: number) {
  start();
  if (i === 0) {
    for (const t of [0, 1.15]) {
      tone(240 - t * 48, 500 - t * 48, t, 0.65, 0.2, "triangle");
      tone(490 - t * 48, 350 - t * 48, t + 0.28, 1.55, 0.25, "triangle");
    }
  }
  if (i === 1 || i === 3)
    for (let k = 0; k < 14; k++)
      tone(
        240 + Math.random() * 420,
        880 + Math.random() * 400,
        k * 0.12,
        0.16,
        0.1,
      );
  if (i === 2)
    for (let k = 0; k < 40; k++)
      tone(
        2000 + Math.random() * 1200,
        790,
        k * 0.036,
        0.045,
        0.08,
        "sawtooth",
      );
  if (i === 4)
    for (let k = 0; k < 4; k++) tone(155, 40, k * 0.56, 0.44, 0.45, "triangle");
}
