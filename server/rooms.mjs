import { createHash, randomInt } from "node:crypto";

import { score, timeout } from "../src/rules.mjs";

const heartbeat = 12000,
  absent = 40000;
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
      [2, 5, 6].includes(request.rules),
      "Refresh the game for the new trail.",
    );
  const id = createHash("sha256").update(key).digest("hex");
  const code = op === "create" ? newCode() : request.code;
  requireValue(
    typeof code === "string" && /^[A-HJ-NP-Z2-9]{8}$/.test(code),
    unavailable,
  );
  const path =
    (request.rules === 6
      ? "races/v6/"
      : request.rules === 5
        ? "races/v5/"
        : "races/") +
    code +
    ".json";
  for (let attempt = 0; attempt < 6; attempt++) {
    const saved = op === "create" ? null : await store.read(path);
    let room =
      op === "create"
        ? {
            created: now,
            rules: request.rules,
            cup: request.rules !== 2 && request.cup === true,
            history: [],
            course: randomInt(1000000),
            version: 0,
            round: 1,
            start: 0,
            players: [],
          }
        : saved?.room;
    // The first returning player can open a fresh lobby under the same
    // invite. Verify the old seat server-side. Never modify the old game,
    // assume a missing player's consent, or mix race events across rules.
    if (
      !room &&
      op === "join" &&
      request.rules === 6 &&
      [2, 5].includes(request.resume)
    ) {
      const source = await store.read(
        (request.resume === 5 ? "races/v5/" : "races/") + code + ".json",
      );
      const old = source?.room;
      const seat = old?.players.find((p) => p.id === id && !p.left);
      requireValue(
        seat &&
          (old.rules ?? 2) === request.resume &&
          now - old.created < lifetime,
        unavailable,
      );
      room = {
        created: now,
        rules: 6,
        cup: old.cup === true,
        history: [],
        course: randomInt(1000000),
        version: 0,
        round: 1,
        start: 0,
        players: [
          {
            id,
            seen: now,
            dino: seat.dino,
            ready: false,
            jumps: [],
            tunnels: [],
            shots: [],
            left: false,
          },
        ],
      };
    }
    requireValue(room && now - room.created < lifetime, unavailable);
    // Older rooms finish under their original rules. Do not mix clients.
    if (op === "join")
      requireValue(
        room.course !== undefined,
        "Ask the host to refresh and create a new room.",
      );
    const adventure = room.rules === 6;
    const modern = adventure || room.rules === 5;
    requireValue(
      modern
        ? request.rules === room.rules
        : (room.rules ?? 2) === 2 && (request.rules ?? 2) === 2,
      "Different race version. Refresh and make a new room.",
    );
    const roster = adventure ? [0, 1, 2, 3] : [0, 1, 2];
    const players = room.players;
    let me = players.find((p) => p.id === id);
    let changed = !saved;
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
        const available = roster.filter(
          (n) => !players.some((p) => p.dino === n),
        );
        me = {
          id,
          seen: now,
          dino: available.includes(dino) ? dino : available[0],
          ready: false,
          jumps: [],
          tunnels: [],
          shots: [],
          left: false,
        };
        players.push(me);
        changed = true;
      }
    }
    requireValue(me && !me.left, unavailable);
    if (modern && op === "leave")
      requireValue(round === room.round, "Race changed. Rejoin to leave.");
    if (
      modern &&
      !room.start &&
      round === room.round &&
      (op === "ready" || op === "choose")
    )
      requireValue(
        request.current === me.dino,
        "Your dinosaur changed. Check your pick again.",
      );
    // A refresh must not reinterpret shots in a race already underway.
    // Remember support at join and agree on physics only at a start line.
    if (adventure && (op === "create" || op === "join")) {
      const supported = request.shelter === true;
      const items = supported && request.items === true;
      const rapid = items && request.rapid === true;
      requireValue(
        !room.start ||
          ((!room.shelter || supported) &&
            (!room.items || items) &&
            (!room.rapid || rapid)),
        // The previous client retains the saved seat only for Busy errors.
        "Busy race. Refresh the game before rejoining.",
      );
      if (
        me.shelter !== supported ||
        me.items !== items ||
        me.rapid !== rapid
      ) {
        me.rapid = rapid;
        me.items = items;
        me.shelter = supported;
        changed = true;
      }
    }
    const away = (p) => modern && now - p.seen >= absent;
    if (modern && (!me.seen || now - me.seen >= heartbeat)) {
      me.seen = now;
      changed = true;
    }
    let host = me === players[0];
    // A missing host keeps their seat. Transfer only the start button.
    if (modern && (players[0].left || (op === "host" && away(players[0])))) {
      players.splice(players.indexOf(me), 1);
      players.unshift(me);
      host = changed = true;
    }
    const elapsed = now - room.start;
    // Commit the entire scorecard in one conditional write. Once committed,
    // no late move, stale poll or departure can change anyone's result.
    if (modern && room.start && !room.final && elapsed >= 58000) {
      const rows = score(
        players,
        room.course,
        !!room.shelter,
        !!room.items,
        !!room.rapid,
      );
      if (
        elapsed >= timeout + 2000 ||
        rows.every((row) =>
          row.place
            ? elapsed > row.ticks * 100 + 2100
            : players.find((p) => p.dino === row.dino).left,
        )
      ) {
        room.final = rows.map((row) => ({
          ...row,
          left: players.find((p) => p.dino === row.dino).left,
        }));
        if (room.cup) room.history.push(room.final);
        changed = true;
      }
    }
    if (
      op === "leave" &&
      host &&
      (!modern || players.every((p) => p === me || p.left))
    ) {
      if (await store.remove(path, saved.etag)) return { closed: true };
      continue;
    }
    if (
      modern &&
      op === "release" &&
      host &&
      !room.start &&
      round === room.round
    ) {
      const missing = players.find((p) => p.dino === dino);
      requireValue(missing && away(missing), "That racer is back!");
      players.splice(players.indexOf(missing), 1);
      for (const p of players) if (p.wish === dino) delete p.wish;
      changed = true;
    } else if (op === "leave") {
      if (room.start) {
        me.left = true;
        me.leftAt = Math.max(0, now - room.start);
      } else {
        players.splice(players.indexOf(me), 1);
        for (const p of players) if (p.wish === me.dino) delete p.wish;
      }
      changed = true;
    } else if (op === "choose" && !room.start && round === room.round) {
      requireValue(roster.includes(dino), "Choose a dinosaur.");
      const other = players.find((p) => p.dino === dino);
      if (modern)
        requireValue(
          !!request.accept ===
            (!!other && other !== me && other.wish === me.dino),
          "Picks changed. Check the swap again.",
        );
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
        players.length >= 2 && players.every((p) => p.ready && !away(p)),
        "Wait until everyone is ready.",
      );
      requireValue(
        now - room.created <
          lifetime - (room.cup ? 3 * (timeout + 15000) : timeout + 12000),
        "Room expiring. Create a new race.",
      );
      room.shelter = adventure && players.every((p) => p.shelter);
      room.items = room.shelter && players.every((p) => p.items);
      room.rapid = room.items && players.every((p) => p.rapid);
      room.start = Math.max(now, Date.now()) + 5500;
      changed = true;
    } else if (
      (op === "jump" || (adventure && (op === "tunnel" || op === "ice"))) &&
      room.start &&
      !room.final &&
      round === room.round
    ) {
      const elapsed = now - room.start;
      const times =
        op === "jump" ? me.jumps : op === "tunnel" ? me.tunnels : me.shots;
      const interval =
        room.course === undefined ? 1300 : op === "jump" ? 160 : 500;
      // A write can lose a storage race to a later input from the same
      // player. Keep both events in game-clock order when retrying.
      // Only accept fresh inputs. Scores and finish times are computed from
      // these events, never sent by players. Repeated submissions are harmless.
      if (
        Number.isInteger(at) &&
        at >= 0 &&
        at <= (modern ? timeout : 53000) &&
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
      requireValue(
        modern ? !!room.final : now - room.start >= 37000,
        "Wait for the last runner.",
      );
      const nextLeg =
        room.cup &&
        room.history.length < 3 &&
        players.filter((p) => !p.left).length >= 2;
      if (nextLeg)
        requireValue(
          players.filter((p) => !p.left && !away(p)).length >= 2,
          "Wait for another racer to reconnect.",
        );
      if (nextLeg)
        requireValue(
          now - room.created < lifetime - timeout - 12000,
          "Room expiring. Create a new race.",
        );
      // A host can reset faster than the next poll reaches every screen.
      // Retain one bounded, immutable recap until the next set finishes.
      if (modern && !nextLeg)
        room.previous = room.cup ? room.history : [room.final];
      if (room.cup && !nextLeg) room.history = [];
      delete room.final;
      room.round++;
      if (room.course !== undefined)
        room.course = (room.course + randomInt(1, 1000000)) % 1000000;
      room.start = nextLeg ? Math.max(now, Date.now()) + 5500 : 0;
      room.players = players.filter((p) => !p.left);
      room.shelter =
        !!nextLeg && adventure && room.players.every((p) => p.shelter);
      room.items = room.shelter && room.players.every((p) => p.items);
      room.rapid = room.items && room.players.every((p) => p.rapid);
      for (const p of room.players) {
        p.ready = !!nextLeg;
        delete p.leftAt;
        p.jumps = [];
        p.tunnels = [];
        p.shots = [];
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
      shelter: !!room.shelter,
      items: !!room.items,
      rapid: !!room.rapid,
      me: me.dino,
      host,
      final: room.final,
      cup: room.cup,
      history: room.history,
      previous: room.start ? undefined : room.previous,
      players: room.players.map(
        (
          { dino, jumps, tunnels, shots, ready, left, wish, leftAt, seen },
          index,
        ) => ({
          host: index === 0,
          away: away({ seen }),
          dino,
          jumps,
          tunnels,
          shots,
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
