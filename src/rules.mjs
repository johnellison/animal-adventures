// @ts-check
// Distances along the ridge are measured in metres.
export const finish = 240;
export const stationCount = 12;
export const stride = 6;
export const airtime = 1.38;
/** @param {number} t */
export const jumpHeight = (t) => Math.max(0, 8.4 * t * (1 - t));
export const captureTime = 1.05;
export const timeout = 58000;

// One gentle first jump, then a reproducible mix of heights and open stars.
// Each attack sits in a wide gap between obstacles.
/** @param {number} course */
export function trail(course) {
  const stacks = [1, 2, 0, 3, 1, 4, 2, 0, 3, 2, 4, 1];
  let seed = course + 1;
  /** @param {number} n */
  const pick = (n) => {
    seed = (seed * 16807) % 2147483647;
    return seed % n;
  };
  for (let i = stacks.length - 1; i > 1; i--) {
    const j = 1 + pick(i);
    [stacks[i], stacks[j]] = [stacks[j], stacks[i]];
  }
  const first = [0, 1, 3, 4][course % 4];
  const second = [7, 8, 9][Math.floor(course / 4) % 3];
  // Reserve landing space and longer gaps around both dragon dives.
  // Distribute the remaining metres without moving the summit.
  /** @type {number[]} */
  const gaps = Array.from({ length: stationCount - 1 }, (_, i) =>
    i === first || i === second ? 22 : 13,
  );
  const logs = [14 + pick(5)];
  let spare = finish - 11 - logs[0] - gaps.reduce((a, b) => a + b, 0);
  while (spare > 0) {
    const open = gaps.flatMap((length, i) => (length < 28 ? [i] : []));
    const i = open[pick(open.length)];
    const add = Math.min(spare, 28 - gaps[i], 1 + pick(6));
    gaps[i] += add;
    spare -= add;
  }
  for (const gap of gaps) logs.push(logs[logs.length - 1] + gap);
  return { stacks, logs, attacks: [logs[first] + 12, logs[second] + 12] };
}
export function newClimb(
  expert = false,
  dino = 0,
  course = Math.floor(Math.random() * 1000000),
) {
  return {
    expert,
    dino,
    course,
    ...trail(course),
    distance: 0,
    rival: 0,
    seconds: 0,
    stars: 0,
    clean: 0,
    saves: 0,
    precise: 0,
    stumbled: false,
    queued: false,
    sweet: false,
    powers: false,
    shieldUsed: false,
    powerTime: 0,
    passed: 0,
    dragon: 0,
    caught: 0,
    duck: 0,
    dodged: 0,
    jump: 0,
    blocked: false,
    boost: 0,
    won: false,
    done: false,
  };
}

/** @param {ReturnType<typeof newClimb>} c */
export function leap(c) {
  if (c.done || c.jump || c.caught || c.duck) return;
  c.blocked = false;
  c.jump = airtime;
}
/** @param {ReturnType<typeof newClimb>} c */
export function danger(c) {
  return c.attacks[c.dragon] - c.distance <= 9 && !c.jump && !c.blocked;
}
// A tap on the approach winds up the jump. A tap on the gold stripe
// launches immediately and earns a slightly longer star boost.
/** @param {ReturnType<typeof newClimb>} c */
export function prompt(c) {
  const gap = c.logs[c.passed] - c.distance;
  return (
    !c.jump &&
    !c.duck &&
    !c.caught &&
    !c.queued &&
    (c.blocked || (gap < (c.expert ? 7.3 : 9.8) && gap > 0.65))
  );
}
/** @param {ReturnType<typeof newClimb>} c */
export function act(c) {
  if (c.jump || c.queued || c.duck || c.caught || c.done) return;
  if (danger(c)) c.duck = 3;
  else {
    const gap = c.logs[c.passed] - c.distance;
    c.sweet = gap >= 4.9 && gap <= 5.9 && !c.blocked;
    if (gap > 5.9 && gap < 10.5 && !c.blocked) c.queued = true;
    else leap(c);
  }
}
/** @param {ReturnType<typeof newClimb>} c @param {number} duration */
export function advanceClimb(c, duration) {
  const rivalTime = c.expert ? 40.5 : 44.4;
  while (duration > 0 && !c.done) {
    const dt = c.blocked ? duration : Math.min(duration, 1 / 100);
    duration -= dt;
    c.seconds += dt;
    c.rival = Math.min(finish, (finish * c.seconds) / rivalTime);
    c.duck = Math.max(0, c.duck - dt);
    c.powerTime = Math.max(0, c.powerTime - dt);
    c.dodged = Math.max(0, c.dodged - dt);
    if (c.caught > 0) {
      c.caught = Math.max(0, c.caught - dt);
      continue;
    }
    c.jump = Math.max(0, c.jump - dt);
    c.boost = Math.max(0, c.boost - dt);
    if (c.blocked) continue;
    if (c.queued && c.logs[c.passed] - c.distance <= 5.35) {
      c.queued = false;
      leap(c);
    }
    const before = c.distance;
    c.distance += dt * stride * (c.boost ? 1.22 : 1);
    if (c.distance >= c.attacks[c.dragon]) {
      c.dragon++;
      if (c.duck) {
        c.saves++;
        c.duck = 0.1;
        c.dodged = 0.56;
      } else {
        c.caught = captureTime;
        c.jump = 0;
      }
    }
    // Stop at the nose of the dinosaur. Even a standing jump from
    // here clears four logs. Never remove a pile when another racer hits it.
    const at = c.logs[c.passed],
      count = c.stacks[c.passed];
    if (count && before < at - 2.2 && c.distance >= at - 2.2) {
      if (!c.jump && c.powers && c.dino === 2 && !c.shieldUsed) {
        c.shieldUsed = true;
        c.powerTime = 1.2;
        c.stumbled = true;
        leap(c);
      }
      const atLog = c.jump - (at - c.distance) / stride;
      if (jumpHeight(atLog / airtime) < 0.42 + (count - 1) * 0.33) {
        c.stumbled = true;
        c.blocked = true;
        c.distance = at - 2.2;
        c.jump = 0;
        continue;
      }
    }
    if (c.distance >= at) {
      if (count && !c.stumbled) c.clean++;
      c.stumbled = false;
      c.passed++;
      if (jumpHeight(c.jump / airtime) > 0.4) {
        c.stars++;
        if (c.sweet) c.precise++;
        c.boost = c.sweet ? 1.22 : 0.85;
        if (
          c.powers &&
          ((c.dino === 0 && count >= 3) || (c.dino === 1 && c.sweet))
        ) {
          c.boost += 0.34;
          c.powerTime = 0.88;
        }
      }
    }
    if (c.distance >= finish) {
      c.distance = finish;
      c.won = c.seconds < rivalTime;
      c.done = true;
    }
  }
}
// Replay only from the last input. A late or corrected input invalidates
// that racer's checkpoint, never the other lanes. Cache one state per seat.
export function raceReplay() {
  /** @type {Map<number,{key:string,at:number,runner:ReturnType<typeof newClimb>}>} */
  const checkpoints = new Map();
  /** @param {import("./climb").Entrant[]} players @param {number} ms @param {number} course */
  return (players, ms, course) => {
    return players.map((p) => {
      const now = Math.min(ms, timeout, p.leftAt ?? Infinity);
      const jumps = p.jumps.filter((at) => at <= now);
      const key = course + ":" + jumps.join(",");
      let point = checkpoints.get(p.dino);
      if (!point || point.key !== key) {
        const runner = newClimb(false, p.dino, course);
        let prev = 0;
        for (const at of jumps) {
          advanceClimb(runner, (at - prev) / 1000);
          act(runner);
          prev = at;
        }
        point = { key, at: prev, runner };
        checkpoints.set(p.dino, point);
      }
      const current = { ...point.runner };
      advanceClimb(current, (now - point.at) / 1000);
      return current;
    });
  };
}
export const standings = raceReplay();

// Round only the final replay. Tied tenths share a place and its points.
/** @param {import("./climb").Entrant[]} players @param {number} course */
export function score(players, course) {
  const runners = raceReplay()(players, timeout, course);
  return runners
    .map((r) => {
      const ticks = Math.round(r.seconds * 10);
      const place = r.done
        ? 1 +
          runners.filter((o) => o.done && Math.round(o.seconds * 10) < ticks)
            .length
        : 0;
      return {
        dino: r.dino,
        place,
        ticks,
        stars: r.stars,
        clean: r.clean,
        saves: r.saves,
        precise: r.precise,
        progress: Math.floor((100 * r.distance) / finish),
        points: place ? 4 - place : 0,
      };
    })
    .sort(
      (a, b) =>
        (a.place || 4) - (b.place || 4) ||
        b.progress - a.progress ||
        a.dino - b.dino,
    );
}

/** @param {ReturnType<typeof score>[]} rounds */
export function cupTable(rounds) {
  /** @type {Map<number, {dino:number,points:number,stars:number,clean:number,saves:number,precise:number}>} */
  const byDino = new Map();
  for (const rows of rounds)
    for (const row of rows) {
      const total = byDino.get(row.dino) ?? {
        dino: row.dino,
        points: 0,
        stars: 0,
        clean: 0,
        saves: 0,
        precise: 0,
      };
      for (const key of /** @type {const} */ ([
        "points",
        "stars",
        "clean",
        "saves",
        "precise",
      ]))
        total[key] += row[key];
      byDino.set(row.dino, total);
    }
  return [...byDino.values()].sort(
    (a, b) => b.points - a.points || a.dino - b.dino,
  );
}
