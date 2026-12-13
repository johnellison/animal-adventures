import { test, expect } from "@playwright/test";
import { newClimb, advanceClimb, leap, logs, finish } from "../src/climb";

test("the climb always reaches the summit and rewards timing", () => {
  function race(hits: number, expert = false, step = 0.05) {
    const c = newClimb(expert);
    for (let t = 0; t < 60 && !c.done; t += step) {
      const ahead = logs[c.passed] - c.distance;
      if (c.passed < hits && ahead < 4 && ahead > 2) leap(c);
      advanceClimb(c, step);
    }
    expect(c.done).toBe(true);
    expect(c.distance).toBe(finish);
    expect(c.passed).toBe(logs.length);
    expect(c.stars).toBe(hits);
    const end = { ...c };
    leap(c);
    advanceClimb(c, 1);
    expect(c).toEqual(end);
    return c;
  }
  expect(race(0).won).toBe(false);
  expect(race(6).won).toBe(true);
  expect(race(6, true).won).toBe(false);
  expect(race(10, true, 0.1).won).toBe(true);
  const perfect = race(12, true);
  expect(perfect.won).toBe(true);
  expect(race(12, true, 0.016).seconds).toBeCloseTo(perfect.seconds, 1);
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
