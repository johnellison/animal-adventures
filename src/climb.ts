// Positions along the ridge are in metres. Use small time steps so a dropped
// frame can't move a runner past a log without testing the jump.
export const finish = 240;
export const logs = [16, 36, 58, 74, 96, 119, 136, 153, 176, 195, 214, 230];
export const stride = 6;
export const airtime = 1.18;
export const jumpHeight = (t: number) => Math.max(0, 8.4 * t * (1 - t));
export function newClimb(expert = false) {
  return {
    expert,
    distance: 0,
    rival: 0,
    seconds: 0,
    stars: 0,
    passed: 0,
    missed: new Set<number>(),
    jump: 0,
    stumble: 0,
    boost: 0,
    won: false,
    done: false,
  };
}
export type Climb = ReturnType<typeof newClimb>;
export function leap(c: Climb) {
  if (!c.done && !c.jump && c.stumble < 0.6) c.jump = airtime;
}
export function advanceClimb(c: Climb, duration: number) {
  // The quicker opponent gives just enough time for two misses.
  const rivalTime = c.expert ? 40.5 : 44.4;
  while (duration > 0 && !c.done) {
    const dt = Math.min(duration, 1 / 100);
    duration -= dt;
    c.seconds += dt;
    c.rival = Math.min(finish, (finish * c.seconds) / rivalTime);
    c.jump = Math.max(0, c.jump - dt);
    c.stumble = Math.max(0, c.stumble - dt);
    c.boost = Math.max(0, c.boost - dt);
    c.distance += dt * stride * (c.stumble ? 0.25 : c.boost ? 1.22 : 1);
    if (c.distance >= logs[c.passed]) {
      c.passed++;
      if (jumpHeight(c.jump / airtime) > 0.52) {
        c.stars++;
        c.boost = 0.85;
      } else {
        c.missed.add(c.passed - 1);
        c.stumble = 1.16;
      }
    }
    if (c.distance >= finish) {
      c.distance = finish;
      c.won = c.seconds < rivalTime;
      c.done = true;
    }
  }
}
