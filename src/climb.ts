export * from "./rules.mjs";
import type { newClimb, score } from "./rules.mjs";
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
