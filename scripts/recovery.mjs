// Run against a standalone static server. Only synthetic, in-memory rooms.
import { chromium } from "playwright";
import { strict as assert } from "node:assert";
import { update, RoomError } from "../server/rooms.mjs";
const rooms = new Map();
const store = {
  async read(path) {
    return structuredClone(rooms.get(path));
  },
  async save(path, room, etag) {
    if (rooms.get(path)?.etag !== etag) return false;
    rooms.set(path, { room: structuredClone(room), etag: (etag ?? 0) + 1 });
    return true;
  },
  async remove(path, etag) {
    return rooms.get(path)?.etag === etag && rooms.delete(path);
  },
};
const url = "http://127.0.0.1:4329/";
const b = await chromium.launch({
  channel: "chromium",
  args: ["--mute-audio", "--enable-gpu"],
});
const failures = [];
const departure = Promise.withResolvers();
let phase = "lobby",
  offline,
  lostJoin = false,
  failedLeave = false;
const btn = (p, action) => p.locator('[data-dash="' + action + '"]').first();
const tap = (p, action) => btn(p, action).tap();
const text = (p, t) => p.getByText(t, { exact: false }).first().waitFor();
async function page(ctx) {
  const p = await ctx.newPage();
  await p.addInitScript(() =>
    Object.defineProperty(window, "AudioContext", { value: undefined }),
  );
  p.setDefaultTimeout(15000);
  p.on("pageerror", (e) => failures.push(e.name));
  await p.route("**/api/room", async (r) => {
    if (p === offline) return r.abort("internetdisconnected");
    const body = r.request().postDataJSON();
    if (failedLeave && body.op === "leave") {
      failedLeave = false;
      await departure.promise;
      return r.abort("failed");
    }
    const received = Date.now();
    try {
      const state = await update(store, body, received);
      if (lostJoin && body.op === "join") {
        lostJoin = false;
        return r.abort("failed");
      }
      await r.fulfill({ json: { ...state, received, now: Date.now() } });
    } catch (e) {
      if (e instanceof RoomError)
        await r.fulfill({ status: 400, json: { error: e.message } });
      else throw e;
    }
  });
  return p;
}
const newContext = () =>
  b.newContext({ hasTouch: true, viewport: { width: 844, height: 390 } });
async function leave(p) {
  p.once("dialog", (d) => d.accept());
  await tap(p, "home");
  await btn(p, "online").waitFor();
}
try {
  const [a, c, d] = await Promise.all([
    newContext(),
    newContext(),
    newContext(),
  ]);
  let host = await page(a),
    guest = await page(c),
    third = await page(d);
  await Promise.all([host.goto(url), guest.goto(url), third.goto(url)]);
  await tap(host, "online");
  await tap(host, "create");
  const invite =
    url +
    "#join=" +
    (await host.locator(".room-code").innerText()).replace(/ /g, "");
  phase = "invalid code";
  await tap(third, "online");
  await third.locator("input").fill("bad");
  await tap(third, "join");
  await text(third, "eight letters");
  // Leave a previous seat remembered while losing a successful join response.
  await tap(guest, "online");
  await tap(guest, "create");
  await btn(guest, "ready").waitFor();
  await guest.reload();
  await btn(guest, "return").waitFor();
  await third.goto(invite);
  await tap(third, "join");
  await btn(third, "ready").waitFor();
  phase = "same tab invite and lost join";
  await guest.goto(invite);
  lostJoin = true;
  await tap(guest, "join");
  await text(guest, "Can’t connect");
  await tap(guest, "join");
  await btn(guest, "ready").waitFor();
  assert.equal(await guest.locator(".seats>div").count(), 3);
  phase = "duplicate tab";
  const copy = await page(c);
  await copy.goto(invite);
  await tap(copy, "join");
  await text(copy, "Already playing");
  await copy.close();
  phase = "reopen invite";
  await guest.close();
  guest = await page(c);
  await guest.goto(invite);
  await text(guest, "Rejoin");
  await tap(guest, "join");
  await btn(guest, "ready").waitFor();
  phase = "failed leave";
  failedLeave = true;
  await leave(guest);
  await guest.reload();
  departure.resolve();
  await tap(guest, "return");
  await btn(guest, "ready").waitFor();
  phase = "host gone before countdown";
  await host.close();

  phase = "full room without storage";
  const empty = await newContext();
  await empty.addInitScript(() =>
    Object.defineProperty(window, "localStorage", {
      get() {
        throw new Error("Denied");
      },
    }),
  );
  const other = await page(empty);
  await other.goto(invite);
  await tap(other, "join");
  await text(other, "room is full");
  phase = "take over";
  await btn(guest, "host").waitFor({ timeout: 47000 });
  await tap(guest, "host");
  await btn(guest, "release").waitFor();
  host = await page(a);
  await host.goto(url);
  await tap(host, "return");
  await btn(host, "ready").waitFor();
  await btn(guest, "release").waitFor({ state: "hidden" });
  console.log(
    "PASS lost join, duplicate tab, reopened invite, failed leave, absent host and full room",
  );
  phase = "leave and replacement";
  await leave(third);
  await third.close();
  await guest.locator(".seats>div").nth(2).waitFor({ state: "detached" });
  await tap(other, "join");
  await btn(other, "ready").waitFor();
  await Promise.all([guest, host, other].map((p) => tap(p, "ready")));
  await tap(guest, "launch");
  await Promise.all([guest, host, other].map((p) => btn(p, "jump").waitFor()));
  phase = "host disappears midrace and guest goes offline";
  await guest.close();
  offline = host;
  await btn(host, "rejoin").waitFor({ timeout: 17000 });
  offline = undefined;
  // The next successful poll can hide Rejoin before the tap arrives.
  await host.evaluate(() =>
    document.querySelector("[data-dash=rejoin]")?.click(),
  );
  await host.locator(".recovery[data-state=lost]").waitFor({ state: "hidden" });
  await btn(host, "jump").waitFor();
  phase = "return after refresh";
  await host.reload();
  await tap(host, "return");
  await btn(host, "jump").waitFor();
  await host.keyboard.press("Space");
  // Passing the first obstacle awards the first star, regardless of course length.
  await host
    .locator(".star-score b")
    .filter({ hasText: /^1\/23$/ })
    .waitFor();
  phase = "no false offline victory";
  offline = host;
  await other.locator(".dash-result").waitFor({ timeout: 114000 });
  assert.equal(await host.locator(".dash-result").count(), 0);
  await text(other, "Time’s up");
  await tap(other, "host");
  await btn(other, "rematch").waitFor();
  offline = undefined;
  await host.locator(".dash-result").waitFor();
  const standings = async (p) =>
    (await p.locator(".dash-result .seats").innerText()).replaceAll(
      " · You",
      "",
    );
  assert((await standings(host)) === (await standings(other)));
  await tap(other, "rematch");
  await btn(host, "ready").waitFor();
  await host.locator(".recap summary").tap();
  assert.equal(await host.locator(".recap div").count(), 3);
  phase = "free stale seat";
  other.once("dialog", (d) => d.accept());
  await tap(other, "release");
  await other.locator(".seats>div").nth(2).waitFor({ state: "detached" });
  assert.equal(failures.length, 0);
  console.log(
    "PASS midrace host loss, reload, denied storage, timeout, final results, rematch and release",
  );
} catch (e) {
  console.error("FAIL", phase, e.name, failures);
  process.exitCode = 1;
} finally {
  await b.close();
}
