export * from "./rules.mjs";
import { aim, held, type newClimb, type score } from "./rules.mjs";
export type Climb = ReturnType<typeof newClimb>;
export type Score = ReturnType<typeof score>[number];
export type Entrant = {
  dino: number;
  jumps: number[];
  tunnels?: number[];
  shots?: number[];
  ready: boolean;
  left: boolean;
  wish?: number;
  away?: boolean;
  host?: boolean;
  leftAt?: number;
};

// One press belongs to one pickup. Recheck on the latest race snapshot so
// a delayed dive, a thaw or a rival's shot can't spend a different pickup.
export function powerInput() {
  let station = -1,
    until = 0,
    retryAt = 0;
  function clear() {
    station = -1;
    until = retryAt = 0;
  }
  function press(c: Climb, now: number) {
    if (c.done || !held(c)) return;
    if (station !== c.heldAt) clear();
    station = c.heldAt;
    until = now + 12000;
  }
  function tick(
    c: Climb,
    rivals: Climb[] | undefined,
    now: number,
    use: () => void,
  ) {
    if (c.done || station !== c.heldAt || now >= until) clear();
    // An optimistic shot can disappear when a late cave entry arrives.
    // Remember the original station while the server settles that shot.
    if (!held(c)) return "end";
    const target = aim(c, rivals);
    if (target === "end") clear();
    if (target === "end") return "end";
    if (station < 0) return "ready";
    if (target !== "wait" && now >= retryAt) {
      // Replays include pending moves immediately. Leave room for the
      // server's 500 ms input interval if an attempt was rejected.
      retryAt = now + 550;
      use();
    }
    return "queued";
  }
  return { clear, press, tick };
}
