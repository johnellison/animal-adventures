import { test, expect, type Page } from "@playwright/test";
import { animals } from "../src/animals";
import { existsSync } from "node:fs";

const click = async (p: Page, id: string) => {
  const scope = (await p.locator("dialog").isVisible()) ? "dialog" : "main";
  await p
    .locator(scope + ' [data-do="' + id + '"]:visible')
    .first()
    .click({ timeout: 6500 });
};
const label = (p: Page) => p.locator("#play h2");
test("route data is complete", () => {
  expect(new Set(animals.map((a) => a.id)).size).toBe(5);
  for (const a of animals) {
    expect(a.source).toMatch(/^https:\/\//);
    expect(a.clues).toHaveLength(3);
    expect(a.facts).toHaveLength(3);
    expect(a.clues.join(" ").toLowerCase()).not.toContain(a.name.toLowerCase());
    if (a.id !== "snake")
      expect(existsSync("public/models/" + a.model + ".glb")).toBe(true);
  }
});
test("full trip, illustrated guesses, movement, prompts and collection", async ({
  page: p,
  browserName,
}) => {
  const errors: string[] = [];
  p.on("pageerror", (e) => errors.push(e.message));
  await p.goto("/");
  await click(p, "start");
  for (let i = 0; i < 5; i++) {
    if (i === 4) {
      await expect(label(p)).toContainText("moving");
      await click(p, "fossil");
    }
    const a = animals[i];
    await expect(label(p)).toHaveText(a.question);
    for (const k of [1, 2, 0]) {
      await click(p, "clue:" + k);
      await expect(p.locator(".hint")).toHaveText(a.clues[k]);
    }
    if (browserName === "chromium")
      await expect(p.locator("#world")).toBeVisible();
    await click(p, "guess");
    await expect(p.locator("dialog .stamp")).toHaveCount(3);
    await click(p, "pick:" + i);
    await expect(label(p)).toHaveText(a.question);
    await click(p, "reveal");
    await expect(label(p)).toHaveText(a.name);
    await expect(p.locator(".counter")).toHaveText("You got it!");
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
  await expect(label(p)).toHaveText("Expedition complete!");
  await click(p, "restart");
  await expect(label(p)).toHaveText(animals[0].question);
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
  for (const i of [4, 5]) {
    await click(p, "preview:" + i);
    await expect(p.locator(".preview")).toBeVisible();
    await click(p, "map");
  }
  await click(p, "go:1");
  await expect(p.locator(".location")).toContainText("California");
  await p.keyboard.press("g");
  await click(p, "pick:5");
  await expect(label(p)).toHaveText(animals[1].question);
  await p.keyboard.press("r");
  await expect(label(p)).toHaveText(animals[1].name);
  await p.keyboard.press("n");
  await expect(p.locator(".brand")).toBeVisible();
  await click(p, "start");
  await p.keyboard.press("1");
  await p.keyboard.press("r");
  await p.keyboard.press("n");
  await p.reload();
  await click(p, "start");
  await expect(label(p)).toHaveText(animals[1].question);
  await click(p, "sound");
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
  await expect(label(p)).toHaveText(animals[1].question);
});
test("unavailable models can be revealed", async ({ page: p }) => {
  await p.route("**/*.glb", (r) => r.abort());
  await p.goto("/");
  await click(p, "start");
  await click(p, "reveal");
  await expect(p.locator(".portrait")).toBeVisible();
  await click(p, "next");
  await expect(label(p)).toHaveText(animals[1].question);
});
