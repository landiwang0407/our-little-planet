import * as T from "./vendor/three.js";
import {
  part,
  brick,
  pole,
  group,
  house,
  batch,
  flower,
  cream,
  brown,
  pink,
  gold,
  leaf,
} from "./models.js";
export const spots = [
  ["小屋", -2, -2.9],
  ["花园", 3.4, -1],
  ["湖畔", -6, 3],
  ["咖啡馆", 7, -4],
  ["星丘", 0, -9],
  ["乐园", 6, 5],
  ["秘境", -9, -5],
];
export function island(scene) {
  const land = group(scene),
    fixed = group(scene),
    blocks = [
      [-2, -5.7, 2.46],
      [7, -6.9, 2.44],
      [-8.6, 3.8, 2.65],
    ],
    targets = [],
    items = [];
  let seed = 777;
  const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const water = pole(scene, 0x66cbdc, 0, -0.65, 0, 100, 0.2);
  pole(land, 0xe6b67a, 0, -0.388, 0, 13.8, 0.54);
  pole(land, 0x9bd469, 0, -0.17, 0, 13.45, 0.34);
  for (let i = 0; i < 80; i++) {
    let a = i * 0.07854;
    part(
      land,
      0xffdf9f,
      13.45 * Math.sin(a),
      -0.34,
      13.45 * Math.cos(a),
      0.73,
      0.211,
      0.72,
    );
  }
  function path(x, z, u, v, r) {
    for (let i = 0; i <= 16; i++)
      part(
        land,
        0xffdc97,
        x + ((u - x) * i) / 16,
        0.002,
        z + ((v - z) * i) / 16,
        r,
        0.018,
        r,
      );
  }
  path(-2, -3, 0, 2, 1.04);
  path(-6, 3, 3, 1, 0.9);
  path(3, 1, 7, -4, 0.82);
  path(3, 1, 6, 5, 0.74);
  for (let i = 0; i < 65; i++)
    part(
      land,
      0xffebbb,
      rand() * 1.35 - 1.7,
      -0.002,
      rand() * 3 - 1,
      0.06 + rand() * 0.11,
      0.026,
      0.056,
    );
  house(fixed, -2, -5.7, 0xf36560);
  house(fixed, 7, -6.9, 0x52b69e, true);
  part(land, 0xffe1a4, -8.6, 0.008, 3.8, 3, 0.056, 3);
  part(land, 0x5ec9da, -8.6, 0.04, 3.8, 2.79, 0.073, 2.79);
  for (let i = 0; i < 7; i++) {
    brick(fixed, 0xbb7643, -5.51 - i * 0.29, 0.156, 3, 0.26, 0.15, 1.6);
  }
  for (let i = 0; i < 12; i++)
    part(
      fixed,
      0x93def0,
      -8.5 + rand() * 2 - 1,
      0.115,
      2 + rand() * 3,
      0.28,
      0.009,
      0.046,
    );
  for (let [name, x, z] of spots) {
    const hit = part(scene, cream, x, 1, z, 1.35, 1.5, 1.35);
    hit.visible = false;
    hit.userData = { name, x, z };
    targets.push(hit);
  }
  function tree(x, z, s, c) {
    const t = group(fixed, x, 0, z);
    t.scale.setScalar(s);
    pole(t, brown, 0, 0.82, 0, 0.25, 1.64);
    for (let j = 0; j < 5; j++)
      part(
        t,
        c,
        0.6 * Math.cos(j * 1.257),
        1.81 + rand() * 0.24,
        0.6 * Math.sin(j * 1.257),
        0.9,
        1,
        0.9,
      );
    part(t, c, 0, 2.68, 0, 1.094, 1.115, 1.094);
    for (let j = 0; j < 6; j++) {
      let a = j * 1.047;
      part(
        t,
        c === 0xffa3ad ? cream : 0xff8045,
        1.32 * Math.sin(a),
        1.86 + rand() * 0.47,
        1.32 * Math.cos(a),
        0.168,
      );
    }
    blocks.push([x, z, 0.45 * s]);
  }
  for (let i = 0; i < 22; i++) {
    let a = i * 0.2856;
    if (Math.cos(a) > 0.83) continue;
    tree(
      11.78 * Math.sin(a),
      11.78 * Math.cos(a),
      0.69 + rand() * 0.5,
      [leaf, 0x73c15b, 0xffa3ad][i % 3],
    );
  }
  tree(-5.92, -3.5, 1.1, 0xff9eb1);
  tree(1.68, -4.86, 0.93, leaf);
  tree(6.8, -0.85, 1.07, 0xffa7b8);
  tree(-5, 7, 1, leaf);
  for (let i = 0; i < 95; i++) {
    let x = rand() * 24 - 12,
      z = rand() * 24 - 12;
    if (
      Math.hypot(x, z) > 12.55 ||
      blocks.some(([u, v, r]) => Math.hypot(x - u, z - v) < r + 0.3) ||
      (Math.abs(x) < 2.5 && z > -4 && z < 6) ||
      Math.abs(z - 2 + x * 0.24) < 1.2 ||
      Math.hypot(x - 3.4, z + 1) < 2
    )
      continue;
    if (i % 4 === 0) part(fixed, 0x75c658, x, 0.18, z, 0.63, 0.48, 0.59);
    for (let j = 0; j < 3; j++)
      flower(
        fixed,
        x + rand() * 0.8,
        0,
        z + rand() * 0.6,
        [cream, gold, pink, 0xc494ff][i % 4],
        0.44 + rand() * 0.53,
      );
  }
  for (let i = 0; i < 4; i++) {
    let x = -4.87 + i * 0.47;
    brick(fixed, cream, x, 0.406, -2.85, 0.26, 0.796, 0.129);
    part(fixed, cream, x, 0.802, -2.85, 0.131, 0.106, 0.067);
  }
  brick(fixed, cream, -4.16, 0.43, -2.85, 2, 0.14, 0.145);
  for (let i = 0; i < 3; i++)
    part(fixed, 0xb87945, 2.36 + i, 0, -1, 0.493, 0.113, 0.62);
  for (let i of [-1, 1]) pole(fixed, brown, 6 + i, 1.35, 5, 0.093, 2.7);
  brick(fixed, brown, 6, 2.68, 5, 2.5, 0.19, 0.22);
  const swing = group(scene, 6, 2.6, 5);
  for (let i of [-1, 1]) pole(swing, cream, i * 0.63, -1, 0, 0.029, 2);
  brick(swing, 0xf9a55a, 0, -2, 0, 1.55, 0.14, 0.66);
  for (let [i, [x, z]] of [
    [-3, 3.7],
    [4.8, 3],
    [-5, -7],
    [3, -7],
    [9, 2],
    [-1, 8],
    [-9, -3],
  ].entries()) {
    const g = group(scene, x, 0.75, z);
    for (let j = 0; j < 5; j++) {
      let a = j * 1.257;
      part(
        g,
        gold,
        0.17 * Math.sin(a),
        0.17 * Math.cos(a),
        0,
        0.144,
        0.254,
        0.106,
      ).rotation.z = -a;
    }
    part(g, gold, 0, 0, 0, 0.27, 0.27, 0.124);
    g.userData = { name: "星星", x, z, i };
    items.push(g);
  }
  for (let [x, z] of [
    [-1.87, 3.84],
    [1.93, 3.97],
    [-2.38, 4.23],
    [2.2, 4.44],
    [-0.96, 5.2],
    [1.14, 5.3],
    [-2.42, -1.46],
    [1.46, -1.7],
  ]) {
    for (let j = 0; j < 4; j++)
      flower(
        fixed,
        x + rand() * 0.54,
        0,
        z + rand() * 0.45,
        [cream, pink, gold, cream][j],
        0.55 + rand() * 0.43,
      );
  }
  for (let i = 0; i < 120; i++) {
    let x = rand() * 20 - 10,
      z = rand() * 18 - 9;
    if (Math.abs(z - 2 + x * 0.24) < 1.25 || Math.hypot(x + 8.6, z - 3.8) < 3)
      continue;
    for (let k of [-1, 1])
      part(
        fixed,
        0x84c65e,
        x + k * 0.042,
        0.022,
        z,
        0.039,
        0.115,
        0.044,
      ).rotation.z = -k * 0.52;
  }
  batch(land);
  batch(fixed);
  for (const mesh of fixed.children)
    if (mesh.count > 800) mesh.castShadow = false;
  land.children.forEach((m) => (m.castShadow = false));
  return { blocks, targets, items, swing, water };
}
