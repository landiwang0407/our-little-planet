import { atmosphere } from "./effects.js";
import * as T from "./vendor/three.js";
import {
  actor,
  part,
  group,
  brick,
  pole,
  flower,
  cream,
  brown,
  pink,
  gold,
} from "./models.js";
import { island, spots } from "./island.js";
import * as net from "./online.js";
const $ = (s) => document.querySelector(s),
  canvas = $("#world"),
  renderer = new T.WebGLRenderer({ canvas, antialias: true, alpha: false }),
  scene = new T.Scene(),
  camera = new T.PerspectiveCamera(46, 1, 0.08, 100);
const sun = new T.DirectionalLight(0xffeed4, 2.04),
  sky = new T.HemisphereLight(0xfffbef, 0xffd1bf, 1.78);
sun.position.set(-8, 16, 7);
sun.castShadow = true;
sun.shadow.mapSize.set(1024, 1024);
Object.assign(sun.shadow.camera, {
  left: -16,
  right: 16,
  top: 16,
  bottom: -16,
  near: 0.5,
  far: 50,
});
sun.shadow.normalBias = 0.032;
sun.shadow.bias = -0.0004;
scene.add(sky, sun);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = T.PCFSoftShadowMap;
scene.background = new T.Color(0xade4f5);
scene.fog = new T.FogExp2(0xbceaf2, 0.022);
const effects = atmosphere(scene),
  world = island(scene),
  cat = actor(scene, true),
  plants = group(scene),
  decor = group(scene);
let player,
  peer,
  profile,
  remote,
  peerStyle,
  save,
  action = "",
  until = 0,
  petAct = "",
  petEnd = 0,
  pair,
  goal,
  callback;
let yaw = 0,
  tilt = 0.48,
  zoom = 7.65,
  ratio = Math.min(
    matchMedia("(pointer:coarse)").matches ? 1.15 : 1.5,
    devicePixelRatio,
  ),
  speed = 0,
  elapsed = 0;
export const position = new T.Vector3(0, 0, 1.55);
cat.root.position.set(1, 0, 1.9);
export function dress(p) {
  profile = p;
  const a = player?.root.rotation.y || 0;
  if (player) scene.remove(player.root);
  player = actor(scene, false, p.hair, p.color);
  player.root.rotation.y = a;
}
export function update(r) {
  save = r;
  world.items.forEach((m, i) => (m.visible = !r.stars.includes(i)));
  plants.clear();
  decor.clear();
  r.beds.forEach((b, i) => {
    if (b)
      flower(
        plants,
        2.36 + i,
        0.09,
        -1,
        [pink, 0xfff5f5, 0xab7ef5][b[0]],
      ).userData.b = b;
  });
  for (let [k, v] of Object.entries(r.furniture)) {
    const [i, a] = v.split(",").map(Number),
      g = group(
        decor,
        -4.3 + (i % 3) * 1.42,
        0,
        -1.9 + Math.floor(i / 3) * 1.3,
      );
    g.rotation.y = (a * Math.PI) / 2;
    if (k === "0") {
      part(g, pink, 0, 0.381, 0, 0.625, 0.22, 0.37);
      part(g, pink, 0, 0.638, -0.293, 0.631, 0.389, 0.155);
      for (let s of [-1, 1])
        part(g, cream, s * 0.53, 0.5, 0, 0.135, 0.195, 0.4);
    }
    if (k === "1") {
      pole(g, brown, 0, 0.44, 0, 0.14, 0.8);
      pole(g, 0xffc384, 0, 0.77, 0, 0.5, 0.143);
      flower(g, 0, 0.85, 0, pink);
    }
    if (k === "2") {
      pole(g, brown, 0, 0.73, 0, 0.069, 1.46);
      part(g, gold, 0, 1.47, 0, 0.35, 0.32, 0.35);
      pole(g, brown, 0, 0.062, 0, 0.29, 0.118);
    }
  }
  let night = r.weather === 2;
  sky.intensity = night ? 0.73 : 1.78;
  sun.intensity = [2.04, 1.55, 0.48, 0.72, 1.24][r.weather];
  sun.color.set([0xffeed4, 0xff9462, 0xa1b6ff, 0xc4dbff, 0xffffff][r.weather]);
  scene.background.set(
    [0xade4f5, 0xffb395, 0x243567, 0x8fa9c1, 0xe3f3ff][r.weather],
  );
  scene.fog.color.copy(scene.background);
}
export function animate(a, ms = 2500) {
  action = a;
  until = net.now() + ms;
}
export function pet(a) {
  petAct = a;
  petEnd = net.now() + 2600;
}
export function together(d) {
  pair = d;
  goal = null;
}
export function online() {
  return !!remote && performance.now() - remote.rx < 11000 && net.ready;
}
net.events.addEventListener("reset", () => {
  remote = null;
  pair = null;
  if (peer) peer.root.visible = false;
});
net.events.addEventListener("move", ({ detail: { data: d } }) => {
  if (
    ![d.x, d.z, d.y, d.a, d.v, d.stamp, d.hair, d.color].every(
      Number.isFinite,
    ) ||
    Math.hypot(d.x, d.z) > 15 ||
    d.stamp < remote?.stamp
  )
    return;
  const style = d.hair + ":" + d.color;
  if (peerStyle !== style) {
    if (peer) scene.remove(peer.root);
    peer = actor(scene, false, d.hair, d.color);
    peerStyle = style;
  }
  if (!online()) peer.root.position.set(d.x, d.y, d.z);
  remote = { ...d, rx: performance.now() };
  peer.root.visible = true;
});
function pose(m, t, v, a) {
  const wave = Math.sin(t * 11) * Math.min(1, v / 3),
    dance = a === "跳舞",
    sit = ["野餐", "秋千", "坐下", "观星"].includes(a);
  m.body.position.y =
    Math.abs(wave) * 0.089 +
    (dance
      ? 0.16 * Math.abs(Math.sin(t * 6))
      : sit
        ? -0.275
        : Math.sin(t * 3) * 0.014);
  m.body.rotation.x = a === "拥抱" ? -0.055 : 0;
  m.body.rotation.z = dance ? 0.19 * Math.sin(t * 6) : 0;
  m.head.rotation.z = Math.sin(t * 2) * 0.038;
  m.head.rotation.x = a === "观星" ? -0.58 : Math.sin(t * 3) * 0.029;
  if (a === "拥抱") m.head.rotation.z = 0.19;
  m.eyes.forEach(
    (e) =>
      (e.scale.y = t % 4 < 0.13 || a === "拥抱" || a === "睡觉" ? 0.09 : 1),
  );
  m.limbs.forEach((l, i) => {
    const s = i < 2 ? -1 : 1;
    l.scale.y = i % 2 && ["拥抱", "击掌"].includes(a) ? 1.63 : 1;
    l.rotation.x =
      i % 2
        ? a === "拥抱" || a === "击掌" || a === "钓鱼"
          ? -1.38
          : wave * s * 0.59
        : sit
          ? -1.42
          : -wave * s * 0.78;
    l.rotation.z =
      i % 2
        ? s *
          (dance
            ? 1.7 + 0.68 * Math.sin(t * 6)
            : a === "挥手" && i === 3
              ? 2.44 + Math.sin(t * 13) * 0.42
              : a === "牵手"
                ? 0.97
                : 0.14)
        : 0;
  });
}
const keys = new Set(),
  stick = $("#stick"),
  joy = new T.Vector2(),
  points = new Map();
addEventListener("keydown", (e) => {
  if (!$("#panel").open) {
    keys.add(e.code);
    if (e.code === "Space") animate("跳", 620);
    if (e.code === "KeyE") $("#act").click();
  }
});
addEventListener("keyup", (e) => keys.delete(e.code));
addEventListener("blur", () => {
  keys.clear();
  joy.set(0, 0);
  points.clear();
});
stick.onpointerdown = (e) => {
  stick.setPointerCapture(e.pointerId);
  stick.onpointermove(e);
};
stick.onpointermove = (e) => {
  if (!stick.hasPointerCapture(e.pointerId)) return;
  const b = stick.getBoundingClientRect();
  joy
    .set(e.clientX - b.left - b.width / 2, e.clientY - b.top - b.height / 2)
    .divideScalar(b.width * 0.32)
    .clampLength(0, 1);
  stick.firstChild.style.transform =
    "translate(" + joy.x * 30 + "px," + joy.y * 30 + "px)";
};
stick.onlostpointercapture = () => {
  joy.set(0, 0);
  stick.firstChild.style.transform = "";
};
const pinch = () => {
  let [a, b] = points.values();
  return Math.hypot(a.x - b.x, a.y - b.y);
};
canvas.onpointerdown = (e) => {
  canvas.setPointerCapture(e.pointerId);
  points.set(e.pointerId, { x: e.clientX, y: e.clientY, dist: 0 });
};
canvas.onpointermove = (e) => {
  let p = points.get(e.pointerId);
  if (!p) return;
  let dx = e.clientX - p.x,
    dy = e.clientY - p.y,
    old = points.size === 2 ? pinch() : 0;
  p.dist += Math.abs(dx) + Math.abs(dy);
  p.x += dx;
  p.y += dy;
  if (old) {
    zoom = T.MathUtils.clamp(zoom + (old - pinch()) * 0.026, 3.6, 15);
    for (let q of points.values()) q.dist = 99;
  } else {
    yaw -= dx * 0.007;
    tilt = T.MathUtils.clamp(tilt + dy * 0.005, 0.19, 1.28);
  }
};
canvas.onpointercancel = (e) => points.delete(e.pointerId);
canvas.onwheel = (e) =>
  (zoom = T.MathUtils.clamp(zoom + e.deltaY * 0.009, 3.6, 15));
canvas.onpointerup = (e) => {
  let q = points.get(e.pointerId);
  points.delete(e.pointerId);
  if (!q || q.dist > 9) return;
  const ray = new T.Raycaster();
  ray.setFromCamera(
    { x: (q.x / innerWidth) * 2 - 1, y: 1 - (q.y / innerHeight) * 2 },
    camera,
  );
  if (ray.intersectObject(cat.root, true).length) return callback("猫咪");
  let h = ray.intersectObjects(world.targets, false)[0];
  if (h) return travel(h.object.userData.name);
  const v = ray.ray.intersectPlane(
    new T.Plane(new T.Vector3(0, 1, 0), 0),
    new T.Vector3(),
  );
  if (v && v.length() < 13.2) goal = { x: v.x, z: v.z };
};
export function travel(name) {
  let [, x, z] = spots.find((s) => s[0] === name);
  position.set(x, 0, z);
  yaw = 0;
  goal = null;
  callback(name);
}
function resize() {
  camera.aspect = innerWidth / innerHeight;
  camera.fov = camera.aspect < 0.8 ? 56 : 45;
  camera.updateProjectionMatrix();
  renderer.setPixelRatio(ratio);
  renderer.setSize(innerWidth, innerHeight, false);
}
addEventListener("resize", resize);
resize();
const distance = (x, z) => Math.hypot(x - position.x, z - position.z);
export function networkStats() {
  return {
    peer: online() ? peer.root.position.toArray() : null,
    act: remote?.act,
    triangles: renderer.info.render.triangles,
    calls: renderer.info.render.calls,
    ratio,
  };
}
function free(x, z) {
  return (
    Math.hypot(x, z) < 13.12 &&
    !world.blocks.some(([u, v, r]) => Math.hypot(x - u, z - v) < r)
  );
}
export function photo() {
  renderer.render(scene, camera);
  const link = document.createElement("a");
  link.href = canvas.toDataURL();
  link.download = "planet.png";
  link.click();
}
let last = 0,
  count = 0,
  windowStart = 0;
export function start(onAction) {
  callback = onAction;
  renderer.setAnimationLoop(frame);
}
function frame(ms) {
  const dt = Math.min(0.05, (ms - last) / 1000),
    t = ms / 1000,
    now = net.now();
  last = ms;
  elapsed += dt;
  if (ms - windowStart > 2500) {
    const fps = (count * 1000) / (ms - windowStart);
    if (count > 12 && fps < 31 && ratio > 0.76) {
      ratio = Math.max(0.75, ratio - 0.15);
      resize();
    }
    count = 0;
    windowStart = ms;
  }
  count++;
  if (now > until) action = "";
  if (pair && now > pair.at + 5500) {
    pair = null;
    if (!free(position.x, position.z)) position.set(0, 0, 1.55);
  }
  let v = new T.Vector2(
    Number(keys.has("KeyD")) - Number(keys.has("KeyA")),
    Number(keys.has("KeyS")) - Number(keys.has("KeyW")),
  )
    .add(joy)
    .clampLength(0, 1)
    .rotateAround(new T.Vector2(), -yaw);
  if (v.length()) goal = null;
  if (goal) {
    if (distance(goal.x, goal.z) < 0.14) goal = null;
    else v.set(goal.x - position.x, goal.z - position.z).normalize();
  }
  if ($("#panel").open || pair) v.set(0, 0);
  speed = v.length() * 4.3;
  if (speed) {
    const x = position.x + v.x * 4.3 * dt,
      z = position.z + v.y * 4.3 * dt;
    if (free(x, position.z)) position.x = x;
    if (free(position.x, z)) position.z = z;
    const delta = Math.atan2(v.x, v.y) - player.root.rotation.y;
    player.root.rotation.y +=
      Math.atan2(Math.sin(delta), Math.cos(delta)) * (1 - Math.exp(-17 * dt));
    if (action !== "跳") action = "";
  }
  position.y =
    action === "跳"
      ? Math.max(0, 0.88 * Math.sin((Math.PI * (until - now)) / 620))
      : 0;
  let a = action;
  if (pair && now >= pair.at) {
    a = pair.a;
    let side = save.slot ? 1 : -1,
      face = ["拥抱", "击掌"].includes(a);
    position.set(
      pair.x + side * (a === "拥抱" ? 0.54 : face ? 0.65 : 0.65),
      0,
      pair.z,
    );
    player.root.rotation.y = face ? (-side * Math.PI) / 2 : 0;
  }
  world.swing.rotation.x = a === "秋千" ? 0.45 * Math.sin(now * 0.0025) : 0;
  if (a === "秋千")
    position.set(
      6 + (pair ? (save.slot ? 0.43 : -0.43) : 0),
      2.47 - 2 * Math.cos(world.swing.rotation.x),
      5 - 2 * Math.sin(world.swing.rotation.x),
    );
  player.root.position.copy(position);
  pose(player, now / 1000, speed, a);
  const round = (n) => Math.round(n * 100) / 100;
  net.broadcast({
    x: round(position.x),
    z: round(position.z),
    y: round(position.y),
    a: round(player.root.rotation.y),
    v: round(speed),
    act: a,
    ...profile,
  });
  if (peer) {
    peer.root.visible = online();
    if (online()) {
      let d = remote,
        lead = Math.min(0.14, Math.max(0, (now - d.stamp) / 1000)) * d.v,
        k = 1 - Math.exp(-16 * dt);
      peer.root.position.lerp(
        new T.Vector3(
          d.x + lead * Math.sin(d.a),
          d.y,
          d.z + lead * Math.cos(d.a),
        ),
        k,
      );
      let diff = d.a - peer.root.rotation.y;
      peer.root.rotation.y += k * Math.atan2(Math.sin(diff), Math.cos(diff));
      pose(peer, now / 1000, d.v, d.act);
    }
  }
  let anchor = save.slot === 1 && online() ? peer.root.position : position;
  let cp = cat.root.position,
    dx = (pair ? pair.x + 2.04 : anchor.x) - cp.x,
    dz = (pair ? pair.z + 0.43 : anchor.z) - cp.z,
    dist = Math.hypot(dx, dz);
  if (now > petEnd) petAct = "";
  const follow = dist > (pair ? 0.18 : 1.59) && petAct !== "睡觉";
  if (follow) {
    let k = Math.min(dt * 5, dist - (pair ? 0.12 : 1.4)) / dist;
    cp.x += dx * k;
    cp.z += dz * k;
    cat.root.rotation.y = Math.atan2(dx, dz);
  }
  pose(cat, t, follow ? 3 : 0, petAct);
  cat.tail.rotation.z = Math.sin(t * 5) * 0.6;
  cat.bow.visible = save.love >= 20;
  cat.body.rotation.x = petAct === "睡觉" ? -0.18 : 0;
  cat.body.scale.y = petAct === "睡觉" ? 0.65 : 1;
  cat.head.rotation.x =
    petAct === "喂食"
      ? 0.35 + 0.3 * Math.sin(t * 8)
      : petAct === "抚摸"
        ? -0.27
        : 0;
  cat.head.rotation.z = 0.136 * Math.sin(t * 2);
  cp.y = petAct === "玩耍" ? 0.58 * Math.abs(Math.sin(t * 6)) : 0;
  plants.children.forEach((g) => {
    let [i, end] = g.userData.b;
    g.scale.setScalar(
      end
        ? T.MathUtils.clamp(1 - (end - now) / (15000 + 10000 * i), 0.44, 1.42) +
            (now >= end ? 0.33 : 0)
        : 0.31,
    );
  });
  world.items.forEach((g, i) => {
    g.rotation.y = t * 1.5;
    g.position.y = 0.72 + Math.sin(t * 2 + i) * 0.16;
    if (g.visible && distance(g.position.x, g.position.z) < 0.82)
      callback("星星", i);
  });
  const near = spots.find(([, x, z]) => distance(x, z) < 1.82)?.[0] || "猫咪";
  if ($("#act").dataset.a !== near || $("#act").dataset.pet !== save.pet) {
    $("#act").dataset.pet = save.pet;
    $("#act").dataset.a = near;
    $("#act").textContent =
      near === "猫咪" ? "摸摸" + save.pet : "探索 · " + near;
  }
  const target = new T.Vector3(
    pair && now >= pair.at ? pair.x : position.x,
    1.04,
    position.z,
  );
  camera.position
    .set(
      Math.sin(yaw) * Math.cos(tilt),
      Math.sin(tilt),
      Math.cos(yaw) * Math.cos(tilt),
    )
    .multiplyScalar(zoom)
    .add(target);
  effects(dt, now / 1000, save.weather, player, cat, peer, a, petAct);
  camera.lookAt(target);
  camera.updateMatrixWorld();
  const label = $("#peerName");
  label.hidden = true;
  if (online()) {
    const point = peer.root.position.clone();
    point.y += 2.45;
    point.project(camera);
    if (
      point.z < 1 &&
      point.z > -1 &&
      Math.abs(point.x) < 0.96 &&
      Math.abs(point.y) < 0.96
    ) {
      label.hidden = false;
      const name = String(remote.name || "伙伴").slice(0, 8);
      if (label.textContent !== name) label.textContent = name;
      label.style.left = (point.x + 1) * 50 + "%";
      label.style.top = (1 - point.y) * 50 + "%";
    }
  }
  renderer.render(scene, camera);
}
