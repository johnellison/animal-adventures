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
    until = 0;
  function clear() {
    station = -1;
    until = 0;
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
    use: () => boolean,
  ) {
    const target = aim(c, rivals);
    if (target === "end" || station !== c.heldAt || now >= until) clear();
    if (target === "end") return "end";
    if (station < 0) return "ready";
    // A local throttle may defer dispatch. After dispatch only transport
    // retries of the original timestamp are safe, even if prediction rolls back.
    if (target !== "wait" && use()) clear();
    return "queued";
  }
  return { clear, press, tick };
}
