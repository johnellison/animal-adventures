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
