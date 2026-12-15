import * as T from "./vendor/three.js";
const sphere = new T.SphereGeometry(1, 16, 10),
  box = new T.BoxGeometry(),
  tube = new T.CylinderGeometry(1, 1, 1, 24),
  cone = new T.ConeGeometry(1, 1, 16);
const petal = new T.SphereGeometry(1, 6, 4),
  foliage = new T.SphereGeometry(1, 12, 8),
  stem = new T.CylinderGeometry(1, 1, 1, 6);
const materials = new Map();
export const cream = 0xffefd0,
  brown = 0x925333,
  ink = 0x47282a,
  pink = 0xff7d87,
  gold = 0xffbb30,
  leaf = 0x55ad68;
export function group(parent, x = 0, y = 0, z = 0) {
  const g = new T.Group();
  parent.add(g);
  g.position.set(x, y, z);
  return g;
}
export function part(p, c, x, y, z, w, h = w, d = w, geo = sphere) {
  if (!materials.has(c))
    materials.set(c, new T.MeshStandardMaterial({ color: c, roughness: 0.86 }));
  const m = new T.Mesh(geo, materials.get(c));
  m.position.set(x, y, z);
  m.scale.set(w, h, d);
  m.castShadow = m.receiveShadow = true;
  p.add(m);
  return m;
}
export function brick(p, c, x, y, z, w, h, d) {
  return part(p, c, x, y, z, w, h, d, box);
}
export function pole(p, c, x, y, z, r, h) {
  return part(p, c, x, y, z, r, h, r, tube);
}
export function ring(p, c, x, y, z, r, t) {
  return part(p, c, x, y, z, 1, 1, 1, new T.TorusGeometry(r, t, 8, 32));
}
export function batch(root) {
  root.updateWorldMatrix(true, true);
  const sets = new Map();
  root.traverse((m) => {
    if (!m.isMesh) return;
    const radius = Math.max(m.scale.x, m.scale.y, m.scale.z);
    if (m.geometry === sphere && radius < 0.24) m.geometry = petal;
    else if (m.geometry === sphere && radius < 1.6) m.geometry = foliage;
    if (m.geometry === tube && m.scale.x < 0.12) m.geometry = stem;
    let a = sets.get(m.geometry) || [];
    a.push(m);
    sets.set(m.geometry, a);
  });
  const inv = root.matrixWorld.clone().invert();
  root.clear();
  for (const [geo, items] of sets) {
    const mesh = new T.InstancedMesh(
      geo,
      new T.MeshStandardMaterial({ roughness: 0.9 }),
      items.length,
    );
    items.forEach((m, i) => {
      mesh.setMatrixAt(i, inv.clone().multiply(m.matrixWorld));
      mesh.setColorAt(i, m.material.color);
    });
    mesh.castShadow = geo !== petal && geo !== stem;
    mesh.receiveShadow = true;
    root.add(mesh);
  }
}
export function flower(p, x, y, z, c, s = 1) {
  const g = group(p, x, y, z);
  g.scale.setScalar(s);
  pole(g, leaf, 0, 0.18, 0, 0.026, 0.36);
  for (let k of [-1, 1])
    part(g, leaf, k * 0.08, 0.16, 0, 0.065, 0.14, 0.045).rotation.z = -k * 0.83;
  for (let j = 0; j < 5; j++) {
    let a = j * 1.257;
    part(
      g,
      c,
      0.093 * Math.sin(a),
      0.4 + 0.08 * Math.cos(a),
      -0.05 * Math.cos(a),
      0.089,
      0.09,
      0.075,
    );
  }
  part(g, gold, 0, 0.41, 0.067, 0.074);
  return g;
}
export function house(p, x, z, c, cafe = false) {
  const g = group(p, x, 0, z);
  pole(g, 0xffdfa1, 0, 1.25, 0, 2.06, 2.5);
  pole(g, brown, 0, 0.13, 0, 2.12, 0.26);
  for (let i = 0; i < 3; i++) {
    const r = 2.68 - i * 0.55;
    part(g, c, 0, 2.56 + i * 0.57, 0, r, 0.92, r);
    for (let j = 0; j < 22; j++) {
      let a = (j * 6.283) / 22;
      part(
        g,
        c,
        Math.cos(a) * (r - 0.28),
        2.42 + i * 0.57,
        Math.sin(a) * (r - 0.28),
        0.43,
        0.28,
        0.43,
      );
    }
  }
  pole(g, 0xb2654a, 1.25, 3.75, -0.42, 0.31, 1.34);
  pole(g, cream, 1.25, 4.4, -0.42, 0.39, 0.22);
  for (let i of [-1, 1]) {
    let w = group(g, i * 1.44, 1.28, 1.49);
    w.rotation.y = i * 0.76;
    part(w, 0x659db0, 0, 0, 0, 0.47, 0.47, 0.08);
    ring(w, cream, 0, 0, 0.07, 0.49, 0.087);
    brick(w, cream, 0, 0, 0.11, 0.08, 0.89, 0.08);
    brick(w, cream, 0, 0, 0.11, 0.9, 0.08, 0.08);
    brick(w, brown, 0, -0.6, 0.13, 1.18, 0.23, 0.34);
    for (let j = -1; j <= 1; j++)
      flower(w, j * 0.32, -0.56, 0.25, j ? pink : cream, 0.72);
  }
  for (let [a, r, d] of [
    [brown, 0.77, 2.02],
    [cafe ? 0x5d8870 : 0x42998c, 0.63, 2.13],
  ]) {
    brick(g, a, 0, 0.61, d, r * 2, 1.22, 0.18);
    part(g, a, 0, 1.21, d, r, r, 0.11);
  }
  part(g, gold, 0.41, 0.75, 2.28, 0.105);
  ring(g, cream, 0, 1.36, 2.27, 0.25, 0.045);
  part(g, 0xffc86e, 0, 1.36, 2.25, 0.24, 0.24, 0.04);
  for (let j = 0; j < 2; j++)
    part(g, 0xf2c492, 0, 0.08 - j * 0.05, 2.35 + j * 0.36, 1.04, 0.16, 0.46);
  if (cafe) {
    part(g, cream, 0, 4.14, 0, 0.66, 0.55, 0.66);
    ring(g, cream, 0.63, 4.18, 0, 0.21, 0.07);
    pole(g, brown, 0, 4.53, 0, 0.51, 0.04);
  } else {
    for (let i of [-1, 1])
      part(g, leaf, i * 0.31, 4.35, 0, 0.43, 0.18, 0.19).rotation.z = i * 0.55;
  }
}
export function actor(scene, cat = false, hair = 0, color = 0xe96a55) {
  const root = group(scene),
    body = group(root),
    head = group(body, 0, cat ? 0.68 : 1.32, cat ? 0.21 : 0);
  const fur = cat ? 0xffbc65 : 0xffd4b1,
    locks = 0x693728,
    limbs = [],
    eyes = [];
  if (cat) {
    part(body, fur, 0, 0.38, -0.13, 0.35, 0.34, 0.54);
    part(body, cream, 0, 0.37, 0.19, 0.29, 0.28, 0.27);
  } else {
    part(body, cream, 0, 0.76, 0, 0.36, 0.39, 0.288);
    part(body, color, 0, 0.61, 0, 0.422, 0.31, 0.34);
    for (let i of [-1, 1]) {
      brick(body, color, i * 0.174, 0.86, 0.222, 0.102, 0.34, 0.09);
      part(body, gold, i * 0.174, 0.79, 0.302, 0.048);
    }
    part(head, locks, 0, 0.035, -0.08, 0.637, 0.617, 0.544);
  }
  part(
    head,
    fur,
    0,
    0,
    0,
    cat ? 0.475 : 0.59,
    cat ? 0.405 : 0.54,
    cat ? 0.415 : 0.525,
  );
  for (let i of [-1, 1]) {
    if (cat) {
      part(head, fur, i * 0.302, 0.336, 0, 0.19, 0.36, 0.18, cone).rotation.z =
        -i * 0.25;
      part(
        head,
        pink,
        i * 0.305,
        0.334,
        0.08,
        0.11,
        0.235,
        0.11,
        cone,
      ).rotation.z = -i * 0.25;
      part(head, cream, i * 0.089, -0.115, 0.37, 0.124, 0.098, 0.065);
    } else {
      part(head, fur, i * 0.565, -0.048, 0, 0.11, 0.13, 0.09);
      part(head, locks, i * 0.5, 0.14, 0.215, 0.134, 0.297, 0.18).rotation.z =
        i * 0.18;
      part(
        head,
        locks,
        i * 0.231,
        0.351,
        0.345,
        0.31,
        0.168,
        0.166,
      ).rotation.z = i * 0.36;
      if (hair !== 1)
        part(
          head,
          locks,
          i * 0.565,
          hair ? 0.35 : -0.16,
          -0.12,
          0.215,
          hair ? 0.218 : 0.255,
          0.24,
        );
    }
    const e = group(
      head,
      i * (cat ? 0.195 : 0.24),
      -0.045,
      cat ? 0.383 : 0.475,
    );
    eyes.push(e);
    part(e, ink, 0, 0, 0, 0.056, 0.081, 0.043);
    part(e, 0xffffff, -0.012, 0.03, 0.039, 0.017);
    part(
      head,
      0xff887e,
      i * (cat ? 0.3 : 0.36),
      -0.139,
      cat ? 0.297 : 0.39,
      0.094,
      0.047,
      0.035,
    ).rotation.y = i * 0.54;
    const leg = group(
      body,
      i * (cat ? 0.185 : 0.17),
      cat ? 0.3 : 0.49,
      cat ? -0.32 : 0,
    );
    limbs.push(leg);
    part(
      leg,
      cream,
      0,
      cat ? -0.119 : -0.189,
      0,
      0.119,
      cat ? 0.16 : 0.23,
      0.123,
    );
    if (!cat) part(leg, brown, 0, -0.354, 0.046, 0.154, 0.134, 0.198);
    const arm = group(
      body,
      i * (cat ? 0.196 : 0.362),
      cat ? 0.32 : 0.907,
      cat ? 0.18 : 0,
    );
    limbs.push(arm);
    part(arm, cat ? cream : 0xffeac3, 0, -0.129, 0, 0.118, 0.192, 0.134);
    if (!cat) part(arm, fur, 0, -0.292, 0, 0.102);
  }
  const smile = new T.TorusGeometry(cat ? 0.049 : 0.068, 0.014, 6, 14, Math.PI);
  part(
    head,
    ink,
    0,
    cat ? -0.131 : -0.145,
    cat ? 0.439 : 0.511,
    1,
    1,
    1,
    smile,
  ).rotation.z = Math.PI;
  if (cat) part(head, ink, 0, -0.081, 0.442, 0.041, 0.028, 0.02);
  else {
    part(head, color, 0, 0.533, -0.015, 0.639, 0.235, 0.567).rotation.z = -0.1;
    part(head, color, 0, 0.477, 0.335, 0.56, 0.084, 0.323);
    part(head, leaf, 0.02, 0.848, 0, 0.188, 0.079, 0.094).rotation.z = 0.58;
    part(head, gold, -0.097, 0.744, 0, 0.075);
    part(body, brown, 0, 0.744, -0.31, 0.29, 0.31, 0.146);
  }
  let tail = group(body, 0, 0.387, -0.494);
  if (cat) {
    part(tail, fur, 0, 0.22, -0.14, 0.099, 0.328, 0.103).rotation.x = -0.5;
    part(tail, cream, 0, 0.478, -0.26, 0.105, 0.133, 0.106);
  }
  const bow = group(body, 0, 0.437, 0.42);
  if (cat)
    for (let i of [-1, 1])
      part(bow, pink, i * 0.075, 0, 0, 0.096, 0.073, 0.043);
  return { root, body, head, limbs, tail, bow, eyes };
}
