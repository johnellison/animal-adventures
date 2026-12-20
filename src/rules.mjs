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
    sweetAt: -1,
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
    shelter: true,
    caveEnd: 0,
    tunnels: 0,
    ice: false,
    items: true,
    rapid: true,
    heldAt: -1,
    item: "",
    surge: 0,
    boosts: 0,
    fiery: false,
    burning: false,
    scorch: 0,
    evaded: 0,
    pipScorch: 0,
    shots: 0,
    frozen: 0,
    immune: 0,
    incoming: 0,
    flight: 0,
    target: -1,
    pipDelay: 0,
    pipFrozen: 0,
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
  return (
    !underground(c) &&
    c.attacks[c.dragon] - c.distance <= 9 &&
    !c.jump &&
    !c.blocked
  );
}
// A blue star can be banked until a rival is in range. Extra pickups
// still count toward the ordinary star score, with no ammo stacking.
export const iceStations = [1, 6, 10, 15, 19];
// Each track has one shared pickup sequence. Catching a star always
// scores, but it never overwrites an item the player is saving.
export const boostStations = [3, 8, 13, 17, 21];
export const fireStations = [5, 11, 16, 20];
/** @param {ReturnType<typeof newClimb>} c */
export function held(c) {
  return c.ice ? "ice" : c.item;
}
/** @param {ReturnType<typeof newClimb>} c @param {number} index */
export function pickup(c, index) {
  if (iceStations.includes(index)) return "ice";
  if (c.items && boostStations.includes(index)) return "boost";
  if (c.items && fireStations.includes(index)) return "fire";
  return "";
}
export const flightTime = 1.05;
const freezeTime = 0.85;
const scorchTime = 1.8;
/** @param {ReturnType<typeof newClimb>} c */
export function underground(c) {
  return c.distance < c.caveEnd;
}
/** @param {ReturnType<typeof newClimb>} c */
export function caveOpen(c) {
  const gap = c.attacks[c.dragon] - c.distance;
  return (
    !underground(c) &&
    !c.done &&
    !c.caught &&
    c.dragon !== 1 &&
    gap <= 30 &&
    gap > 1
  );
}
/** @param {ReturnType<typeof newClimb>} a @param {ReturnType<typeof newClimb>} b */
export function sameRoute(a, b) {
  return (
    !a.shelter ||
    (underground(a)
      ? underground(b) && a.caveEnd === b.caveEnd
      : !underground(b))
  );
}
/** @param {ReturnType<typeof newClimb>} c
 * @param {ReturnType<typeof newClimb>[]} [racers] */
export function dive(c, racers = []) {
  if (!caveOpen(c)) return;
  c.caveEnd = c.attacks[c.dragon] + 31;
  if (c.shelter) {
    // Diving breaks an ice lock in either direction, including shots
    // still in the air. Both halves are stored in the shared replay.
    for (const r of racers) {
      if (r.flight && r.target === c.dino) r.flight = 0;
      if (c.flight && c.target === r.dino) r.incoming = 0;
    }
    c.incoming = c.flight = c.frozen = 0;
  }
  c.tunnels++;
  c.duck = 0;
}
/** @param {ReturnType<typeof newClimb>} c
 * @param {ReturnType<typeof newClimb>[]} [rivals] */
export function aim(c, rivals) {
  const power = held(c);
  if (!power || c.done) return "end";
  if (c.frozen || c.flight || c.caught) return "wait";
  if (power === "boost") return "boost";
  if (!rivals) {
    if (c.rival >= finish - 9) return "end";
    return underground(c) ? "wait" : "pip";
  }
  // Prefer the closest runner in front. A leader can fire back.
  // Stable ties make the choice independent of host and lane ordering.
  const rank = (/** @type {ReturnType<typeof newClimb>} */ r) =>
    Math.abs(r.distance - c.distance) +
    (r.distance < c.distance ? finish + 1 : 0);
  // Allow for a rival starting a super boost during flight.
  const exitMargin = stride * (c.items ? 1.7 : 1.22) * flightTime;

  const racing = rivals.filter(
    (r) =>
      r.dino !== c.dino &&
      !r.done &&
      r.distance < finish - Math.max(9, exitMargin),
  );
  if (!racing.length) return "end";
  return (
    racing
      .filter(
        (r) =>
          sameRoute(c, r) &&
          (!c.shelter ||
            !underground(c) ||
            c.caveEnd - Math.max(c.distance, r.distance) > exitMargin) &&
          !r.immune &&
          !r.incoming,
      )
      .sort((a, b) => rank(a) - rank(b) || a.dino - b.dino)[0] ?? "wait"
  );
}
/** @param {ReturnType<typeof newClimb>} c
 * @param {ReturnType<typeof newClimb>[]} [rivals] */
export function fire(c, rivals) {
  const victim = aim(c, rivals);
  if (victim === "end" || victim === "wait") return;
  const power = held(c);
  if (victim === "boost") {
    c.item = "";
    c.surge = 2.6;
    c.boosts++;
    c.scorch = 0;
    if (c.blocked) {
      c.sweet = false;
      c.sweetAt = -1;
      leap(c);
    }
    return;
  }
  if (victim === "pip") c.target = 4;
  else {
    victim.incoming = flightTime;
    victim.burning = power === "fire";
    c.target = victim.dino;
  }
  c.fiery = power === "fire";
  c.item = "";
  c.ice = false;
  c.shots++;
  c.flight = flightTime;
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
    c.sweetAt = c.sweet ? c.passed : -1;
    if (gap > mark + 0.5 && gap < 10.5 && !c.blocked) c.queued = true;
    else leap(c);
  }
}
/** @param {ReturnType<typeof newClimb>} c @param {number} duration */
export function advanceClimb(c, duration) {
  const rivalTime = c.expert ? 68.8 : 80;
  while (duration > 0 && !c.done) {
    const dt =
      c.blocked &&
      !c.incoming &&
      !c.frozen &&
      !c.flight &&
      !c.pipFrozen &&
      !c.pipScorch
        ? duration
        : Math.min(duration, 1 / 100);
    duration -= dt;
    c.seconds += dt;
    if (c.flight) {
      c.flight = Math.max(0, c.flight - dt);
      if (!c.flight && c.target === 4) {
        if (c.fiery) c.pipScorch = scorchTime;
        else c.pipFrozen = freezeTime;
      }
    }
    if (c.pipScorch) {
      c.pipDelay += 0.6 * Math.min(dt, c.pipScorch);
      c.pipScorch = Math.max(0, c.pipScorch - dt);
    }
    c.scorch = Math.max(0, c.scorch - dt);
    c.evaded = Math.max(0, c.evaded - dt);
    if (c.pipFrozen) {
      c.pipDelay += Math.min(c.pipFrozen, dt);
      c.pipFrozen = Math.max(0, c.pipFrozen - dt);
    }
    c.rival = Math.min(finish, (finish * (c.seconds - c.pipDelay)) / rivalTime);
    c.immune = Math.max(0, c.immune - dt);
    if (c.incoming) {
      c.incoming = Math.max(0, c.incoming - dt);
      if (!c.incoming) {
        if (c.burning) {
          if (jumpHeight(c.jump / airtime) > 0.4 || c.surge) c.evaded = 0.88;
          else c.scorch = c.rapid ? scorchTime : 1.4;
        } else c.frozen = freezeTime;
        // Preserve replays for races started before the shield was retired.
        if (!c.rapid) c.immune = 5;
      }
    }
    // Preserve the jump arc and queued controls while the clock runs.
    if (c.frozen) {
      c.frozen = Math.max(0, c.frozen - dt);
      continue;
    }
    c.duck = Math.max(0, c.duck - dt);
    c.rush = Math.max(0, c.rush - dt);
    c.powerTime = Math.max(0, c.powerTime - dt);
    c.dodged = Math.max(0, c.dodged - dt);
    if (c.caught > 0) {
      c.caught = Math.max(0, c.caught - dt);
      continue;
    }
    c.surge = Math.max(0, c.surge - dt);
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
    // The boost handles the next takeoff for a young racer. Fire slows
    // ground speed only so it cannot spoil a jump already in progress.
    const ahead = c.logs[c.passed] - c.distance;
    if (c.surge && !c.jump && !c.duck && ahead > 0 && ahead <= 6.45) {
      c.queued = false;
      c.sweet = false;
      c.sweetAt = -1;
      leap(c);
    }
    const before = c.distance;
    const speed = c.surge
      ? 1.7
      : c.scorch && !c.jump
        ? c.rapid
          ? 0.4
          : 0.72
        : c.boost
          ? 1.22
          : 1;
    c.distance += dt * stride * speed;
    if (c.distance >= c.attacks[c.dragon]) {
      c.dragon++;
      if (underground(c)) {
        c.saves++;
        c.dodged = 0.7;
      } else if (c.duck) {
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
        !c.surge &&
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
      // A boost can collect a second star without another button press.
      // Only the station where the racer timed the jump can earn gold.
      if (c.items && c.sweetAt !== c.passed) c.sweet = false;
      c.passed++;
      if (c.surge || jumpHeight(c.jump / airtime) > 0.4) {
        c.stars++;
        const power = pickup(c, c.passed - 1);
        if (power && !held(c)) {
          c.heldAt = c.passed - 1;
          if (power === "ice") c.ice = true;
          else c.item = power;
        }
        if (c.sweet) c.precise++;
        c.boost = c.sweet ? 1.22 : 0.85;
        if (c.spring) c.boost += 0.4;
        if (clear && c.streak % 3 === 0) {
          c.boost += 0.66;
          c.rush = 1.2;
        }
        if (
          c.powers &&
          ((c.dino === 0 && count >= 3) ||
            (c.dino === 1 && c.sweet) ||
            (c.dino === 3 && c.streak > 0 && c.streak % 3 === 0))
        ) {
          c.boost += 0.34;
          c.powerTime = 0.88;
        }
      }
    }
    if (c.distance >= finish) {
      c.distance = finish;
      c.won = c.rival < finish;
      c.done = true;
    }
  }
}
// A shot links racers. Replay in input order and checkpoint the entire group.
// Update just the acting runner until a shot needs everyone's position.
export function raceReplay() {
  let key = "";
  /** @type {ReturnType<typeof newClimb>[]} */
  let racers = [];
  /** @type {number[]} */
  let clocks = [];
  /** @param {import("./climb").Entrant[]} players @param {number} ms @param {number} course @param {boolean} [shelter] @param {boolean} [items] @param {boolean} [rapid] */
  return (
    players,
    ms,
    course,
    shelter = true,
    items = shelter,
    rapid = items,
  ) => {
    const now = Math.min(ms, timeout);
    const limits = players.map((p) => Math.min(now, p.leftAt ?? Infinity));
    const events = players.flatMap((p, index) =>
      [p.tunnels ?? [], p.jumps, p.shots ?? []].flatMap((times, type) =>
        times
          .filter((at) => at <= limits[index])
          .map((at) => ({ at, index, type })),
      ),
    );
    const signature = JSON.stringify([
      shelter,
      items,
      rapid,
      course,
      players.map((p) => [p.dino, p.leftAt]),
      events,
    ]);
    if (key !== signature) {
      key = signature;
      racers = players.map((p) => ({
        ...newClimb(false, p.dino, course),
        shelter,
        items,
        rapid,
      }));
      clocks = players.map(() => 0);
      events.sort(
        (a, b) =>
          a.at - b.at ||
          a.type - b.type ||
          players[a.index].dino - players[b.index].dino,
      );
      for (const { at, index, type } of events) {
        for (let i = 0; i < racers.length; i++) {
          if (i !== index && type !== 2 && !(shelter && type === 0)) continue;
          const until = Math.min(at, limits[i]);
          advanceClimb(racers[i], (until - clocks[i]) / 1000);
          clocks[i] = until;
        }
        const c = racers[index];
        if (type === 0) dive(c, racers);
        else if (type === 1) act(c);
        else
          fire(
            c,
            racers.filter((_, i) => (players[i].leftAt ?? Infinity) > at),
          );
      }
    }
    return racers.map((r, i) => {
      const current = { ...r };
      advanceClimb(current, (limits[i] - clocks[i]) / 1000);
      return current;
    });
  };
}
export const standings = raceReplay();

// Round only the final replay. Tied tenths share a place and its points.
/** @param {import("./climb").Entrant[]} players @param {number} course @param {boolean} [shelter] @param {boolean} [items] @param {boolean} [rapid] */
export function score(
  players,
  course,
  shelter = true,
  items = shelter,
  rapid = items,
) {
  const runners = raceReplay()(players, timeout, course, shelter, items, rapid);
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
