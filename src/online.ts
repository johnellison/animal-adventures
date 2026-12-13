import type { Entrant } from "./climb";

export type Room = {
  code: string;
  version: number;
  course: number;
  round: number;
  start: number;
  me: number;
  host: boolean;
  players: Entrant[];
};
const keyName = "wild-atlas-race-seat";
export function previousCode() {
  try {
    return sessionStorage.getItem(keyName)?.split(":")[0] ?? "";
  } catch {
    return "";
  }
}
export function connectRoom(
  code: string,
  dino: number,
  notify: (message: string, fatal: boolean) => void,
) {
  let key = Array.from(crypto.getRandomValues(new Uint8Array(16)), (v) =>
    v.toString(16).padStart(2, "0"),
  ).join("");
  try {
    const [saved, token] = (sessionStorage.getItem(keyName) ?? "").split(":");
    if (saved === code && token) key = token;
  } catch {}
  let room: Room | undefined,
    closed = false,
    timer = 0,
    offset = 0,
    best = Infinity,
    lastSync = 0;
  const pending = new Set<number>();
  function elapsed() {
    return Math.floor(Date.now() + offset - (room?.start ?? 0));
  }
  async function call(op: string, at?: number, choice = dino) {
    const start = Date.now();
    const response = await fetch("/api/room", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        rules: 2,
        op,
        code,
        key,
        dino: choice,
        round: room?.round,
        at,
      }),
      cache: "no-store",
      signal: AbortSignal.timeout(9000),
    });
    const data = await response.json();
    const end = Date.now();
    if (!response.ok) throw new Error(data.error || "Unable to connect.");
    if (closed) return;
    // Estimate clock skew using the shortest network round trip, excluding
    // storage time on the server. Freeze it once the countdown ends.
    const network = end - start - (data.now - data.received);
    if (network < best && (!room?.start || elapsed() < 0)) {
      best = network;
      offset = (data.received - start + (data.now - end)) / 2;
    }
    if (!room || data.version >= room.version) {
      if (room && room.round !== data.round) {
        pending.clear();
        best = Infinity;
      }
      room = data;
      code = data.code;
    }
    lastSync = end;
  }
  function stop() {
    closed = true;
    window.clearTimeout(timer);
  }
  async function poll() {
    if (closed || !room) return;
    try {
      await call("sync");
    } catch (e) {
      if (closed) return;
      if (e instanceof Error && e.message.includes("Room not found")) {
        stop();
        notify("Room closed. Ask for a new code.", true);
        return;
      }
    }
    if (!closed)
      timer = window.setTimeout(
        poll,
        room.start && elapsed() < 53000 ? 200 : 850,
      );
  }
  async function open() {
    await call(code ? "join" : "create");
    if (closed || !room) return;
    try {
      sessionStorage.setItem(keyName, code + ":" + key);
    } catch {}
    timer = window.setTimeout(poll, 400);
  }
  async function move() {
    const at = elapsed();
    if (!room?.start || at < 0 || at >= 53000) return;
    pending.add(at);
    try {
      await call("jump", at);
    } catch {
      if (!closed && elapsed() - at < 2300)
        try {
          await call("jump", at);
        } catch {
          /* next poll reconciles */
        }
    } finally {
      pending.delete(at);
    }
  }
  function snapshot() {
    if (!room) return;
    const players = room.players.map((p) => {
      if (p.dino !== room!.me || !pending.size) return p;
      return {
        ...p,
        jumps: [...new Set([...p.jumps, ...pending])].sort((a, b) => a - b),
      };
    });
    return {
      ...room,
      players,
      ms: elapsed(),
      late: Date.now() - lastSync > 5500,
    };
  }
  function close() {
    stop();
    if (room) {
      try {
        sessionStorage.removeItem(keyName);
      } catch {}
      void call("leave").catch(() => {});
    }
  }
  return { open, move, snapshot, close, call };
}
