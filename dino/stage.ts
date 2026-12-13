import { WebGLRenderer } from "three";

export const modelUrl = (item: { model: string }) =>
  "/models/" + item.model + ".glb";
type Frame = (renderer: WebGLRenderer, seconds: number) => void;
let renderer: WebGLRenderer | undefined;
let active: Frame | undefined;
let failed: (() => void) | undefined;
let last = 0;

function resize() {
  if (!renderer) return;
  const { clientWidth: w, clientHeight: h } = renderer.domElement;
  renderer.setPixelRatio(
    Math.min(1.35, devicePixelRatio, Math.sqrt(2400000 / Math.max(w * h, 1))),
  );
  renderer.setSize(Math.max(w, 1), Math.max(h, 1), false);
}
function draw(now: number) {
  if (!active || !renderer || document.hidden) return;
  const dt = Math.min(0.1, (now - last) / 1000);
  last = now;
  active(renderer, dt);
}
export function sideQuest(frame?: Frame, failure?: () => void) {
  active = frame;
  failed = failure;
  if (!renderer && active) {
    const canvas = document.querySelector<HTMLCanvasElement>("#world")!;
    try {
      renderer = new WebGLRenderer({
        canvas,
        antialias: true,
        powerPreference: "high-performance",
      });
    } catch {
      return false;
    }
    canvas.addEventListener("webglcontextlost", () => {
      renderer?.setAnimationLoop(null);
      failed?.();
    });
    new ResizeObserver(resize).observe(canvas);
    resize();
    renderer.setAnimationLoop(draw);
  }
  last = performance.now();
  return !!renderer;
}
