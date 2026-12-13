// Audio is opt-in per recording. The only instrument cue is the discovery chord.
let ctx: AudioContext | undefined;
let volume: GainNode;
let player: HTMLAudioElement | undefined;
export let sound = true;
try {
  sound = localStorage.getItem("wild-atlas-mute") !== "yes";
} catch {}
export function stop() {
  if (player) {
    player.pause();
    player = undefined;
  }
}
export function toggle() {
  sound = !sound;
  if (!sound) stop();
  if (volume) volume.gain.value = sound ? 0.44 : 0;
  try {
    localStorage.setItem("wild-atlas-mute", sound ? "no" : "yes");
  } catch {}
}
export async function recording(
  src: string,
  loop: boolean,
  ended: (failed: boolean) => void,
) {
  stop();
  if (!sound) return;
  const a = new Audio(src);
  player = a;
  a.loop = loop;
  a.volume = 0.72;
  function finish(failed: boolean) {
    if (player === a) {
      player = undefined;
      ended(failed);
    }
  }
  a.onended = () => finish(false);
  a.onerror = () => finish(true);
  try {
    await a.play();
  } catch {
    finish(true);
  }
}
export function success() {
  if (!sound || !window.AudioContext) return;
  try {
    if (!ctx) {
      ctx = new AudioContext();
      volume = ctx.createGain();
      volume.connect(ctx.destination);
    }
    const c = ctx;
    if (c.state === "suspended") void c.resume().catch(() => {});
    volume.gain.value = 0.44;
    [392, 494, 587, 784, 988].forEach((n, i) => {
      const o = c.createOscillator(),
        v = c.createGain(),
        t = c.currentTime + i * 0.108;
      o.type = "triangle";
      o.frequency.value = n;
      v.gain.setValueAtTime(0, t);
      v.gain.linearRampToValueAtTime(0.14, t + 0.136);
      v.gain.exponentialRampToValueAtTime(0.0001, t + 0.8);
      o.connect(v).connect(volume);
      o.start(t);
      o.stop(t + 0.8);
    });
  } catch {
    /* Audio can be unavailable on older devices. */
  }
}
