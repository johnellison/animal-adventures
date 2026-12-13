import { calls, environment, habitatByAnimal } from "../src/recordings";
import { test, expect, type Page } from "@playwright/test";
import { animals, regions, allIds, itinerary, shuffle } from "../src/animals";
import { existsSync } from "node:fs";

// Local headless WebKit can play through the host speakers. Silence only the
// test browser output, leaving the game controls, decoding and timing intact.
test.beforeEach(async ({ page }) => {
  if (process.env.CI) return;
  await page.addInitScript(() => {
    const play = HTMLMediaElement.prototype.play;
    HTMLMediaElement.prototype.play = function () {
      this.muted = true;
      return play.call(this);
    };
    if (!window.AudioNode) return;
    const connect = AudioNode.prototype.connect;
    Object.defineProperty(AudioNode.prototype, "connect", {
      configurable: true,
      writable: true,
      value: function (this: AudioNode, ...args: unknown[]) {
        if (args[0] === this.context.destination) {
          const silent = this.context.createGain();
          silent.gain.value = 0;
          Reflect.apply(connect, silent, [this.context.destination]);
          args[0] = silent;
        }
        return Reflect.apply(connect, this, args);
      },
    });
  });
});

const click = async (p: Page, id: string) => {
  const scope = (await p.locator("dialog").isVisible()) ? "dialog" : "main";
  await p
    .locator(scope + ' [data-do="' + id + '"]:visible')
    .first()
    .click({ timeout: id === "start" ? 15000 : 6500 });
};
const label = (p: Page) => p.locator("#play h2");
test("every stop has habitat audio and Wild sounds only features recorded animals", () => {
  expect(Object.keys(habitatByAnimal).sort()).toEqual(
    animals.map((a) => a.id).sort(),
  );
  const playable = regions.find((r) => r.name === "Wild sounds")!.ids;
  expect(playable.length).toBeGreaterThanOrEqual(29);
  for (const [idx, a] of animals.entries()) {
    const bg = environment(a.id);
    expect(bg.note).toBeTruthy();
    expect(existsSync("public" + bg.src)).toBe(true);
    const call = calls[a.id];
    expect(playable.includes(idx)).toBe(!!call);
    if (call) expect(existsSync("public" + call.src)).toBe(true);
    if (regions[1].ids.includes(idx)) expect(call).toBeUndefined();
  }
});
test("route data is complete", () => {
  expect(new Set(animals.map((a) => a.id)).size).toBe(animals.length);
  expect(animals.length).toBeGreaterThanOrEqual(101);
  expect(itinerary().sort((a, b) => a - b)).toEqual(allIds);
  expect(shuffle(allIds).sort((a, b) => a - b)).toEqual(allIds);
  for (const r of regions) {
    expect(new Set(r.ids).size).toBe(r.ids.length);
    for (const id of r.ids) expect(animals[id]).toBeDefined();
  }
  for (let i = 5; i < animals.length; i += 6)
    expect(existsSync("public/deck" + (i - 5) / 6 + ".webp")).toBe(true);

  for (const a of animals) {
    expect(a.source).toMatch(/^https:\/\//);
    expect(a.clues).toHaveLength(3);
    expect(a.facts).toHaveLength(3);
    expect(a.clues.join(" ").toLowerCase()).not.toContain(a.name.toLowerCase());
    if (a.model && a.id !== "snake")
      expect(existsSync("public/models/" + a.model + ".glb")).toBe(true);
  }
});
test("full trip, illustrated guesses, movement, prompts and collection", async ({
  page: p,
  browserName,
}) => {
  const errors: string[] = [];
  p.on("pageerror", (e) => errors.push(e.message));
  const route = [0, 1, 2, 3, 4, ...allIds.slice(5)];
  await p.addInitScript((route) => {
    if (!localStorage.getItem("wild-atlas-2"))
      localStorage.setItem(
        "wild-atlas-2",
        JSON.stringify({ route, position: 0 }),
      );
  }, route);
  await p.goto("/");
  await click(p, "start");
  for (let i = 0; i < 5; i++) {
    const a = animals[i];
    await expect(label(p)).toHaveText(a.question);
    for (const k of [1, 2, 0]) {
      await click(p, "clue:" + k);
      await expect(p.locator(".hint")).toHaveText(a.clues[k]);
    }
    await expect(p.locator("#world")).toBeHidden();
    await expect(p.locator("#still")).toHaveText("?");
    await click(p, "peek");
    await expect(p.locator(".lens")).toBeVisible();
    await click(p, "peek");
    await expect(p.locator(".lens")).toHaveCount(0);
    await click(p, "guess");
    await expect(p.locator("dialog .stamp")).toHaveCount(3);
    await click(p, "pick:" + i);
    await expect(label(p)).toHaveText(a.question);
    await click(p, "reveal");
    await expect(label(p)).toHaveText(a.name);
    await expect(p.locator(".counter")).toHaveText("You got it!");
    if (browserName === "chromium")
      await expect(p.locator("#world")).toBeVisible();
    if (await p.locator("#world").isVisible()) {
      await click(p, "left");
      await click(p, "move");
      await click(p, "right");
    }
    await click(p, "photo");
    await expect(p.locator("dialog h2")).toHaveText(a.name);
    await click(p, "close");
    await click(p, "fact:3");
    await expect(p.locator(".fact")).toHaveText(a.ask);
    await click(p, "next");
  }
  await expect(p.locator(".hint")).toHaveText(animals[5].clues[0]);
  await p.reload();
  await click(p, "journal");
  await expect(p.locator("button.stamp")).toHaveCount(5);
  await click(p, "view:4");
  await expect(label(p)).toHaveText("Triceratops");
  expect(errors).toEqual([]);
});
test("phone, previews, wrong guess and keyboard host controls", async ({
  page: p,
}) => {
  await p.setViewportSize({ width: 375, height: 667 });
  await p.goto("/");
  await click(p, "help");
  await click(p, "close");
  await click(p, "map");
  for (const i of [8, 9, 1, 7]) {
    await click(p, "go:" + i);
    await expect(p.locator(".location")).toHaveText(
      animals[regions[i].ids[0]].place,
    );
    if (i !== 7) {
      await click(p, "home");
      await click(p, "map");
    }
  }
  await expect(p.locator(".location")).toContainText("California");
  await p.keyboard.press("g");
  await p.locator('dialog .stamp:not([data-do="pick:17"])').first().click();
  await expect(label(p)).toHaveText(animals[17].question);
  await p.keyboard.press("r");
  await expect(label(p)).toHaveText(animals[17].name);
  await p.keyboard.press("n");
  await expect(p.locator(".hint")).toHaveText(animals[18].clues[0]);
  await p.keyboard.press("2");
  await expect(p.locator(".hint")).toHaveText(animals[18].clues[1]);
  await p.keyboard.press("r");
  await p.keyboard.press("n");
  await p.reload();
  await click(p, "start");
  await expect(label(p)).toHaveText(animals[1].question);
  await click(p, "sound");
  await expect(p.getByLabel("Turn on sound")).toBeVisible();
});
test("the entire world tour is playable in sequence with no repeated answers", async ({
  page: p,
}) => {
  await p.goto("/");
  await click(p, "sound");
  await click(p, "start");
  const seen = await p.evaluate((n) => {
    const press = (key: string) =>
      document.dispatchEvent(new KeyboardEvent("keydown", { key }));
    const entries = [];
    for (let i = 0; i < n; i++) {
      const first = document.querySelector(".hint")?.textContent;
      const masked = document.querySelector("#still.unknown")?.textContent;
      press("r");
      const name = document.querySelector("#play h2")?.textContent;
      entries.push({ first, masked, name });
      press("n");
    }
    return entries;
  }, animals.length);
  expect(seen).toEqual(
    itinerary().map((i) => ({
      first: animals[i].clues[0],
      masked: "?",
      name: animals[i].name,
    })),
  );
  await expect(label(p)).toHaveText("Expedition complete!");
  await click(p, "shuffle");
  await expect(p.locator(".hint")).toBeVisible();
  await p.reload();
  await click(p, "journal");
  await expect(p.locator(".stamp")).toHaveCount(animals.length);
});
test("drag stops on release and Spin the globe selects a surprise", async ({
  page: p,
}) => {
  await p.goto("/");
  await expect(p.locator(".brand")).toBeVisible();
  const box = (await p.locator("#stage").boundingBox())!;
  const y = box.y + box.height / 2;
  await p.mouse.move(box.x + box.width * 0.4, y);
  await p.mouse.down();
  await p.mouse.move(box.x + box.width * 0.7, y, { steps: 4 });
  await p.mouse.up();
  await expect(p.locator(".brand")).toBeVisible();
  await expect(p.locator("dialog")).toBeHidden();
  await p.getByRole("button", { name: "Spin the globe" }).click();
  await expect(p.locator(".hint")).toBeVisible({ timeout: 9000 });
  const first = await p.locator(".hint").textContent();
  await click(p, "reveal");
  await click(p, "home");
  await click(p, "random");
  await expect(p.locator(".hint")).toBeVisible({ timeout: 9000 });
  expect(await p.locator(".hint").textContent()).not.toBe(first);
});
test("recordings only play on request and stop on mute", async ({
  page: p,
}) => {
  const files: string[] = [];
  p.on("request", (r) => {
    if (r.url().includes("/audio/")) files.push(r.url());
  });
  await p.goto("/");
  await click(p, "map");
  await click(p, "go:8");
  await click(p, "clue:2");
  expect(files).toEqual([]);
  await click(p, "listen");
  await expect
    .poll(() => files.some((f) => f.endsWith("elk.mp3")))
    .toBeTruthy();
  await click(p, "sound");
  await expect(p.locator(".recNote")).toHaveText("Sound off");
  await p.reload();
  await expect(p.getByLabel("Turn on sound")).toBeVisible();
});
test("no WebGL, blocked storage and muted audio still allow play", async ({
  page: p,
}) => {
  await p.addInitScript(() => {
    const ctx = HTMLCanvasElement.prototype.getContext;
    Object.defineProperty(HTMLCanvasElement.prototype, "getContext", {
      value: function (type: string, ...args: unknown[]) {
        return type.startsWith("webgl")
          ? null
          : Reflect.apply(ctx, this, [type, ...args]);
      },
    });
    Object.defineProperty(window, "localStorage", {
      get() {
        throw new Error("disabled");
      },
    });
  });
  await p.goto("/");
  await click(p, "sound");
  await click(p, "start");
  await expect(p.locator("#still")).toHaveText("?");
  await click(p, "reveal");
  await expect(p.locator(".portrait")).toBeVisible();
  await click(p, "next");
  await expect(p.locator(".hint")).toHaveText(animals[5].clues[0]);
});
test("unavailable models can be revealed", async ({ page: p }) => {
  await p.route("**/*.glb", (r) => r.abort());
  await p.goto("/");
  await click(p, "map");
  await click(p, "go:1");
  await click(p, "reveal");
  await expect(p.locator(".portrait")).toBeVisible();
  await click(p, "next");
  await expect(p.locator(".hint")).toHaveText(animals[29].clues[0]);
});

test("Bali and Indonesia have complete routes and a skippable globe dive", async ({
  page: p,
}) => {
  const bali = regions[9],
    indo = regions[2];
  expect(indo.ids).toHaveLength(12);
  expect(bali.ids).toHaveLength(7);
  expect(indo.ids).toEqual(expect.arrayContaining(bali.ids));
  await p.emulateMedia({ reducedMotion: "no-preference" });
  await p.setViewportSize({ width: 840, height: 520 });
  await p.goto("/");
  await click(p, "map");
  const webgl = await p.locator("#world").isVisible();
  const flight = await p.evaluate(() => {
    document.querySelector<HTMLButtonElement>('[data-do="go:9"]')!.click();
    return document.querySelector(".route-label")?.textContent;
  });
  if (webgl) expect(flight).toContain(animals[bali.ids[0]].place);
  await p.mouse.click(500, 210);
  await expect(p.locator(".hint")).toBeVisible();
  await expect(p.locator("#still")).toHaveText("?");
  await p.keyboard.press("r");
  await expect(label(p)).toHaveText("Bali myna");
  await p.keyboard.press("n");
  await expect(p.locator(".hint")).toBeVisible({ timeout: 9000 });
  await expect(p.locator(".location")).toHaveText(animals[bali.ids[1]].place);
  await p.emulateMedia({ reducedMotion: "reduce" });
  await p.keyboard.press("r");
  await p.keyboard.press("n");
  await expect(p.locator(".sky")).toHaveCount(0);
});
test("a saved expedition survives the larger deck", async ({ page: p }) => {
  await p.addInitScript(() =>
    localStorage.setItem(
      "wild-atlas-2",
      JSON.stringify({
        route: Array.from({ length: 65 }, (_, i) => i),
        found: [0, 1],
        position: 2,
      }),
    ),
  );
  await p.goto("/");
  await click(p, "start");
  await expect(p.locator(".hint")).toHaveText(animals[2].clues[0]);
  const saved = await p.evaluate(() =>
    JSON.parse(localStorage.getItem("wild-atlas-2")!),
  );
  expect(saved.route.sort((a: number, b: number) => a - b)).toEqual(allIds);
  expect(saved.found).toEqual([0, 1]);
});
test("only a pin opens an encounter and its hover label names the location", async ({
  page: p,
  browserName,
}) => {
  await p.goto("/");
  await expect(p.locator(".brand")).toBeVisible();
  const box = (await p.locator("#stage").boundingBox())!;
  await p.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
  await expect(p.locator("dialog")).toBeHidden();
  await expect(p.locator(".brand")).toBeVisible();
  if (browserName === "chromium")
    await expect(p.locator("#world")).toBeVisible();
  if (await p.locator("#world").isVisible()) {
    // Yellowstone's projected position on the initial tilted desktop globe.
    const x = box.x + box.width / 2 - box.height * 0.032;
    const y = box.y + box.height * 0.206;
    await p.mouse.move(x, y);
    await expect(p.locator(".pin-tip")).toBeVisible();
    await expect(p.locator(".pin-tip")).toHaveText("Yellowstone, USA");
    await p.mouse.down();
    await p.mouse.move(x + 55, y);
    await p.mouse.move(x, y);
    await p.mouse.up();
    await expect(p.locator(".brand")).toBeVisible();
    // Leave the globe completely. A nearby point may hit another pin.
    await p.mouse.move(5, 5);
    await expect(p.locator(".pin-tip")).toBeHidden();
    // Allow the last drag frame to paint on a software renderer.
    await expect
      .poll(async () => {
        await p.mouse.move(x, y);
        return p.locator(".pin-tip:visible").allTextContents();
      })
      .toEqual(["Yellowstone, USA"]);
    await p.mouse.click(x, y);
    await expect(p.locator(".location")).toHaveText("Yellowstone, USA");
    await expect(p.locator(".pin-tip")).toBeHidden();
  }
});

test("Belize ambience is optional, continuous across clues and stops on departure", async ({
  page: p,
}) => {
  await p.addInitScript(() => {
    const play = HTMLMediaElement.prototype.play;
    HTMLMediaElement.prototype.play = function () {
      if (this.src.includes("/audio/belize.mp3"))
        Object.assign(window, { forest: this });
      return play.call(this);
    };
  });
  await p.goto("/");
  await click(p, "start");
  const state = () =>
    p.evaluate(() => {
      const a = (window as Window & { forest?: HTMLAudioElement }).forest;
      return a ? [a.paused, a.loop] : null;
    });
  expect(await state()).toBeNull();
  await p.setViewportSize({ width: 375, height: 667 });
  for (const control of ["listen", "habitat"]) {
    const icon = p.locator('[data-do="' + control + '"] svg');
    await expect(icon).toBeVisible();
    expect((await icon.boundingBox())!.width).toBeGreaterThanOrEqual(16);
  }
  await p.getByRole("button", { name: "Forest sounds" }).click();
  await expect.poll(state).toEqual([false, true]);
  const jaguar = p.waitForRequest((r) => r.url().endsWith("/audio/jaguar.mp3"));
  await click(p, "listen");
  await jaguar;
  expect(await state()).toEqual([true, true]);
  await click(p, "habitat");
  await expect.poll(state).toEqual([false, true]);
  await click(p, "clue:1");
  await click(p, "reveal");
  expect(await state()).toEqual([false, true]);
  await click(p, "habitat");
  expect(await state()).toEqual([true, true]);
  await click(p, "habitat");
  await click(p, "sound");
  expect(await state()).toEqual([true, true]);
  await click(p, "sound");
  await click(p, "habitat");
  await expect.poll(state).toEqual([false, true]);
  await click(p, "next");
  expect(await state()).toEqual([true, true]);
});
