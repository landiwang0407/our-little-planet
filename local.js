export const initial = () => ({
  slot: 0,
  rev: 0,
  love: 0,
  pet: "皇子",
  stars: [],
  coins: 20,
  beds: [null, null, null],
  flowers: 0,
  gifts: [0, 0],
  furniture: {},
  fish: [],
  cast_at: {},
  weather: 0,
  clues: 0,
  claimed: false,
});
export function local(s, cmd, arg) {
  const r = structuredClone(s),
    time = Date.now(),
    [i, j] = String(arg).split(",").map(Number);
  switch (cmd) {
    case "star":
      if (r.stars.includes(i)) throw Error("已拾取");
      r.stars.push(i);
      r.coins += 4;
      break;
    case "care":
      r.love = Math.min(100, r.love + 5);
      break;
    case "name":
      r.pet = arg;
      break;
    case "bed": {
      let b = r.beds[i];
      if (!b) r.beds[i] = [j, 0];
      else if (!b[1]) b[1] = time + 15000 + b[0] * 10000;
      else if (time >= b[1]) {
        r.coins += 6 + 3 * b[0];
        r.flowers++;
        r.beds[i] = null;
      } else throw Error("还在生长");
      break;
    }
    case "weather":
      r.weather = i;
      break;
    case "claim":
      if (r.claimed || !r.flowers || !r.love || !r.stars.length)
        throw Error("还未达成");
      r.coins += 25;
      r.claimed = true;
      break;
    case "cast":
      r.cast_at[0] = time + 2000 + Math.random() * 2300;
      break;
    case "catch": {
      let gap = time - r.cast_at[0];
      if (!(gap >= 0 && gap <= 2100)) throw Error("鱼儿溜走了");
      delete r.cast_at[0];
      let f = Math.floor(Math.random() ** 2 * 3);
      r.coins += 3 + 3 * f;
      if (!r.fish.includes(f)) r.fish.push(f);
      break;
    }
    case "furnish":
      if (!r.furniture[i]) r.coins -= 10;
      if (r.coins < 0) throw Error("金币不足");
      if (Object.entries(r.furniture).some(([k, v]) => +k !== i && +v[0] === j))
        throw Error("位置已占用");
      r.furniture[i] = arg.slice(2);
      break;
    default:
      throw Error("请先进入双人岛");
  }
  r.rev++;
  localStorage.setItem("planet.preview", JSON.stringify(r));
  return r;
}
export async function restore(file) {
  if (!file || file.size > 32000) throw Error("请选择小于 32 KB 的存档");
  const d = JSON.parse(await file.text()),
    out = initial();
  const num = (x, max = 1000000) => Number.isInteger(x) && x >= 0 && x <= max;
  const list = (xs, max) =>
    Array.isArray(xs) &&
    xs.length <= max + 1 &&
    xs.every((x) => num(x, max)) &&
    new Set(xs).size === xs.length;
  if (
    !num(d.coins) ||
    !num(d.love, 100) ||
    !num(d.flowers) ||
    !num(d.weather, 4) ||
    typeof d.pet !== "string" ||
    d.pet.length > 20 ||
    !list(d.stars, 6) ||
    !list(d.fish, 2) ||
    typeof d.claimed !== "boolean" ||
    !Array.isArray(d.beds) ||
    d.beds.length !== 3 ||
    !d.beds.every(
      (b) =>
        b === null ||
        (Array.isArray(b) &&
          b.length === 2 &&
          num(b[0], 2) &&
          num(b[1], Date.now() + 60000)),
    ) ||
    !d.furniture ||
    !Object.entries(d.furniture).every(
      ([k, v]) =>
        /^[0-2]$/.test(k) && typeof v === "string" && /^[0-5],[0-3]$/.test(v),
    )
  )
    throw Error("存档格式有误，原进度已保留");
  for (let k of [
    "coins",
    "love",
    "flowers",
    "pet",
    "stars",
    "fish",
    "weather",
    "claimed",
    "beds",
    "furniture",
  ])
    out[k] = d[k];
  localStorage.setItem("planet.preview", JSON.stringify(out));
  return out;
}
