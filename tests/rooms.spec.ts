import { expect, test } from "@playwright/test";
import { update, lifetime } from "../server/rooms.mjs";
import { standings, timeout } from "../src/climb";

function storage() {
  const rooms = new Map<string, { room: unknown; etag: string }>();
  return {
    async read(path: string) {
      return structuredClone(rooms.get(path));
    },
    async save(path: string, room: unknown, etag?: string) {
      if (rooms.get(path)?.etag !== etag) return false;
      rooms.set(path, {
        room: structuredClone(room),
        etag: String(Number(etag ?? 0) + 1),
      });
      return true;
    },
    async remove(path: string, etag: string) {
      return rooms.get(path)?.etag === etag && rooms.delete(path);
    },
  };
}

test("private rooms handle concurrent joins, race inputs, replay and closure", async () => {
  const store = storage();
  const [host, guest, third, other] = ["a", "b", "c", "d"].map((x) =>
    x.repeat(32),
  );
  await expect(update(store, { op: "create", key: host })).rejects.toThrow(
    /Refresh/,
  );
  const { code, course } = await update(store, {
    rules: 2,
    op: "create",
    key: host,
    dino: 1,
  });
  const send = (op: string, key: string, now = Date.now(), at?: number) =>
    update(store, { rules: 2, op, code, key, round: 1, dino: 1, at }, now);
  await Promise.all([send("join", guest), send("join", third)]);
  const lobby = await send("join", host);
  expect(lobby.me).toBe(1);
  expect(lobby.players?.map((p: { dino: number }) => p.dino).sort()).toEqual([
    0, 1, 2,
  ]);
  expect(JSON.stringify(lobby)).not.toContain(host);
  expect(lobby.players?.[0]).not.toHaveProperty("id");
  await expect(send("sync", other)).rejects.toThrow(/not found/);
  await expect(send("join", other)).rejects.toThrow(/full/);
  await expect(send("start", host)).rejects.toThrow(/ready/);
  const pick = (key: string, dino: number) =>
    update(store, { op: "choose", key, code, round: 1, dino });
  const previous = (await send("sync", guest)).me;
  expect((await pick(guest, 1)).me).toBe(previous);
  expect((await pick(host, previous)).me).toBe(previous);
  expect((await send("sync", guest)).me).toBe(1);
  await Promise.all([host, guest, third].map((key) => send("ready", key)));
  await expect(send("start", guest)).rejects.toThrow(/host/);
  const { start } = await send("start", host);
  expect((await pick(host, 1)).me).toBe(previous);
  await send("jump", host, start + 2050, 2000);
  await send("jump", host, start + 2150, 2000);
  await send("jump", host, start + 2200, 9000);
  const race = await send("jump", host, start + 9000, 4000);
  expect(race.players[0].jumps).toEqual([2000]);
  expect((await send("sync", guest)).course).toBe(course);
  expect((await send("sync", third)).course).toBe(course);
  const runners = standings(race.players, timeout, race.course);
  expect(runners[0].distance).toBeGreaterThan(runners[1].distance);
  expect(runners.every((r) => r.blocked)).toBe(true);
  await send("jump", host, start + 10050, 10000);
  const reordered = await send("jump", host, start + 10100, 8700);
  expect(reordered.players[0].jumps).toEqual([2000, 8700, 10000]);
  await expect(send("again", host, start + 5000)).rejects.toThrow(/Wait/);
  await send("leave", third);
  const again = await send("again", host, start + 56000);
  expect(again.course).not.toBe(course);
  expect(again.round).toBe(2);
  expect(again.players).toHaveLength(2);
  expect((await send("ready", host)).players[0]).toMatchObject({
    ready: false,
    jumps: [],
  });
  await expect(send("sync", guest, start + lifetime)).rejects.toThrow(/closed/);
  await send("leave", host);
  await expect(send("sync", guest)).rejects.toThrow(/closed/);
});

test("private seats survive absence, host succession, late writes and mixed versions", async () => {
  const store = storage();
  const keys = ["a", "b", "c", "d"].map((c) => c.repeat(32));
  const now = Date.now();
  const { code } = await update(
    store,
    { rules: 6, op: "create", key: keys[0] },
    now,
  );
  const send = (op: string, i: number, time = now, fields = {}) =>
    update(
      store,
      { rules: 6, key: keys[i], code, op, round: 1, ...fields },
      time,
    );
  await expect(send("join", 1, now, { rules: 4 })).rejects.toThrow(
    /Refresh|version/,
  );
  await send("join", 1);
  await send("join", 2);
  await expect(send("join", 3)).rejects.toThrow(/full/);
  await expect(send("join", 1, now, { rules: 2 })).rejects.toThrow(
    /version|not found/,
  );
  expect((await send("host", 1, now + 25000)).host).toBe(false);
  expect((await send("host", 1, now + 42000)).host).toBe(true);
  expect((await send("join", 0, now + 43000)).me).toBe(0);
  await expect(send("release", 1, now + 44000, { dino: 0 })).rejects.toThrow(
    /back/,
  );
  await send("release", 1, now + 44000, { dino: 2 });
  await expect(send("sync", 2, now + 45000)).rejects.toThrow(/closed/);
  await send("join", 3, now + 45000);
  for (const i of [0, 1, 3])
    await send("ready", i, now + 46000, { current: i === 3 ? 2 : i });
  const { start } = await send("start", 1, now + 47000);
  await expect(send("again", 1, start + 37500)).rejects.toThrow(/Wait/);
  await send("leave", 1, start + 39500);
  expect((await send("sync", 0, start + 40500)).host).toBe(true);
  expect((await send("sync", 0, start + 61000)).final).toBeUndefined();
  const result = await send("sync", 0, start + timeout + 2400);
  expect(result.final).toHaveLength(3);
  expect(result.final.every((row: { place: number }) => !row.place)).toBe(true);
  expect((await send("jump", 3, start + 57500, { at: 57000 })).final).toEqual(
    result.final,
  );
  await send("leave", 3, start + timeout + 3000);
  expect((await send("sync", 0, start + timeout + 4000)).final).toEqual(
    result.final,
  );
  const reset = await send("again", 0, start + timeout + 5000);
  expect(reset.players).toHaveLength(1);
  expect(reset.previous).toEqual([result.final]);
  expect(
    (await send("jump", 0, start + timeout + 6000, { at: 1234 })).players[0]
      .jumps,
  ).toEqual([]);
});

test("a cup commits each leg once, keeps finishers and returns to fresh picks", async () => {
  const store = storage();
  const keys = ["4", "5", "6"].map((c) => c.repeat(32));
  const { code } = await update(store, {
    rules: 6,
    op: "create",
    key: keys[0],
    cup: true,
  });
  let round = 1;
  const send = (i: number, op: string, now = Date.now(), fields = {}) =>
    update(store, { rules: 6, op, key: keys[i], round, code, ...fields }, now);
  await send(1, "join");
  await send(2, "join");
  await send(1, "choose", Date.now(), { dino: 0, current: 1 });
  await send(2, "choose", Date.now(), { dino: 0, current: 2 });
  await expect(
    send(0, "choose", Date.now(), { dino: 2, current: 0 }),
  ).rejects.toThrow(/swap/);
  const swapped = await send(0, "choose", Date.now(), {
    dino: 2,
    accept: true,
    current: 0,
  });
  expect(swapped.me).toBe(2);
  expect(
    swapped.players.every(
      (p: { wish?: number; ready: boolean }) =>
        p.wish === undefined && !p.ready,
    ),
  ).toBeTruthy();
  await expect(send(2, "ready", Date.now(), { current: 2 })).rejects.toThrow(
    /changed/,
  );
  await expect(
    send(2, "choose", Date.now(), { current: 2, dino: 1 }),
  ).rejects.toThrow(/changed/);
  for (let i = 0; i < 3; i++)
    await send(i, "ready", Date.now(), { current: 2 - i });
  let { start } = await send(0, "start");
  for (; round <= 3; round++) {
    const active = round === 1 ? [0, 1, 2] : [0, 1];
    // Identical periodic taps include standing jumps and all captures.
    for (let at = 1000; at < 91000; at += 1500) {
      for (const i of active) await send(i, "jump", start + at, { at });
    }
    const rows = (await send(0, "sync", start + timeout + 3000)).final;
    expect(rows).toHaveLength(active.length);
    expect(rows.every((p: { place: number }) => p.place === 1)).toBe(true);
    if (round === 1) await send(2, "leave", start + timeout + 3200);
    const remote = await send(1, "sync", start + timeout + 3400);
    expect(remote.final).toEqual(rows);
    expect(remote.history).toHaveLength(round);
    const next = await send(0, "again", start + timeout + 4000);
    expect(next.history).toHaveLength(round === 3 ? 0 : round);
    if (round === 3) {
      const late = await send(1, "sync", start + timeout + 4050);
      expect(late.previous).toEqual(remote.history);
    }
    expect(!!next.start).toBe(round !== 3);
    await expect(send(1, "leave", start + timeout + 4100)).rejects.toThrow(
      /changed/,
    );
    start = next.start;
  }
});

test("an old seat can reopen its invite without interrupting the old room", async () => {
  for (const rules of [2, 5]) {
    const store = storage(),
      key = "a".repeat(32),
      guest = "b".repeat(32);
    const { code } = await update(store, {
      rules,
      op: "create",
      key,
      dino: 2,
      cup: true,
    });
    const resume = { op: "join", rules: 6, code, resume: rules };
    await expect(update(store, { ...resume, key: guest })).rejects.toThrow(
      /not found/,
    );
    const first = await update(store, { ...resume, key });
    expect(first.me).toBe(2);
    expect(first.cup).toBe(rules === 5);
    const second = await update(store, { ...resume, key: guest, dino: 3 });
    expect(second.players.map((p: { dino: number }) => p.dino)).toEqual([2, 3]);
    expect(
      (await update(store, { op: "sync", rules, key, code })).players,
    ).toHaveLength(1);
    expect(
      (await update(store, { ...resume, key: "c".repeat(32) })).players,
    ).toHaveLength(3);
    await expect(
      update(store, { ...resume, key: "d".repeat(32) }),
    ).rejects.toThrow(/full/);
  }
});

test("cave protection changes only at the next race after the last player refreshes", async () => {
  const store = storage(),
    key = "a".repeat(32),
    guest = "b".repeat(32);
  const { code } = await update(store, {
    op: "create",
    rules: 6,
    key,
    shelter: true,
    cup: true,
  });
  const call = (op: string, k: string, now = Date.now(), shelter = true) =>
    update(
      store,
      {
        rules: 6,
        op,
        code,
        key: k,
        current: k === key ? 0 : 1,
        round: 1,
        shelter,
      },
      now,
    );
  await call("join", guest, Date.now(), false);
  await call("ready", key);
  await call("ready", guest);
  const start = await call("start", key);
  expect(start.shelter).toBe(false);
  expect((await call("join", guest)).shelter).toBe(false);
  await call("sync", guest, start.start + timeout + 2300);
  const next = await call("again", key, start.start + timeout + 3000);
  expect(next.shelter).toBe(true);
  // A tab with the previous client shares this seat. It clears the
  // saved key on every rejected join except for retryable Busy errors.
  await expect(call("join", key, next.start + 100, false)).rejects.toThrow(
    /Busy.*Refresh/,
  );
  const resumed = await call("join", key, next.start + 500);
  expect(resumed.host).toBe(true);
  expect(resumed.round).toBe(next.round);
  expect(resumed.shelter).toBe(true);
});

test("new pickups wait for every player to update and the next starting line", async () => {
  const store = storage(),
    key = "a".repeat(32),
    guest = "b".repeat(32);
  const current = { rules: 6, shelter: true, items: true };
  const { code } = await update(store, {
    ...current,
    op: "create",
    key,
    cup: true,
  });
  const send = (op: string, who: string, now = Date.now(), items = true) =>
    update(
      store,
      {
        ...current,
        op,
        code,
        key: who,
        round: 1,
        current: who === key ? 0 : 1,
        items,
      },
      now,
    );
  await send("join", guest, Date.now(), false);
  await send("ready", key);
  await send("ready", guest, Date.now(), false);
  const first = await send("start", key);
  expect(first.shelter).toBe(true);
  expect(first.items).toBe(false);
  expect((await send("join", guest, first.start + 500)).items).toBe(false);
  await send("sync", guest, first.start + timeout + 2200);
  const second = await send("again", key, first.start + timeout + 3000);
  expect(second.items).toBe(true);
  await expect(send("join", guest, second.start + 200, false)).rejects.toThrow(
    /Busy.*Refresh/,
  );
  expect((await send("join", guest, second.start + 600)).items).toBe(true);
});

test("rapid rules require items and every active seat at a starting line", async () => {
  for (const guest of [
    { items: false, rapid: true },
    { items: true, rapid: false },
    { items: true, rapid: true },
  ]) {
    const store = storage();
    const keys = ["a", "b", "c"].map((n) => n.repeat(32));
    const latest = { rules: 6, shelter: true, items: true, rapid: true };
    const { code } = await update(store, {
      ...latest,
      op: "create",
      key: keys[0],
      cup: true,
    });
    const send = (op: string, seat: number, now = Date.now(), support = {}) =>
      update(
        store,
        {
          ...latest,
          ...support,
          op,
          code,
          key: keys[seat],
          current: seat,
          round: 1,
        },
        now,
      );
    await send("join", 1);
    await send("join", 2, Date.now(), guest);
    for (const seat of [0, 1, 2]) await send("ready", seat);
    const first = await send("start", 0);
    const enabled = guest.items && guest.rapid;
    expect(first.items).toBe(guest.items);
    expect(first.rapid).toBe(enabled);
    // Upgrading the last seat keeps this leg's accepted input history intact.
    expect((await send("join", 2, first.start + 500)).rapid).toBe(enabled);
    for (const seat of [1, 2])
      await send("sync", seat, first.start + timeout + 2200);
    const next = await send("again", 0, first.start + timeout + 3000);
    expect(next.rapid).toBe(true);
    await expect(
      send("join", 1, next.start + 100, { rapid: false }),
    ).rejects.toThrow(/Busy.*Refresh/);
    expect((await send("join", 1, next.start + 600)).rapid).toBe(true);
  }
});
