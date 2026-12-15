import { expect, test } from "@playwright/test";

test("standalone menu, race, home and invite work without the expedition", async ({
  page,
}) => {
  await page.addInitScript(() =>
    localStorage.setItem("wild-atlas-mute", "yes"),
  );
  await page.setViewportSize({ width: 375, height: 667 });
  const paths: string[] = [];
  page.on("request", (r) => paths.push(new URL(r.url()).pathname));
  await page.goto("/");
  await expect(page).toHaveTitle(/Dino Dash/);
  const button = (name: string) =>
    page.getByRole("button", { name, exact: true });
  await expect(button("Race solo")).toBeEnabled({ timeout: 15000 });
  await button("Next dinosaur").click();
  await expect(page.locator(".dash-picker")).toContainText("Velociraptor");
  await button("Race solo").click();
  await button("Jump").click();
  await button("Dino Dash menu").click();
  await button("Play together").click();
  await expect(button("Create room")).toBeVisible();
  await page.goto("/?invite#join=ABCDEFGH");
  await expect(page.getByRole("textbox", { name: "Room code" })).toHaveValue(
    "ABCDEFGH",
    { timeout: 15000 },
  );
  await expect(button("Join")).toBeVisible();
  await button("Back to Dino Dash").click();
  await expect(button("Race solo")).toBeEnabled();
  expect(
    paths.filter((p) => /atlas|room\.webp|portraits|habitats|deck\d/.test(p)),
  ).toEqual([]);
});

test("solo options, mute, same-tab invite and the shared screen work without room storage", async ({
  page,
}) => {
  await page.setViewportSize({ width: 740, height: 360 });
  await page.addInitScript(() => {
    Object.defineProperty(window, "localStorage", {
      get() {
        throw new Error("Storage disabled");
      },
    });
  });
  await page.goto("/");
  const action = (name: string) =>
    page.locator('[data-dash="' + name + '"]').first();
  await expect(action("start")).toBeEnabled({ timeout: 15000 });
  await action("setup").click();
  await action("tricks").click();
  await expect(action("tricks")).toHaveAttribute("aria-pressed", "true");
  await action("reset").click();
  await action("start").click();
  await action("sound").click();
  await expect(action("sound")).toHaveAttribute("aria-pressed", "false");
  await action("home").click();
  await expect(action("online")).toBeEnabled();
  await page.evaluate(() => {
    location.hash = "join=ABCDEFGH";
  });
  await expect(page.getByRole("textbox")).toHaveValue("ABCDEFGH");
  await expect(page).not.toHaveURL(/#join/);
  await action("local").click();
  await expect(page.locator(".lobby")).toContainText("Turn 1 of 3");
  await action("turn").click();
  await expect(action("jump")).toBeVisible();
});
