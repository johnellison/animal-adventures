import { test, expect } from "@playwright/test";
import {
  newClimb,
  caveOpen,
  dive,
  underground,
  fire,
  held,
  powerInput,
  pickup,
  iceStations,
  flightTime,
  raceReplay,
  advanceClimb,
  leap,
  act,
  danger,
  finish,
  stationCount,
  timeout,
  takeoff,
  standings,
  trail,
} from "../src/climb";

test("every lane shares a shuffled trail with room for three dives", () => {
  const layouts = new Set<string>();
  for (let seed = 0; seed < 120; seed++) {
    const { logs, attacks, stacks, kinds } = trail(seed);
    layouts.add(logs.join());
    expect(finish).toBe(440);
    expect(logs).toHaveLength(23);
    expect(logs.at(-1)).toBe(428);
    expect(attacks).toHaveLength(3);
    expect(new Set(kinds)).toEqual(
      new Set(["log", "spring", "rail", "rock", "crystal", "star"]),
    );
    for (const i of [7, 20]) {
      expect(kinds.slice(i, i + 3)).toEqual(["rail", "rail", "rail"]);
      expect(logs[i + 2] - logs[i]).toBe(26);
    }
    expect(new Set(stacks)).toEqual(new Set([0, 1, 2, 3, 4]));
    expect(
      new Set(logs.slice(1).map((at, i) => at - logs[i])).size,
    ).toBeGreaterThan(1);
    expect(logs.every((x, i) => !i || x - logs[i - 1] >= 13)).toBe(true);
    expect(
      attacks.every((at) => logs.every((x) => Math.abs(at - x) >= 10)),
    ).toBe(true);
    const racers = standings(
      [0, 1, 2].map((dino) => ({ dino, jumps: [], left: false, ready: true })),
      30000,
      seed,
    );
    expect(
      racers.every(
        (r) =>
          r.blocked &&
          r.distance === logs[0] - 2.2 &&
          r.logs.join() === logs.join(),
      ),
    ).toBe(true);
  }
  expect(layouts.size).toBeGreaterThan(110);
});

test("standing jumps clear every stack, empty stretches never stop the runner", () => {
  const c = newClimb(false, 1, 12);
  for (let i = 0; i < stationCount - 2; i++) {
    advanceClimb(c, 12);
    expect(c.blocked).toBe(true);
    expect(c.stacks[c.passed]).toBeGreaterThan(0);
    const x = c.distance;
    advanceClimb(c, 1);
    expect(c.distance).toBe(x);
    act(c);
    advanceClimb(c, 0.6);
    expect(c.distance).toBeGreaterThan(x);
  }
  advanceClimb(c, 10);
  expect(c.done).toBe(true);
  expect(c.won).toBe(false);
  expect(c.stars).toBe(stationCount - 2);
  expect(c.bestStreak).toBe(0);
});

test("ducking saves three capture delays and jump timing survives replay", () => {
  function race(seed: number, dodge: boolean, step: number) {
    const c = newClimb(true, 0, seed),
      jumps: number[] = [];
    let caught = false;
    for (let ms = 0; ms < timeout && !c.done; ms += step) {
      if (
        !c.caught &&
        !c.jump &&
        !c.duck &&
        ((danger(c) && dodge) || c.logs[c.passed] - c.distance < 4.5)
      ) {
        act(c);
        jumps.push(ms);
      }
      advanceClimb(c, step / 1000);
      if (c.caught) caught = true;
    }
    expect(caught).toBe(!dodge);
    expect(c.distance).toBe(finish);
    expect(c.stars).toBe(stationCount);
    expect(c.dragon).toBe(3);
    const [result] = standings(
      [{ dino: 0, jumps, ready: true, left: false }],
      timeout,
      seed,
    );
    expect(result.seconds).toBeCloseTo(c.seconds, 1);
    expect(result.stars).toBe(stationCount);
    const end = { ...c };
    leap(c);
    advanceClimb(c, 1);
    expect(c).toEqual(end);
    return c.seconds;
  }
  for (let seed = 0; seed < 12; seed++) {
    const perfect = race(seed, true, 50);
    expect(race(seed, false, 50)).toBeGreaterThan(perfect + 3);
    expect(race(seed, true, 16)).toBeCloseTo(perfect, 1);
  }
});

test("select, jump, pause and return to the globe", async ({
  page,
  browserName,
}) => {
  await page.addInitScript(() =>
    localStorage.setItem("wild-atlas-mute", "yes"),
  );
  await page.goto("/");
  await page.getByRole("button", { name: "Dino Dash" }).click();
  const button = (name: string) =>
    page.getByRole("button", { name, exact: true });
  if (browserName === "webkit" && (await page.locator("#world").isHidden())) {
    await button("Back to the globe").click();
    await expect(button("Dino Dash")).toBeVisible();
    return;
  }
  await button("Next dinosaur").click();
  await expect(page.locator(".dash-picker")).toContainText("Velociraptor");
  await button("Easy").click();
  await expect(button("Expert")).toHaveAttribute("aria-pressed", "true");
  await button("Start race").click({ timeout: 15000 });
  await page.keyboard.press("Space");
  await expect(page.locator(".height")).not.toHaveText("0%", {
    timeout: 12000,
  });
  await button("Pause race").click();
  await expect(page.locator(".dash-sheet")).toContainText("Race paused");
  await button("Resume race").click();
  await button("Jump").click();
  await button("Expedition room").click();
  await expect(button("Dino Dash")).toBeVisible();
  await expect(button("Start expedition")).toBeVisible();
});

test("an early press winds up once, a golden jump rewards timing and a missed jump can recover", async () => {
  const { prompt, score } = await import("../src/climb");
  const c = newClimb(false, 0, 13);
  c.distance = c.logs[0] - 9.7;
  expect(prompt(c)).toBeTruthy();
  act(c);
  act(c);
  expect(c.queued).toBe(true);
  expect(prompt(c)).toBe(false);
  advanceClimb(c, 1.8);
  expect(c.clean).toBe(1);
  expect(c.stars).toBe(1);
  const expert = newClimb(true, 1, 13);
  expert.distance = expert.logs[0] - 9.7;
  expect(prompt(expert)).toBe(false);
  expert.distance = expert.logs[0] - 5.4;
  act(expert);
  advanceClimb(expert, 1);
  expect(expert.precise).toBe(1);
  expect(expert.boost).toBeGreaterThan(1);
  const entrants = [0, 1, 2].map((dino) => ({
    dino,
    ready: true,
    left: false,
    jumps: Array.from({ length: 65 }, (_, i) => 1000 + 1500 * i),
  }));
  const equal = score(entrants, 13);
  expect(equal.every((r) => r.place === 1 && r.points === 3)).toBe(true);
});

test("spring launches, late rock stripes and clean trios change the race", () => {
  const run = newClimb(false, 0, 91);
  let spring = false,
    turbo = false;
  for (let t = 0; t < timeout && !run.done; t += 20) {
    const kind = run.kinds[run.passed];
    const gap = run.logs[run.passed] - run.distance;
    if (danger(run) || gap <= takeoff(kind)) {
      act(run);
      if (run.jump && kind === "spring") spring = run.spring;
    }
    advanceClimb(run, 0.02);
    turbo ||= run.rush > 0 && run.boost > 1.5;
  }
  expect(takeoff("spring")).toBeGreaterThan(takeoff("rock"));
  expect(spring && turbo).toBeTruthy();
  expect(run.bestStreak).toBe(21);
  expect(run.precise).toBe(stationCount);
  expect(run.saves).toBe(3);
  expect(run.seconds).toBeGreaterThan(63);
  expect(run.seconds).toBeLessThan(70);
});

test("older races preserve the original ice shield after a caught blue star", () => {
  const c = newClimb(false, 3, 81),
    r = newClimb(false, 0, 81);
  r.rapid = c.rapid = false;
  fire(c, [r]);
  expect(c.shots).toBe(0);
  for (let i = 0; i < 800 && !c.ice; i++) {
    if (c.logs[c.passed] - c.distance <= takeoff(c.kinds[c.passed])) act(c);
    advanceClimb(c, 0.02);
  }
  expect(c.passed).toBe(iceStations[0] + 1);
  expect(c.ice).toBe(true);
  fire(c, [r]);
  expect(c.ice).toBe(false);
  expect(c.target).toBe(0);
  advanceClimb(r, flightTime + 0.1);
  expect(r.frozen).toBeGreaterThan(0);
  const at = r.distance;
  advanceClimb(r, 0.25);
  expect(r.distance).toBe(at);
  advanceClimb(r, 0.75);
  expect(r.distance).toBeGreaterThan(at);
  advanceClimb(c, 1.2);
  c.ice = true;
  fire(c, [r]);
  expect(c.shots).toBe(1);
  expect(c.ice).toBe(true);
  fire(c);
  advanceClimb(c, flightTime + 0.1);
  expect(c.pipFrozen).toBeGreaterThan(0);
});
test("two cave passages and ice replays agree across lane order and late updates", () => {
  const c = newClimb(false, 3, 123);
  const p = {
    jumps: [] as number[],
    tunnels: [] as number[],
    shots: [] as number[],
    dino: 3,
    ready: true,
    left: false,
  };
  for (let t = 0; t < timeout && !c.done; t += 20) {
    if (caveOpen(c)) {
      p.tunnels.push(t);
      dive(c);
      expect(underground(c)).toBe(true);
    }
    if (
      (danger(c) && !c.duck) ||
      (!c.jump && c.logs[c.passed] - c.distance <= takeoff(c.kinds[c.passed]))
    ) {
      p.jumps.push(t);
      act(c);
    }
    if (c.ice && p.shots.length === 0) p.shots.push(t);
    advanceClimb(c, 0.02);
  }
  expect(p.tunnels).toHaveLength(2);
  expect(c.saves).toBe(3);
  const replay = raceReplay(),
    q = { ...p, dino: 0, shots: [5] };
  const at = p.shots[0] + 1300;
  replay([q, { ...p, shots: [] }], at, 123);
  const [target, shooter] = replay([q, p], at, 123);
  expect(target.frozen).toBeGreaterThan(0);
  expect(target.shots).toBe(0);
  expect(shooter.shots).toBe(1);
  expect(replay([p, q], at, 123)).toEqual([shooter, target]);
  expect(replay([p, q], timeout, 123)[0].tunnels).toBe(2);
});

test("the dragon breathes fire during the duck cue and never inside the cave", async () => {
  const { Scene } = await import("three");
  const { dragon } = await import("../src/dragon");
  const scene = new Scene(),
    show = dragon(scene);
  const c = newClimb(false, 3, 2);
  const flame = scene.getObjectByName("Dragon breath")!;
  c.distance = c.attacks[0] - 11;
  show(c, 0, false);
  expect(flame.visible).toBe(false);
  c.distance += 5;
  show(c, 1, true);
  expect(danger(c)).toBe(true);
  expect(flame.visible).toBe(true);
  const position = flame.children[3].position.clone();
  show(c, 1.5, true);
  expect(flame.children[3].position.equals(position)).toBe(true);
  show(c, 1.6, false, true);
  expect(flame.parent?.visible).toBe(false);
  c.distance = c.attacks[0] - 1;
  show(c, 1.7, false);
  expect(flame.visible).toBe(false);
});

test("ice stays on one route and taking cover cancels a shot in flight", () => {
  const setup = (dino: number) => {
    const c = newClimb(false, dino, 7);
    c.distance = c.attacks[0] - 18;
    c.passed = c.logs.filter((x) => x < c.distance).length;
    c.ice = true;
    return c;
  };
  const a = setup(0),
    b = setup(3),
    c = setup(2);
  fire(a, [b]);
  expect(b.incoming).toBeGreaterThan(0);
  dive(b, [a, b, c]);
  expect(a.flight).toBe(0);
  expect(b.incoming).toBe(0);
  fire(c, [b]);
  expect(c.ice).toBe(true);
  fire(b, [a, c]);
  expect(b.ice).toBe(true);
  dive(c, [a, b, c]);
  fire(c, [a, b]);
  expect(c.target).toBe(3);
  advanceClimb(b, flightTime + 0.1);
  expect(b.frozen).toBeGreaterThan(0);
  const d = setup(1);
  fire(d, [a]);
  dive(d, [a, d]);
  advanceClimb(a, flightTime + 0.1);
  expect(a.frozen).toBe(0);
});
test("a late cave command changes shared ice outcomes without changing old races", () => {
  const r = newClimb(false, 0, 18);
  const jumps: number[] = [];
  let t = 0;
  for (; t < 30000; t += 20) {
    if (caveOpen(r) && r.ice && r.attacks[0] - r.distance < 24) break;
    if (
      !r.jump &&
      !r.queued &&
      r.logs[r.passed] - r.distance <= takeoff(r.kinds[r.passed])
    ) {
      act(r);
      jumps.push(t);
    }
    advanceClimb(r, 0.02);
  }
  expect(t).toBeLessThan(30000);
  const a = { dino: 0, jumps, shots: [t], ready: true, left: false },
    b = { dino: 1, jumps, tunnels: [] as number[], ready: true, left: false };
  const replay = raceReplay();
  expect(replay([a, b], t + 1200, 18)[1].frozen).toBeGreaterThan(0);
  b.tunnels.push(t + 270);
  expect(replay([a, b], t + 1200, 18)[1].frozen).toBe(0);
  expect(replay([a, b], t + 1200, 18, false)[1].frozen).toBeGreaterThan(0);
  b.tunnels[0] = t;
  expect(replay([a, b], t + 1200, 18)[0].ice).toBe(true);
});

test("one saved item survives later pickups, and boost works without a target", () => {
  const c = newClimb(false, 0, 0);
  const collect = (index: number) => {
    c.passed = index;
    c.distance = c.logs[index] - 0.01;
    c.dragon = c.attacks.filter((at) => at < c.distance).length;
    c.jump = 0.7;
    advanceClimb(c, 0.02);
  };
  expect(pickup(c, 3)).toBe("boost");
  collect(3);
  expect(held(c)).toBe("boost");
  collect(5);
  expect(c.stars).toBe(2);
  expect(held(c)).toBe("boost");
  fire(c, []);
  fire(c, []);
  expect(held(c)).toBe("");
  expect(c.boosts).toBe(1);
  expect(c.shots).toBe(0);
  const start = c.distance;
  advanceClimb(c, 1);
  expect(c.distance - start).toBeGreaterThan(9);
  advanceClimb(c, 2);
  expect(c.surge).toBe(0);
});

test("fire slows ground speed briefly and a jump or super boost evades it", () => {
  for (const response of ["run", "jump", "boost"]) {
    const shooter = newClimb(false, 0, 0);
    const target = newClimb(false, 1, 0);
    shooter.item = "fire";
    fire(shooter, []);
    expect(held(shooter)).toBe("fire");
    fire(shooter, [target]);
    expect(held(shooter)).toBe("");
    expect(target.incoming).toBe(flightTime);
    advanceClimb(target, 0.5);
    if (response === "jump") act(target);
    if (response === "boost") {
      target.item = "boost";
      fire(target, [shooter]);
    }
    advanceClimb(target, flightTime - 0.4);
    expect(target.frozen).toBe(0);
    if (response === "run") {
      expect(target.scorch).toBeGreaterThan(0);
      const at = target.distance;
      advanceClimb(target, 0.5);
      expect(target.distance - at).toBeCloseTo(1.2, 4);
      expect(target.distance).toBeGreaterThan(at);
      advanceClimb(target, 1);
      expect(target.scorch).toBeGreaterThan(0);
      advanceClimb(target, 0.35);
      expect(target.scorch).toBe(0);
    } else {
      expect(target.evaded).toBeGreaterThan(0);
      expect(target.scorch).toBe(0);
    }
  }
});

test("the same recorded inputs use only the available items for that race", () => {
  // Course zero. Use Right just after collecting the second, fourth and sixth stars.
  const player = {
    dino: 0,
    ready: true,
    left: false,
    jumps: [1940, 4800, 7200, 8580, 10700, 15860],
    shots: [5680, 11840, 16860],
  };
  const rival = { dino: 1, ready: true, left: false, jumps: [] };
  const replay = raceReplay();
  const [modern, hit] = replay([player, rival], 18000, 0, true, true);
  expect(modern.boosts).toBe(1);
  expect(modern.shots).toBe(2);
  expect(modern.fiery).toBe(true);
  expect(hit.scorch).toBeGreaterThan(0);
  const [previous] = replay([player, rival], 18000, 0, true, false);
  expect(previous.boosts).toBe(0);
  expect(previous.shots).toBe(1);
  expect(previous.fiery).toBe(false);
  expect(replay([rival, player], 18000, 0, true, true)).toEqual([hit, modern]);
});

test("a lightning-assisted takeoff cannot duplicate a previous golden jump", () => {
  const c = newClimb(false, 0, 5);
  c.distance = c.logs[0] - takeoff(c.kinds[0]);
  act(c);
  advanceClimb(c, 0.95);
  expect(c.precise).toBe(1);
  c.item = "boost";
  fire(c);
  advanceClimb(c, 2.41);
  expect(c.passed).toBe(2);
  expect(c.stars).toBe(2);
  expect(c.precise).toBe(1);
  expect(c.queued).toBe(false);
});

test("a second shot can launch immediately after impact or a dodge", () => {
  for (const kind of ["ice", "fire", "dodge"]) {
    const a = newClimb(false, 0, 1);
    const b = newClimb(false, 1, 1);
    const c = newClimb(false, 2, 1);
    if (kind === "ice") a.ice = true;
    else a.item = "fire";
    if (kind === "dodge") b.surge = 2;
    fire(a, [b]);
    c.ice = true;
    c.heldAt = 1;
    const input = powerInput();
    input.press(c, 0);
    const tick = (now: number) =>
      input.tick(c, [b], now, () => {
        fire(c, [b]);
        return true;
      });
    expect(tick(0)).toBe("queued");
    expect(c.shots).toBe(0);
    advanceClimb(b, flightTime + 0.01);
    expect(b.immune).toBe(0);
    expect(
      kind === "ice" ? b.frozen : kind === "fire" ? b.scorch : b.evaded,
    ).toBeGreaterThan(0);
    tick(1060);
    expect(c.shots).toBe(1);
    expect(b.incoming).toBe(flightTime);
    tick(2100);
    expect(c.shots).toBe(1);
  }
});

test("one fireball waits for the same route without firing twice after a lost reply", () => {
  const c = newClimb(false, 1, 0);
  const r = newClimb(false, 2, 0);
  c.item = "fire";
  c.heldAt = 5;
  const input = powerInput();
  input.press(c, 0);
  let sent = 0;
  const tick = (now: number) =>
    input.tick(c, [r], now, () => {
      sent++;
      return true;
    });
  tick(0);
  c.item = "";
  tick(40);
  c.item = "fire";
  r.caveEnd = 60;
  expect(tick(700)).toBe("ready");
  input.press(c, 710);
  expect(tick(750)).toBe("queued");
  expect(sent).toBe(1);
  r.distance = 61;
  tick(1200);
  expect(sent).toBe(2);
  c.heldAt = 11;
  expect(tick(2000)).toBe("ready");
  expect(sent).toBe(2);
  c.frozen = 0.8;
  input.press(c, 2100);
  expect(tick(2200)).toBe("queued");
  c.frozen = 0;
  tick(2900);
  expect(sent).toBe(3);
  expect(tick(15000)).toBe("ready");
  input.press(c, 16000);
  r.done = true;
  expect(tick(16000)).toBe("end");
  expect(sent).toBe(3);
});

test("replays keep their starting rules when a third racer follows up with ice", () => {
  const players = [0, 1, 2].map((dino) => ({
    dino,
    ready: true,
    left: false,
    jumps: [1940, 4800],
    shots: dino === 0 ? [5680] : dino === 2 ? [6850] : [],
  }));
  const replay = raceReplay();
  const current = replay(players, 7000, 0, true, true, true);
  const prior = replay(players, 7000, 0, true, true, false);
  expect(current[1].immune).toBe(0);
  expect(prior[1].immune).toBeGreaterThan(4);
  expect(replay(players, 7000, 0, true, true, true)).toEqual(current);
});

test("one press waits out a local throttle but never resubmits after a lost response", () => {
  const player = {
    dino: 0,
    ready: true,
    left: false,
    jumps: [1940, 4800, 7200, 8580, 10700],
    shots: [] as number[],
  };
  const rival = { dino: 1, ready: true, left: false, jumps: [] };
  const state = (at: number) => standings([player, rival], at, 0);
  const input = powerInput();
  const sent: number[] = [];
  const tick = (at: number) => {
    const [c, r] = state(at);
    return input.tick(c, [r], at, () => {
      if (at < 10350) return false;
      sent.push(at);
      return true;
    });
  };
  input.press(state(10200)[0], 10200);
  expect(tick(10200)).toBe("queued");
  expect(sent).toHaveLength(0);
  tick(10350);
  player.shots = [...sent];
  tick(11700);
  player.shots = [];
  tick(11750);
  player.shots = [...sent];
  expect(sent).toEqual([10350]);
  expect(held(state(11760)[0])).toBe("boost");
});

test("old races retain the original fire slowdown and duration", () => {
  const c = newClimb(false, 1, 0);
  c.rapid = false;
  c.burning = true;
  c.incoming = 0.01;
  advanceClimb(c, 1);
  expect(c.distance).toBeCloseTo(4.32, 4);
  expect(c.scorch).toBeGreaterThan(0);
  advanceClimb(c, 0.5);
  expect(c.scorch).toBe(0);
});
