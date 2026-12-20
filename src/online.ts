import { timeout, type Entrant, type Score } from "./climb";

export type Room = {
  code: string;
  version: number;
  shelter?: boolean;
  items?: boolean;
  rapid?: boolean;
  course: number;
  round: number;
  start: number;
  me: number;
  host: boolean;
  players: Entrant[];
  final?: (Score & { left: boolean })[];
  cup: boolean;
  history: Score[][];
  previous?: Score[][];
};
const keyName = "dash-seat-v6";
let memory = "";
let leaving: Promise<void> | undefined;
// Keep a pending seat even if another invite was previously active.
// Expired entries are ignored on read and pruned at the next write.
// An explicit Rejoin can carry the old tab's private seat into the new
// lobby. Do not clear a previous seat until the new server confirms it.
function priorSeats() {
  let saved = "",
    tab = "";
  try {
    saved = localStorage.getItem("dash-seat-v5") ?? "";
  } catch {}
  try {
    tab = sessionStorage.getItem("wild-atlas-race-seat") ?? "";
  } catch {}
  return [
    ...saved.split("|").filter((x) => Number(x.split(":")[2]) > Date.now()),
    tab,
  ].filter((x) => /^[A-HJ-NP-Z2-9]{8}:[0-9a-f]{32}(:[0-9]+)?$/.test(x));
}
function seats() {
  let saved = memory;
  try {
    saved = localStorage.getItem(keyName) ?? "";
  } catch {}
  return saved.split("|").filter((value) => {
    const [code, key, expires] = value.split(":");
    return (
      /^[A-HJ-NP-Z2-9]{8}$/.test(code) &&
      /^[0-9a-f]{32}$/.test(key) &&
      Number(expires) > Date.now()
    );
  });
}
function remember(value: string) {
  memory = value;
  try {
    if (value) localStorage.setItem(keyName, value);
    else localStorage.removeItem(keyName);
  } catch {
    /* This tab can still race. */
  }
}
export function previousCode() {
  return leaving ? "" : ((seats()[0] ?? priorSeats()[0])?.split(":")[0] ?? "");
}
class RoomFailure extends Error {}
export function connectRoom(
  code: string,
  dino: number,
  notify: (message: string, fatal: boolean) => void,
  cup = false,
) {
  const prior = code && priorSeats().find((s) => s.startsWith(code + ":"));
  const key =
    (code &&
      seats()
        .find((s) => s.startsWith(code + ":"))
        ?.split(":")[1]) ||
    (prior && prior.split(":")[1]) ||
    Array.from(crypto.getRandomValues(new Uint8Array(16)), (v) =>
      v.toString(16).padStart(2, "0"),
    ).join("");
  let room: Room | undefined,
    closed = false,
    timer = 0,
    offset = 0,
    best = Infinity,
    lastSync = 0,
    lastReceived = 0,
    lastMove = { jump: -Infinity, ice: -Infinity, tunnel: -Infinity },
    missedUntil = 0;
  let unlock: (() => void) | undefined;
  const pending = {
    jumps: new Set<number>(),
    shots: new Set<number>(),
    tunnels: new Set<number>(),
  };
  const elapsed = () => Math.floor(Date.now() + offset - (room?.start ?? 0));
  const forget = () => {
    remember(
      seats()
        .filter((s) => !s.startsWith(code + ":" + key + ":"))
        .join("|"),
    );
  };
  const save = () =>
    remember(
      [
        code + ":" + key + ":" + (Date.now() + 5400000),
        ...seats().filter((s) => !s.startsWith(code + ":")),
      ].join("|"),
    );
  async function call(op: string, at?: number, choice = dino, accept = false) {
    const start = Date.now();
    let data;
    try {
      const response = await fetch("/api/room", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          rules: 6,
          shelter: true,
          items: true,
          rapid: true,
          resume:
            op === "join" && prior && prior.split(":")[1] === key
              ? prior.split(":").length === 3
                ? 5
                : 2
              : undefined,
          cup,
          op,
          code,
          key,
          dino: choice,
          current: room?.me,
          round: room?.round,
          at,
          accept,
        }),
        cache: "no-store",
        signal: AbortSignal.timeout(
          op === "jump" || op === "ice" ? 1350 : 6500,
        ),
      });
      data = await response.json();
      if (!response.ok && response.status === 400)
        throw new RoomFailure(data.error);
      if (!response.ok) throw new Error();
    } catch (e) {
      if (e instanceof RoomFailure) throw e;
      throw new Error("Can’t connect. Check your signal and try again.");
    }
    if (op === "leave") {
      forget();
      return;
    }
    if (
      closed ||
      (room &&
        (data.version < room.version ||
          (data.version === room.version && data.received < lastReceived)))
    )
      return;
    lastReceived = data.received;
    const end = Date.now();
    if (room && room.round !== data.round) {
      for (const list of Object.values(pending)) list.clear();
      best = Infinity;
      lastMove = { jump: -Infinity, ice: -Infinity, tunnel: -Infinity };
      missedUntil = 0;
    }
    const network = end - start - (data.now - data.received);
    if (network < best && (!room?.start || elapsed() < 0)) {
      best = network;
      offset = (data.received - start + data.now - end) / 2;
    }
    room = data;
    code = data.code;
    lastSync = end;
  }
  function stop() {
    closed = true;
    window.clearTimeout(timer);
    unlock?.();
  }
  async function poll() {
    if (closed || !room) return;
    try {
      await call("sync");
    } catch (e) {
      if (closed) return;
      if (e instanceof RoomFailure && /not found|version/.test(e.message)) {
        forget();
        stop();
        notify("Room closed. Ask for a new code.", true);
        return;
      }
    }
    if (!closed)
      timer = window.setTimeout(poll, room.start && !room.final ? 200 : 850);
  }
  async function open() {
    await leaving;
    // One active driver per browser profile, including duplicated tabs.
    if (navigator.locks)
      await new Promise<void>((resolve, reject) => {
        void navigator.locks
          .request(keyName, { ifAvailable: true }, (lock) => {
            if (!lock) {
              reject(
                new Error("Already playing here. Return to your race tab."),
              );
              return;
            }
            return new Promise<void>((release) => {
              unlock = release;
              resolve();
            });
          })
          .catch(reject);
      });
    try {
      // Persist before joining so a lost response cannot strand this seat.
      if (code) save();
      await call(code ? "join" : "create");
      if (closed || !room) return;
      save();
      if (prior && prior.split(":")[1] === key) {
        try {
          if (sessionStorage.getItem("wild-atlas-race-seat") === prior)
            sessionStorage.removeItem("wild-atlas-race-seat");
          const old = localStorage.getItem("dash-seat-v5");
          if (old?.split("|").includes(prior))
            localStorage.setItem(
              "dash-seat-v5",
              old
                .split("|")
                .filter((x) => x !== prior)
                .join("|"),
            );
        } catch {}
      }
      timer = window.setTimeout(poll, 400);
    } catch (e) {
      if (e instanceof RoomFailure && !/Busy/.test(e.message)) forget();
      stop();
      throw e;
    }
  }
  function move(op: "jump" | "tunnel" | "ice" = "jump") {
    const kind = op === "jump" ? "jumps" : op === "ice" ? "shots" : "tunnels";
    const at = elapsed();
    if (
      !room?.start ||
      room.final ||
      at < 0 ||
      at >= timeout ||
      at - lastMove[op] < (op === "jump" ? 160 : 500)
    )
      return false;
    lastMove[op] = at;
    pending[kind].add(at);
    void sendMove(op, kind, at, room.round);
    return true;
  }
  async function sendMove(
    op: "jump" | "tunnel" | "ice",
    kind: keyof typeof pending,
    at: number,
    round: number,
  ) {
    try {
      for (
        let retry = 0;
        retry < 3 && !closed && room?.round === round && elapsed() - at < 1950;
        retry++
      ) {
        try {
          await call(op, at);
          break;
        } catch {
          await new Promise((resolve) =>
            setTimeout(resolve, 230 * (retry + 1)),
          );
        }
      }
    } finally {
      if (!closed && room?.round === round) {
        pending[kind].delete(at);
        if (
          !room.players.find((p) => p.dino === room!.me)?.[kind]?.includes(at)
        )
          missedUntil = Date.now() + 2000;
      }
    }
  }
  function snapshot() {
    if (!room) return;
    const players = room.players.map((p) => {
      if (p.dino !== room!.me || room!.final) return p;
      const copy = { ...p };
      for (const kind of ["jumps", "tunnels", "shots"] as const) {
        if (pending[kind].size)
          copy[kind] = [
            ...new Set([...(p[kind] ?? []), ...pending[kind]]),
          ].sort((a, b) => a - b);
      }
      return copy;
    });
    return {
      ...room,
      players,
      ms: elapsed(),
      late: Date.now() - lastSync > 4200,
      lost: Date.now() - lastSync > 12000,
      missed: Date.now() < missedUntil,
    };
  }
  function close() {
    if (closed) return;
    if (!room) {
      stop();
      return;
    }
    // Keep the stored seat and browser lock through the acknowledgement.
    // An interrupted departure can still rejoin after a reload.
    closed = true;
    window.clearTimeout(timer);
    leaving = call("leave")
      .catch(() => {})
      .finally(() => {
        leaving = undefined;
        unlock?.();
      });
  }
  return { open, move, snapshot, close, call, stop };
}
