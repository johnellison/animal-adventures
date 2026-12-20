// @ts-check
// Distances along the ridge are measured in metres.
export const finish = 440;
export const stationCount = 23;
export const stride = 6;
export const airtime = 1.38;
/** @param {number} t */
export const jumpHeight = (t) => Math.max(0, 8.4 * t * (1 - t));
// Taller rocks need a later takeoff. Spring caps reward an earlier launch.
/** @param {string} kind */
export const takeoff = (kind) =>
  kind === "spring"
    ? 6.2
    : kind === "rail"
      ? 5.85
      : kind === "crystal" || kind === "rock"
        ? 4.65
        : 5.4;
export const captureTime = 1.05;
export const timeout = 105000;

// Keep each rhythm section intact. Shuffle the other obstacles separately
// from their spacing so all racers see the same shapes, heights and cues.
/** @param {number} course */
export function trail(course) {
  let seed = course + 1;
  /** @param {number} n */
  const pick = (n) => {
    seed = (seed * 16807) % 2147483647;
    return seed % n;
  };
  const kinds = [
    "log",
    "rock",
    "spring",
    "crystal",
    "star",
    "log",
    "rock",
    "rail",
    "rail",
    "rail",
    "spring",
    "log",
    "crystal",
    "rock",
    "star",
    "spring",
    "crystal",
    "log",
    "rock",
    "spring",
    "rail",
    "rail",
    "rail",
  ];
  const rhythms = [7, 20];
  for (const [from, end] of [
    [1, 4],
    [4, 7],
    [10, 15],
    [15, 20],
  ]) {
    for (let i = end - 1; i > from; i--) {
      const j = from + pick(i - from + 1);
      [kinds[i], kinds[j]] = [kinds[j], kinds[i]];
    }
  }
  // Each slot has a collision height in log units. Rocks and spires are
  // higher than the low hurdles. A missed jump can always be retried.
  let logsSeen = 0;
  const stacks = kinds.map((kind) =>
    kind === "star"
      ? 0
      : kind === "rail"
        ? 2
        : kind === "rock"
          ? 3
          : kind === "crystal"
            ? 4
            : kind === "spring"
              ? 2
              : ++logsSeen,
  );
  const dives = [2 + pick(4), 10 + pick(3), 16 + pick(3)];
  const fast = rhythms.flatMap((i) => [i, i + 1]);
  const gaps = Array.from({ length: stationCount - 1 }, (_, i) =>
    dives.includes(i) ? 25 : fast.includes(i) ? 13 : 16,
  );
  const logs = [14 + pick(5)];
  let spare = finish - 12 - logs[0] - gaps.reduce((a, b) => a + b, 0);
  while (spare > 0) {
    const open = gaps.flatMap((length, i) =>
      length < 27 && !fast.includes(i) ? [i] : [],
    );
    const i = open[pick(open.length)];
    const add = Math.min(spare, 27 - gaps[i], 1 + pick(5));
    gaps[i] += add;
    spare -= add;
  }
  for (const gap of gaps) logs.push(logs[logs.length - 1] + gap);
  return { stacks, kinds, logs, attacks: dives.map((i) => logs[i] + 12) };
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
    streak: 0,
    bestStreak: 0,
    spring: false,
    rush: 0,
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
  c.spring =
    c.kinds[c.passed] === "spring" && c.logs[c.passed] - c.distance < 7;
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
    const mark = takeoff(c.kinds[c.passed]);
    c.sweet = Math.abs(gap - mark) <= 0.5 && !c.blocked;
    if (gap > mark + 0.5 && gap < 10.5 && !c.blocked) c.queued = true;
    else leap(c);
  }
}
/** @param {ReturnType<typeof newClimb>} c @param {number} duration */
export function advanceClimb(c, duration) {
  const rivalTime = c.expert ? 68.8 : 80;
  while (duration > 0 && !c.done) {
    const dt = c.blocked ? duration : Math.min(duration, 1 / 100);
    duration -= dt;
    c.seconds += dt;
    c.rival = Math.min(finish, (finish * c.seconds) / rivalTime);
    c.duck = Math.max(0, c.duck - dt);
    c.rush = Math.max(0, c.rush - dt);
    c.powerTime = Math.max(0, c.powerTime - dt);
    c.dodged = Math.max(0, c.dodged - dt);
    if (c.caught > 0) {
      c.caught = Math.max(0, c.caught - dt);
      continue;
    }
    c.jump = Math.max(0, c.jump - dt);
    c.boost = Math.max(0, c.boost - dt);
    if (c.blocked) continue;
    if (
      c.queued &&
      c.logs[c.passed] - c.distance <= takeoff(c.kinds[c.passed])
    ) {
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
        c.streak = 0;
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
        c.streak = 0;
        c.stumbled = true;
        leap(c);
      }
      const atLog = c.jump - (at - c.distance) / stride;
      if (
        jumpHeight(atLog / airtime) * (c.spring ? 1.5 : 1) <
        0.42 + (count - 1) * 0.33
      ) {
        c.streak = 0;
        c.stumbled = true;
        c.blocked = true;
        c.distance = at - 2.2;
        c.jump = 0;
        continue;
      }
    }
    if (c.distance >= at) {
      const clear = count > 0 && !c.stumbled;
      if (clear) {
        c.clean++;
        c.streak++;
        c.bestStreak = Math.max(c.bestStreak, c.streak);
      }
      c.stumbled = false;
      c.passed++;
      if (jumpHeight(c.jump / airtime) > 0.4) {
        c.stars++;
        if (c.sweet) c.precise++;
        c.boost = c.sweet ? 1.22 : 0.85;
        if (c.spring) c.boost += 0.4;
        if (clear && c.streak % 3 === 0) {
          c.boost += 0.66;
          c.rush = 1.2;
        }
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
        bestStreak: r.bestStreak,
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
