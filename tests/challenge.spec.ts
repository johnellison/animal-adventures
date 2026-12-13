import { expect, test } from "@playwright/test";
import { animals } from "../src/animals";

test("rendered globe has intact continents, islands and oceans", async ({
  page,
}) => {
  await page.goto("/");
  const checks = await page.evaluate(async () => {
    const img = new Image();
    img.src = "/atlas.webp";
    await img.decode();
    const ctx = document.createElement("canvas").getContext("2d")!;
    ctx.canvas.width = img.width;
    ctx.canvas.height = img.height;
    ctx.drawImage(img, 0, 0);
    return [
      [52, -1],
      [-22, 17],
      [32, 101],
      [-8.4, 115.2],
      [39, -101],
      [-17, -55],
      [-25, 134],
      [0, -31],
      [0, -145],
    ].map(([lat, lon]) => {
      const [r, , b] = ctx.getImageData(
        ((lon + 180) * img.width) / 360,
        ((90 - lat) * img.height) / 180,
        1,
        1,
      ).data;
      return r > b;
    });
  });
  expect(checks).toEqual([
    true,
    true,
    true,
    true,
    true,
    true,
    true,
    false,
    false,
  ]);
});
for (const win of [true, false])
  test(
    "Fox race " + (win ? "victory" : "defeat") + " with resume",
    async ({ page: p }) => {
      await p.addInitScript(() =>
        localStorage.setItem("wild-atlas-mute", "yes"),
      );
      await p.goto("/");
      const click = async (key: string) =>
        p
          .locator('[data-do="' + key + '"]:visible')
          .first()
          .click();
      await click("race");
      await click(win ? "newRace:1" : "newRace:0");
      const ids: number[] = await p.evaluate(
        () => JSON.parse(localStorage.getItem("wild-atlas-2")!).race.ids,
      );
      expect(new Set(ids).size).toBe(7);
      if (win) {
        await expect(p.locator(".clue")).toHaveCount(2);
        await p.keyboard.press("3");
        await expect(p.locator(".hint")).toHaveText(animals[ids[0]].clues[0]);
        await expect(p.locator('[data-do="peek"]')).toHaveCount(0);
      }
      for (let i = 0; i < (win ? 5 : 3); i++) {
        await expect(p.locator('[data-do="reveal"]')).toHaveCount(0);
        await click("guess");
        if (win) await click("pick:" + ids[i]);
        else
          await p
            .locator('dialog .stamp:not([data-do="pick:' + ids[i] + '"])')
            .first()
            .click();
        await click("reveal");
        await expect(p.locator("#play h2")).toHaveText(animals[ids[i]].name);
        await expect(p.locator(".score .earned")).toHaveCount(i + 1);
        if (i === 0) {
          await p.reload();
          await click("race");
          await click("resumeRace");
        } else await click("next");
      }
      await expect(p.locator("#play h2")).toHaveText(
        win ? "Your team wins!" : "The fox wins!",
      );
      await expect(p.locator(".review")).toHaveCount(win ? 5 : 3);
      await click(win ? "newRace:1" : "newRace:0");
      await expect(p.locator(".score .earned")).toHaveCount(0);
    },
  );
test("England is a playable region", async ({ page: p }) => {
  await p.goto("/");
  await p.getByRole("button", { name: "Destinations" }).click();
  await p.getByRole("button", { name: /England/ }).click();
  await expect(p.locator(".location")).toContainText("England");
});
