import { createClient } from "./vendor/cloud.js";
import { url, key } from "./config.js";
export const db = url
  ? createClient(url, key, { auth: { detectSessionInUrl: false } })
  : null;
export let home = null,
  ready = false,
  offset = 0;
let channel,
  last = 0,
  signature = "",
  reading = false,
  retry,
  serial = 0;
export const now = () => Date.now() + offset;
export const events = new EventTarget();
function emit(type, detail) {
  events.dispatchEvent(new CustomEvent(type, { detail }));
}
export async function request(
  cmd,
  arg = "",
  rid = home?.id ?? null,
  expected = home?.rev ?? null,
) {
  const start = Date.now();
  const { data, error } = await db.rpc("planet_api", {
    cmd,
    rid,
    arg: String(arg),
    opid: crypto.randomUUID(),
    expected,
  });
  if (error) throw Error(error.message);
  if (data?.clock) offset = data.clock - (start + Date.now()) / 2;
  return data;
}
function apply(row) {
  if (row.id !== home?.id || row.rev < home.rev) return;
  home = row;
  emit("home", row);
}
export async function refresh() {
  if (!home || reading) return;
  reading = true;
  try {
    apply(await request("read"));
  } catch {
    emit("warn", "同步中断，联网后重试");
  } finally {
    reading = false;
  }
}
export async function change(cmd, arg, rev) {
  if (!ready) throw Error("连接恢复后再试");
  const id = home.id;
  try {
    const row = await request(cmd, arg, id, rev);
    if (home.id !== id) throw Error("已切换小岛");
    apply(row);
    send("update", { rev: row.rev });
    return row;
  } catch (e) {
    await refresh();
    throw e;
  }
}
export function send(kind, data) {
  if (!ready) return;
  channel
    .send({
      type: "broadcast",
      event: "game",
      payload: { kind, data, slot: home.slot },
    })
    .then((result) => {
      if (result !== "ok" && kind !== "move")
        emit("warn", "消息未确认，请重试");
    });
}
export function broadcast(data) {
  if (!ready || document.hidden) return;
  const t = performance.now(),
    s = JSON.stringify(data);
  if (t - last < (signature === s ? 4000 : 125)) return;
  signature = s;
  last = t;
  send("move", { ...data, rev: home.rev, stamp: now() });
}
export async function enter(row) {
  const current = ++serial;
  clearTimeout(retry);
  ready = false;
  if (channel) await db.removeChannel(channel);
  home = row;
  localStorage.setItem("planet.room", row.id);
  emit("home", row);
  emit("reset");
  await db.realtime.setAuth();
  if (current !== serial) return;
  channel = db.channel("island:" + row.id, {
    config: { private: true, broadcast: { ack: true, self: false } },
  });
  channel
    .on("broadcast", { event: "game" }, ({ payload: p }) => {
      if (current !== serial || p?.slot !== 1 - home.slot || !p.data) return;
      if (p.data.rev > home.rev) refresh();
      emit(p.kind === "move" ? "move" : "signal", p);
    })
    .subscribe((status) => {
      if (current !== serial) return;
      ready = status === "SUBSCRIBED";
      clearTimeout(retry);
      if (ready) {
        last = -5000;
        refresh();
      } else {
        emit("reset");
        retry = setTimeout(() => {
          if (current === serial && navigator.onLine) enter(home);
        }, 5500);
      }
    });
}
addEventListener("online", () => {
  if (home) enter(home);
});
addEventListener("offline", () => {
  ready = false;
  emit("reset");
});
document.addEventListener("visibilitychange", () => {
  if (!document.hidden && home) {
    if (ready) refresh();
    else enter(home);
  }
});
setInterval(() => {
  if (ready && !document.hidden) refresh();
}, 90000);
