// Run against the built standalone site. Keep room codes, credentials and invites
// out of traces, screenshots, exception messages and console output.
import { raceReplay } from "../src/rules.mjs";
import { chromium } from "playwright";
import { update, RoomError } from "../server/rooms.mjs";
import { strict as assert } from "node:assert";
import { setTimeout as delay } from "node:timers/promises";
const preview = process.env.PREVIEW;
const url = preview || "http://127.0.0.1:4329";
const rooms = new Map();
const store = {
  async read(path) {
    return structuredClone(rooms.get(path));
  },
  async save(path, room, etag) {
    if (rooms.get(path)?.etag !== etag) return false;
    rooms.set(path, { room: structuredClone(room), etag: (etag || 0) + 1 });
    return true;
  },
  async remove(path, etag) {
    return rooms.get(path)?.etag === etag && rooms.delete(path);
  },
};
const browser = await chromium.launch({
  channel: "chromium",
  args: ["--mute-audio", "--enable-gpu"],
});
let disconnected = false;
let phase = "load",
  round = 0;
const counts = [0, 0, 0],
  errors = [],
  latencies = [[], [], []];
const corrections = [[], [], []],
  sent = [new Set(), new Set(), new Set()],
  confirmed = [new Set(), new Set(), new Set()];
const rtts = [50, 150, 300];
const p95 = (a) =>
  Math.round(a.slice().sort((a, b) => a - b)[Math.floor(a.length * 0.95)]);
try {
  const pages = await Promise.all(
    [
      [1300, 820],
      [390, 844],
      [1024, 768],
    ].map(async ([width, height], i) => {
      const ctx = await browser.newContext({
        viewport: { width, height },
        hasTouch: i > 0,
        reducedMotion: i === 1 ? "reduce" : "no-preference",
      });
      if (preview) await globalThis.authorize?.(ctx);
      const page = await ctx.newPage();
      page.setDefaultTimeout(18000);
      page.on("pageerror", (e) => errors.push(e.name));
      page.on("request", (req) => {
        if (req.url().endsWith("/api/room")) {
          counts[i]++;
          const payload = req.postDataJSON();
          if (payload.op === "jump")
            sent[i].add(payload.round + "/" + payload.at);
        }
      });
      let previous;
      const replay = raceReplay();
      page.on("response", async (res) => {
        if (!res.url().endsWith("/api/room") || !res.ok()) return;
        try {
          const state = await res.json();
          if (!state.start || state.version <= previous?.version) return;
          const { players, round, course, me, version, start, now } = state;
          players
            .find((p) => p.dino === me)
            .jumps.forEach((t) => confirmed[i].add(round + "/" + t));
          if (previous?.round === round && now > start) {
            const old = replay(previous.players, now - start, course);
            for (const runner of replay(players, now - start, course)) {
              if (runner.dino === me) continue;
              const offset = Math.abs(
                old.find((o) => o.dino === runner.dino).distance -
                  runner.distance,
              );
              if (offset > 0.001) corrections[i].push(offset);
            }
          }
          previous = { round, version, players };
        } catch {
          /* page can close before a response ends */
        }
      });
      page.on("response", (res) => {
        if (res.url().endsWith("/api/room"))
          res
            .finished()
            .then(() => latencies[i].push(res.request().timing().responseEnd))
            .catch(() => {});
      });
      if (!preview)
        await page.route("**/api/room", async (route) => {
          if (disconnected && i === 1)
            return route.abort("internetdisconnected");
          const payload = route.request().postDataJSON();
          const half = () => delay(rtts[i] * (0.35 + Math.random() * 0.3));
          await half();
          const received = Date.now();
          try {
            const data = await update(store, payload, received);
            if (payload.op === "jump" && i === 1)
              await update(store, payload, received);
            const now = Date.now();
            await half();
            await route.fulfill({ json: { ...data, received, now } });
          } catch (e) {
            if (e instanceof RoomError)
              await route.fulfill({ status: 400, json: { error: e.message } });
            else throw e;
          }
        });
      await page.addInitScript(() => {
        localStorage.setItem("wild-atlas-mute", "yes");
        window.metrics = { frames: [], tips: new Set(), responses: [] };
        let last = 0,
          press = 0;
        const measure = () => {
          const state =
            document.querySelector("[data-dash=jump]")?.dataset.action;
          if (["run", "jump", "duck", "stop"].includes(state))
            press = performance.now();
        };
        document.addEventListener("keydown", measure);
        document.addEventListener("pointerdown", measure);
        function frame(now) {
          const tip = document.querySelector(".dash-tip");
          if (tip) {
            if (last) window.metrics.frames.push(now - last);
            last = now;
            window.metrics.tips.add(tip.textContent);
            const state =
              document.querySelector("[data-dash=jump]")?.dataset.action;
            if (press && now - press > 1000) press = 0;
            if (
              press &&
              now > press &&
              ["air", "ready", "low"].includes(state)
            ) {
              window.metrics.responses.push(now - press);
              press = 0;
            }
          } else {
            last = press = 0;
          }
          requestAnimationFrame(frame);
        }
        requestAnimationFrame(frame);
      });
      return page;
    }),
  );
  const [host, phone, tablet] = pages;
  const all = (fn) => Promise.all(pages.map(fn));
  const btn = (p, s) => p.locator('[data-dash="' + s + '"]').first();
  const click = (p, s) => btn(p, s).click();
  const shot = async (label) => {
    if (process.env.EVIDENCE)
      await all((p, i) =>
        p.screenshot({
          path: process.env.EVIDENCE + "/" + label + i + ".jpg",
          quality: 88,
          mask: [p.locator(".room-code"), p.locator("input")],
          maskColor: "#275653",
        }),
      );
  };
  await Promise.all([host.goto(url), tablet.goto(url)]);
  phase = "create";
  await click(host, "online");
  if (process.env.CUP) await click(host, "cup");
  else await click(host, "create");
  const code = await host.locator(".room-code").innerText();
  const invite = url + "/#join=" + code.replace(/ /g, "");
  phase = "invite";
  const joined = Date.now();
  await phone.goto(invite);
  await btn(phone, "join").tap();
  await btn(phone, "ready").waitFor();
  console.log("invite to ready ms", Date.now() - joined);
  phase = "code";
  await click(tablet, "online");
  await tablet.locator("input").fill(code.toLowerCase());
  await tablet.keyboard.press("Enter");
  await all((p) => p.locator(".seats>div").nth(2).waitFor());
  await shot("room");
  phase = "swap";
  await click(phone, "practice");
  await click(phone, "practice");
  await host.evaluate(() => {
    navigator.clipboard.writeText = async () => {
      throw Error();
    };
  });
  await click(host, "copy");
  await host.getByText("Read the code aloud instead.").waitFor();
  await Promise.all(
    [phone, tablet].map((p) => p.locator('[data-dino="0"]').first().tap()),
  );
  await host.locator('[data-accept="true"]').nth(1).waitFor();
  await host.locator('[data-accept="true"]').last().click();
  await all((p) =>
    p.locator('[data-dino="2"][aria-pressed="' + (p === host) + '"]').waitFor(),
  );
  await host.locator('[data-dino="3"]').click();
  await all((p) =>
    p.locator('[data-dino="3"][aria-pressed="' + (p === host) + '"]').waitFor(),
  );
  for (round = 1; round <= Number(process.env.ROUNDS || 3); round++) {
    phase = "ready";
    const started = Date.now();
    if (round === 1 || !process.env.CUP || (round - 1) % 3 === 0) {
      await all((p) => click(p, "ready"));
      await click(host, "launch");
    }
    phase = "race";
    await all((p) => btn(p, "jump").waitFor());
    console.log("running", round);
    const drive = async (p, i) => {
      let first = true;
      while (true) {
        await p
          .locator(".dash-tip.now,.dash-result")
          .first()
          .waitFor({ timeout: 117000 });
        if (await p.locator(".dash-result").count()) return Date.now();
        const tip = await p.locator(".dash-tip").textContent();
        if (
          i === 2 &&
          ((first && !tip.includes("Duck")) || tip.includes("Duck"))
        ) {
          first = false;
          await p.waitForFunction(
            (t) => document.querySelector(".dash-tip")?.textContent !== t,
            tip,
          );
          continue;
        }
        await delay([190, 380, 480][i]);
        if (i)
          await btn(p, "jump")
            .tap({ timeout: 2500 })
            .catch(() => {});
        else await p.keyboard.press("Space");
        await p
          .waitForFunction(
            () => !document.querySelector(".dash-tip.now"),
            undefined,
            { timeout: 1300 },
          )
          .catch(() => {});
      }
    };
    const specials = async (p, i) => {
      const use = async (action, key) => {
        const button = btn(p, action);
        await button.waitFor({ timeout: 42000 });
        if (i) await button.tap();
        else await p.keyboard.press(key);
        await button.waitFor({ state: "hidden", timeout: 4000 });
      };
      if (!i) {
        await use("ice", "ArrowRight");
        await p
          .locator(".dash-chain")
          .filter({ hasText: "Ice away" })
          .waitFor();
        await shot("ice" + round);
      }
      await use("tunnel", "ArrowDown");
      await p
        .locator(".dash-chain")
        .filter({ hasText: "Crystal cave" })
        .waitFor();
      if (!i) await shot("cave" + round);
    };
    const actions = Promise.all([
      specials(host, 0),
      specials(phone, 1),
      Promise.race(
        [phone, tablet].map((p) =>
          p
            .locator(".dash-chain")
            .filter({ hasText: "Thawing" })
            .waitFor({ timeout: 38000 }),
        ),
      ),
    ]);
    actions.catch(() => {});
    const driveAll = all(drive);
    driveAll.catch(() => {});
    if (round === 2) {
      await host.waitForFunction(
        () => parseInt(document.querySelector(".height")?.textContent) > 5,
      );
      await shot("falls");
    }
    if (round === 1) {
      await host.waitForFunction(
        () => parseInt(document.querySelector(".height")?.textContent) > 2,
      );
      await shot("trail");
      await phone.waitForFunction(
        () => parseInt(document.querySelector(".height")?.textContent) > 12,
      );
      const dropped = Date.now();
      disconnected = true;
      await phone.context().setOffline(true);
      try {
        await phone
          .locator(".recovery[data-state=late]")
          .waitFor({ timeout: 9500 });
      } finally {
        disconnected = false;
        await phone.context().setOffline(false);
      }
      const restored = Date.now();
      await phone
        .locator(".recovery[data-state=''],.recovery[data-state=missed]")
        .first()
        .waitFor({ state: "attached" });
      console.log(
        "outage ms",
        restored - dropped,
        "resync ms",
        Date.now() - restored,
      );
    }
    await host.waitForFunction(
      () => parseInt(document.querySelector(".height")?.textContent) > 45,
      undefined,
      { timeout: 54000 },
    );
    await shot("hill" + round);
    await host
      .locator(".summit-badge,.dash-result")
      .first()
      .waitFor({ timeout: 81000 });
    await shot("summit" + round);
    const ends = await driveAll;
    phase = "specials";
    await actions;
    phase = "compare";
    const rows = await all(async (p) =>
      (await p.locator(".dash-result .seats").innerText()).replaceAll(
        " · You",
        "",
      ),
    );
    await shot("score" + round);
    assert(rows.every((r) => r === rows[0] && r.includes("★")));
    console.log(round, rows[0].replaceAll("\n", " "), {
      spread: Math.max(...ends) - Math.min(...ends),
      elapsed: Date.now() - started,
      requests: counts,
      heap: await all((p) =>
        p.evaluate(() => performance.memory?.usedJSHeapSize),
      ),
    });
    if (process.env.CUP && round % 3 === 0) {
      const full = await all((p) =>
        p.locator(".champions details").textContent(),
      );
      assert(full.every((s) => s === full[0] && s.includes("Starlight Peak")));
    }
    await shot("result" + round);
    if (process.env.SOAK) await delay(Number(process.env.SOAK));
    if (round < Number(process.env.ROUNDS || 3)) {
      phase = "rematch";
      await click(host, "rematch");
      await all((p) => p.locator(".dash-result").waitFor({ state: "hidden" }));
    }
  }
  console.log(
    "metrics",
    await all(async (p, i) => {
      const { frames, tips, responses, heap } = await p.evaluate(() => ({
        ...window.metrics,
        tips: [...window.metrics.tips],
        heap: performance.memory?.usedJSHeapSize,
      }));
      return {
        frames: frames.length,
        p95: p95(frames),
        long: frames.filter((x) => x > 50).length,
        inputSamples: responses.length,
        inputP95: p95(responses),
        inputs: sent[i].size,
        missing: [...sent[i]].filter((t) => !confirmed[i].has(t)).length,
        corrections: corrections[i].length,
        correctionP95: p95(corrections[i].map((n) => n * 100)) / 100,
        maxCorrection: Math.round(Math.max(0, ...corrections[i]) * 100) / 100,
        heap,
        requests: counts[i],
        requestP95: p95(latencies[i]),
        tips,
      };
    }),
  );
  assert(!errors.length);
  phase = "leave";
  for (const p of [tablet, phone, host]) {
    p.once("dialog", (dialog) => dialog.accept());
    await Promise.all([
      p.waitForResponse(
        (r) =>
          r.url().endsWith("/api/room") &&
          r.request().postDataJSON().op === "leave",
      ),
      click(p, "home"),
    ]);
  }
  console.log("PASS");
} catch (e) {
  console.error(
    "Failed",
    phase,
    round,
    e.name,
    errors,
    counts,
    e.stack
      ?.split("\n")
      .filter((s) => s.includes("rehearse.mjs"))
      .slice(-2),
  );
  process.exitCode = 1;
} finally {
  await browser.close();
}
