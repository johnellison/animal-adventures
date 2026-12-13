import { createHash, randomInt } from "node:crypto";

const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
export const lifetime = 90 * 60 * 1000;
const newCode = () =>
  Array.from({ length: 8 }, () => alphabet[randomInt(alphabet.length)]).join(
    "",
  );
export class RoomError extends Error {}
function requireValue(ok, message) {
  if (!ok) throw new RoomError(message);
}
const unavailable =
  "Room not found or closed. Check the code or ask for a new one.";

// The room code admits a new player. Only the private session key permits
// controlling that seat. Never include a key or its hash in a response.
export async function update(store, request, now = Date.now()) {
  const { op, key, dino, round, at } = request;
  requireValue(
    typeof key === "string" && /^[0-9a-f]{32}$/.test(key),
    "Invalid session.",
  );
  if (op === "create" || op === "join")
    requireValue(
      request.rules === 2,
      "Refresh Wild Atlas for the dragon race.",
    );
  const id = createHash("sha256").update(key).digest("hex");
  const code = op === "create" ? newCode() : request.code;
  requireValue(
    typeof code === "string" && /^[A-HJ-NP-Z2-9]{8}$/.test(code),
    unavailable,
  );
  const path = "races/" + code + ".json";
  for (let attempt = 0; attempt < 6; attempt++) {
    const saved = op === "create" ? null : await store.read(path);
    const room =
      op === "create"
        ? {
            created: now,
            course: randomInt(1000000),
            version: 0,
            round: 1,
            start: 0,
            players: [],
          }
        : saved?.room;
    requireValue(room && now - room.created < lifetime, unavailable);
    // Older rooms finish under their original rules. Do not mix clients.
    if (op === "join")
      requireValue(
        room.course !== undefined,
        "Ask the host to refresh and create a new room.",
      );
    const players = room.players;
    let me = players.find((p) => p.id === id);
    let changed = false;
    if (op === "create" || op === "join") {
      if (!me) {
        requireValue(
          !room.start,
          "Race already started. Join after the finish.",
        );
        requireValue(
          players.length < 3,
          "All three racers are here. This room is full.",
        );
        const available = [0, 1, 2].filter(
          (n) => !players.some((p) => p.dino === n),
        );
        me = {
          id,
          dino: available.includes(dino) ? dino : available[0],
          ready: false,
          jumps: [],
          left: false,
        };
        players.push(me);
        changed = true;
      }
    }
    requireValue(me && !me.left, unavailable);
    const host = me === players[0];
    if (op === "leave" && host) {
      if (await store.remove(path, saved.etag)) return { closed: true };
      continue;
    }
    if (op === "leave") {
      if (room.start) {
        me.left = true;
        me.leftAt = Math.max(0, now - room.start);
      } else {
        players.splice(players.indexOf(me), 1);
        for (const p of players) if (p.wish === me.dino) delete p.wish;
      }
      changed = true;
    } else if (op === "choose" && !room.start && round === room.round) {
      requireValue([0, 1, 2].includes(dino), "Choose a dinosaur.");
      const other = players.find((p) => p.dino === dino);
      if (other && other !== me && other.wish !== me.dino) {
        me.wish = dino;
        me.ready = false;
      } else {
        // A taken dinosaur can only be swapped by mutual agreement.
        const previous = me.dino;
        if (other && other !== me) {
          other.dino = previous;
          other.ready = false;
          delete other.wish;
        }
        me.dino = dino;
        me.ready = false;
        delete me.wish;
        if (previous !== dino)
          for (const p of players)
            if (p.wish === previous || p.wish === dino) delete p.wish;
      }
      changed = true;
    } else if (op === "ready" && !room.start && round === room.round) {
      if (!me.ready) {
        delete me.wish;
        me.ready = true;
        changed = true;
      }
    } else if (op === "start" && !room.start && round === room.round) {
      requireValue(host, "Only the host can start.");
      requireValue(
        players.length >= 2 && players.every((p) => p.ready),
        "Wait until everyone is ready.",
      );
      requireValue(
        now - room.created < lifetime - 65000,
        "Room expiring. Create a new race.",
      );
      room.start = Date.now() + 5500;
      changed = true;
    } else if (op === "jump" && room.start && round === room.round) {
      const elapsed = now - room.start;
      const times = me.jumps;
      const interval = room.course === undefined ? 1300 : 160;
      // A write can lose a storage race to a later input from the same
      // player. Keep both events in game-clock order when retrying.
      // Only accept fresh inputs. Scores and finish times are computed from
      // these events, never sent by players. Repeated submissions are harmless.
      if (
        Number.isInteger(at) &&
        at >= 0 &&
        at <= 53000 &&
        at >= elapsed - (room.course === undefined ? 3000 : 2000) &&
        at <= elapsed + 500 &&
        times.every((other) => Math.abs(at - other) >= interval)
      ) {
        times.push(at);
        times.sort((a, b) => a - b);
        changed = true;
      }
    } else if (op === "again" && room.start && round === room.round) {
      requireValue(host, "Only the host can reset the room.");
      requireValue(now - room.start >= 37000, "Wait for the last runner.");
      room.round++;
      if (room.course !== undefined)
        room.course = (room.course + randomInt(1, 1000000)) % 1000000;
      room.start = 0;
      room.players = players.filter((p) => !p.left);
      for (const p of room.players) {
        p.ready = false;
        p.jumps = [];
      }
      changed = true;
    }
    if (changed) {
      room.version++;
      if (!(await store.save(path, room, saved?.etag))) continue;
    }
    if (op === "leave") return { closed: true };
    return {
      code,
      version: room.version,
      course: room.course,
      round: room.round,
      start: room.start,
      me: me.dino,
      host,
      players: room.players.map(
        ({ dino, jumps, ready, left, wish, leftAt }) => ({
          dino,
          jumps,
          ready,
          left,
          wish,
          leftAt,
        }),
      ),
    };
  }
  throw new RoomError("Busy race. Try again.");
}
