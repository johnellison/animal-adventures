import { test, expect } from "@playwright/test";
import {
  newClimb,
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
