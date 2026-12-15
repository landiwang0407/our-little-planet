import * as T from "./vendor/three.js";
import { part, group, cream, gold, pink, pole, brown } from "./models.js";
export function atmosphere(scene) {
  const particles = new T.BufferGeometry(),
    points = new Float32Array(420 * 3);
  for (let i = 0; i < points.length; i += 3) {
    points[i] = Math.random() * 32 - 16;
    points[i + 1] = Math.random() * 13;
    points[i + 2] = Math.random() * 32 - 16;
  }
  particles.setAttribute("position", new T.BufferAttribute(points, 3));
  const dust = new T.Points(
    particles,
    new T.PointsMaterial({
      size: 0.065,
      color: 0xffffff,
      transparent: true,
      opacity: 0.8,
    }),
  );
  scene.add(dust);
  const fireworks = Array.from({ length: 3 }, (_, i) => {
    const g = new T.BufferGeometry(),
      p = [];
    for (let j = 0; j < 55; j++) {
      let a = j * 2.4,
        h = j / 27 - 1,
        r = Math.sqrt(1 - h * h);
      p.push(r * Math.cos(a), h, r * Math.sin(a));
    }
    g.setAttribute("position", new T.Float32BufferAttribute(p, 3));
    const o = new T.Points(
      g,
      new T.PointsMaterial({
        color: [0xff6382, 0xffe36b, 0x56fff1][i],
        size: 0.15,
        transparent: true,
      }),
    );
    scene.add(o);
    return o;
  });
  const bubbles = group(scene),
    dish = group(scene),
    hearts = group(scene);
  const soap = new T.MeshPhongMaterial({
    color: 0x86dbff,
    transparent: true,
    opacity: 0.45,
    shininess: 120,
  });
  for (let i = 0; i < 12; i++)
    part(bubbles, cream, 0, 0, 0, 0.06 + 0.05 * (i % 3)).material = soap;
  pole(dish, pink, 0, 0.077, 0, 0.24, 0.14);
  part(dish, brown, 0, 0.157, 0, 0.205, 0.07, 0.21);
  for (let j = 0; j < 3; j++) {
    const g = group(hearts);
    for (let i of [-1, 1])
      part(g, 0xff4666, i * 0.049, 0, 0, 0.072, 0.124, 0.057).rotation.z =
        -i * 0.65;
  }
  const bugs = [];
  for (let i = 0; i < 4; i++) {
    const g = group(scene);
    for (let k of [-1, 1])
      part(
        g,
        [gold, pink, 0x8994ff, cream][i],
        k * 0.112,
        0,
        0,
        0.128,
        0.026,
        0.15,
      );
    bugs.push(g);
  }
  const shadowCanvas = document.createElement("canvas");
  shadowCanvas.width = shadowCanvas.height = 64;
  const ctx = shadowCanvas.getContext("2d"),
    grad = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
  grad.addColorStop(0, "#57382599");
  grad.addColorStop(1, "#57382500");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 64, 64);
  const map = new T.CanvasTexture(shadowCanvas);
  const shadows = [1.46, 1.17, 1.46].map((d) => {
    let o = new T.Mesh(
      new T.PlaneGeometry(d, d),
      new T.MeshBasicMaterial({ map, transparent: true, depthWrite: false }),
    );
    o.rotation.x = -Math.PI / 2;
    scene.add(o);
    return o;
  });
  return (dt, t, w, hero, cat, peer, a, pet) => {
    const c = cat.root.position,
      p = hero.root.position;
    [hero, cat, peer].forEach((m, i) => {
      let o = shadows[i];
      o.visible = !!m?.root.visible;
      if (o.visible)
        o.position.set(m.root.position.x, 0.036, m.root.position.z);
    });
    dust.visible = w > 1;
    if (w > 1) {
      dust.material.color.set(w === 2 ? 0xffe483 : 0xffffff);
      dust.material.size = w === 3 ? 0.039 : 0.078;
      for (let i = 1; i < points.length; i += 3) {
        points[i] = (points[i] + 13 - dt * [0, 0, 0.12, 8, 1.16][w]) % 13;
      }
      particles.attributes.position.needsUpdate = true;
    }
    fireworks.forEach((o, i) => {
      o.visible = a === "烟花";
      if (!o.visible) return;
      let f = (t * 0.69 + i * 0.33) % 1;
      o.position.set(p.x + (i - 1) * 2, 3.6 + Math.sin(f * 3), p.z - 3);
      o.scale.setScalar(f * 2.38);
      o.material.opacity = 1 - f;
    });
    bugs.forEach((o, i) => {
      o.position.set(
        3 + i * 0.46 + Math.sin(t + i),
        1 + 0.35 * Math.sin(t * 2 + i),
        -0.66 + Math.cos(t + i),
      );
      o.children.forEach(
        (m, j) => (m.rotation.z = (j ? 1 : -1) * Math.sin(t * 19)),
      );
    });
    dish.visible = pet === "喂食";
    dish.position.set(c.x, c.y, c.z + 0.58);
    bubbles.visible = pet === "洗澡";
    bubbles.position.copy(c);
    bubbles.children.forEach((o, i) =>
      o.position.set(
        Math.cos(i * 4 + t) * 0.44,
        (t * 0.8 + i * 0.19) % 1.7,
        Math.sin(i * 4 + t) * 0.44,
      ),
    );
    hearts.visible = pet === "抚摸" || a === "拥抱" || a === "牵手";
    hearts.position.copy(pet === "抚摸" ? c : p);
    hearts.position.y += pet === "抚摸" ? 1.1 : 2.17;
    hearts.children.forEach((o, i) =>
      o.position.set((i - 1) * 0.27, (t + i * 0.33) % 1, 0),
    );
  };
}
