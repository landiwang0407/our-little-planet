import * as net from "./online.js";
import * as view from "./view.js";
import { initial, local, restore } from "./local.js";
import { spots } from "./island.js";
import { letter } from "./config.js";
const $ = (s) => document.querySelector(s),
  panel = $("#panel");
const icons = {
  双人: "M12 21C10 19 2 14 2 8A5 5 0 0 1 12 7A5 5 0 0 1 22 8Q22 14 12 21Z",
  地图: "M2 5L9 2L15 5L22 2V19L15 22L9 19L2 22Z M9 2V19M15 5V22",
  背包: "M9 6V4Q12 0 15 4V6M4 20V11Q4 5 12 5T20 11V20Q20 22 18 22H6Q4 22 4 20ZM8 20V14H16V20M10 10H14",
  猫咪: "M3 11L3 3L9 7H15L21 3V11Q25 21 12 21T3 11ZM8 12V13M16 12V13M11 16H13",
  相机: "M3 7H7L9 4H15L17 7H21V20H3ZM16 13A4 4 0 1 1 8 13A4 4 0 1 1 16 13",
  设置: "M3 6H21M3 12H21M3 18H21M8 4V8M15 10V14M10 16V20",
  动作: "M22 12A10 10 0 1 1 2 12A10 10 0 1 1 22 12ZM8 10V11M16 10V11M8 15Q12 19 16 15",
  跳: "M12 19V3M5 10L12 3L19 10M4 21H20",
};
function icon(k) {
  return (
    '<svg viewBox="0 0 24 24"><path d="' +
    icons[k] +
    '" fill="' +
    ({
      双人: "#ff8783",
      地图: "#8bceac",
      背包: "#f6ad60",
      猫咪: "#ffcc76",
      相机: "#8bcbdc",
      动作: "#ffe39d",
    }[k] || "none") +
    '" stroke="#724532" stroke-width="1.9" stroke-linejoin="round" stroke-linecap="round"/></svg>'
  );
}
for (let k of ["双人", "地图", "猫咪", "背包", "相机", "设置"])
  $("#tools").innerHTML +=
    '<button data-a="' + k + '">' + icon(k) + k + "</button>";
$("#jump").innerHTML = icon("跳") + "跳跃";
$("#emote").innerHTML = icon("动作") + "动作";
let timer,
  audio,
  busy = false,
  invite = location.hash.match(/^#join=([a-f0-9-]{36})$/i)?.[1],
  pending,
  session,
  chat = [],
  fishTimer;
const read = (key, def) => {
  try {
    return JSON.parse(localStorage.getItem(key)) || def;
  } catch {
    return def;
  }
};
let s = read("planet.preview", initial()),
  profile = read("planet.avatar", { name: "小桃", hair: 0, color: 0xe95854 });
const weather = ["☀ 晴日", "◒ 黄昏", "☾ 星夜", "☂ 小雨", "❄ 初雪"],
  seeds = ["桃粉花", "白雏菊", "紫星花"],
  fish = ["银鳞鱼", "桃花鱼", "星光锦鲤"];
function ding(hz = 660) {
  if (localStorage.muted === "1") return;
  audio ??= new AudioContext();
  if (audio.state === "suspended") audio.resume();
  const o = audio.createOscillator(),
    g = audio.createGain();
  o.frequency.value = hz;
  g.gain.value = 0.064;
  g.gain.exponentialRampToValueAtTime(0.001, audio.currentTime + 0.27);
  o.connect(g).connect(audio.destination);
  o.start();
  o.stop(audio.currentTime + 0.29);
}
function toast(msg) {
  clearTimeout(timer);
  $("#toast").textContent = msg;
  $("#toast").style.opacity = 1;
  timer = setTimeout(() => ($("#toast").style.opacity = 0), 2700);
}
function close() {
  panel.close();
  clearInterval(fishTimer);
}
function show(title, text, buttons = {}, form = "") {
  close();
  panel.innerHTML =
    '<button class="x">×</button><h2></h2><p></p>' +
    form +
    "<section></section><small></small>";
  panel.querySelector("h2").textContent = title;
  panel.querySelector("p").textContent = text;
  panel.querySelector(".x").onclick = close;
  for (let [name, fn] of Object.entries(buttons)) {
    let b = document.createElement("button");
    b.textContent = name;
    b.onclick = async () => {
      b.disabled = true;
      try {
        await fn();
      } catch (e) {
        error(e);
      } finally {
        b.disabled = false;
      }
    };
    panel.querySelector("section").append(b);
  }
  panel.showModal();
}
function error(e) {
  let msg = e.message || String(e);
  if (panel.open) panel.querySelector("small").textContent = msg;
  else toast(msg);
}
function render(row) {
  s = row;
  view.update(s);
  $("#name").textContent = profile.name;
  $("#money").textContent = "🪙 " + s.coins;
  $("#time").textContent = weather[s.weather];
  $("#quest").textContent = s.claimed
    ? "★ 星光收藏  " + s.stars.length + " / 7"
    : "✦  " +
      (!s.love
        ? "摸摸身边的" + s.pet
        : !s.stars.length
          ? "捡起一颗金星"
          : !s.flowers
            ? "去花园收一朵花"
            : "领取 25 金币") +
      "  ›";
}
async function act(cmd, arg = "", rev = s.rev) {
  if (busy) throw Error("上一项操作还在保存");
  busy = true;
  try {
    if (net.home) {
      const cast = s.cast_at[s.slot],
        id = s.id;
      try {
        await net.change(cmd, arg, rev);
      } catch (e) {
        // 两人的鱼漂相互独立。仅在自己的鱼漂未变化时允许重试。
        if (
          !["cast", "catch"].includes(cmd) ||
          !e.message.includes("家园已更新") ||
          s.id !== id ||
          s.cast_at[s.slot] !== cast
        )
          throw e;
        await net.change(cmd, arg, s.rev);
      }
    } else render(local(s, cmd, arg));
    ding(880);
  } finally {
    busy = false;
  }
}
async function enter(row) {
  // 旧版空岛采用过示例名。只在首个版本用受限改名操作初始化，保留玩家自定义名字。
  if (row.pet === "奶糖" && row.rev === 0 && row.slot === 0) {
    try {
      row = await net.request("name", "皇子", row.id, row.rev);
    } catch {
      row = await net.request("read", "", row.id);
    }
  }
  close();
  invite = null;
  history.replaceState(null, "", location.pathname);
  await net.enter(row);
  toast("已回到共享小岛");
  if (row.invite) room();
}
async function login(anon) {
  if (anon) {
    const { error } = await net.db.auth.signInAnonymously();
    if (error) throw error;
  }
  session = (await net.db.auth.getSession()).data.session;
  await rooms();
}
async function rooms() {
  if (!session)
    return show(
      "我们的双人岛",
      "推荐用邮箱登录，换设备也能回来。访客身份只在当前浏览器有效，清除数据会失去房间权限。练习岛进度独立。",
      { 邮箱登录: email, 访客进入: () => login(true) },
    );
  const list = await net.request("list");
  const buttons = {
    加入小岛: async () => {
      const c = $("#code").value.trim().split("#join=").pop();
      if (!/^[0-9a-f-]{36}$/i.test(c))
        throw Error("请粘贴邀请链接或完整邀请码");
      await enter(await net.request("join", c));
    },
    创建新岛: async () => enter(await net.request("create")),
  };
  for (let r of list)
    buttons["返回 " + r.id.slice(0, 6) + (r.full ? " · 双人" : " · 待邀请")] =
      async () => enter(await net.request("read", "", r.id));
  show(
    "我的小岛",
    "加入后将占用唯一的伙伴名额。只接受认识的人发来的邀请。",
    buttons,
    '<input id="code" placeholder="粘贴邀请链接或邀请码">',
  );
  $("#code").value = invite || "";
}
function email() {
  async function auth(signup) {
    let data = { email: $("#email").value.trim(), password: $("#pw").value };
    const res = signup
      ? await net.db.auth.signUp(data)
      : await net.db.auth.signInWithPassword(data);
    if (res.error) throw res.error;
    if (!res.data.session)
      return show("验证邮箱", "在邮件中确认注册后，回到这里登录。", {
        返回登录: email,
      });
    await login(false);
  }
  show(
    "邮箱账户",
    "两人各用自己的邮箱。首次注册需要打开邮件确认。",
    { 登录: () => auth(false), 注册: () => auth(true) },
    '<input type="email" id="email" placeholder="邮箱"><input type="password" id="pw" placeholder="密码（建议至少 12 位）">',
  );
}
function room() {
  if (!net.home) return rooms();
  const online = view.online();
  panel.dataset.connection = [net.ready, online, s.full].join();
  let buttons = {};
  if (s.invite) {
    buttons["复制邀请链接"] = async () => {
      await navigator.clipboard.writeText(
        location.origin + location.pathname + "#join=" + s.invite,
      );
      close();
      toast("已复制，只分享给你的伙伴");
    };
    buttons["重置邀请码"] = async () => {
      await act("rotate");
      room();
    };
  }
  if (online) Object.assign(buttons, { 一起玩: duo, 悄悄话: talk });
  if (s.full)
    buttons["送花给对方"] = async () => {
      await act("gift");
      close();
      toast("送出了一朵花");
    };
  buttons["切换小岛"] = rooms;
  if (session?.user?.is_anonymous)
    buttons["绑定邮箱"] = () =>
      show(
        "保留访客小岛",
        "在这台设备上绑定尚未注册的邮箱，打开邮件确认后，回到游戏设置登录密码。",
        {
          发送验证邮件: async () => {
            const { error } = await net.db.auth.updateUser({
              email: $("#bindEmail").value.trim(),
            });
            if (error) throw error;
            close();
            toast("请查收验证邮件，确认后重新打开游戏");
          },
        },
        '<input id="bindEmail" type="email" placeholder="你的邮箱">',
      );
  else if (session?.user?.email) {
    buttons["设置密码"] = () =>
      show(
        "设置登录密码",
        "邮箱验证后设置密码，以便换设备登录。",
        {
          保存密码: async () => {
            const { error } = await net.db.auth.updateUser({
              password: $("#newPassword").value,
            });
            if (error) throw error;
            close();
            toast("密码已保存");
          },
        },
        '<input type="password" id="newPassword" autocomplete="new-password" placeholder="输入新密码">',
      );
  }
  show(
    "双人岛 · " + s.id.slice(0, 6),
    !net.ready
      ? "正在连接私人频道…"
      : online
        ? "伙伴在线 · 两个人的家"
        : s.full
          ? "伙伴离线 · 仍可照料家园"
          : "邀请码只能使用一次，请私下分享。",
    buttons,
    s.invite ? '<input id="code" readonly>' : "",
  );
  if (s.invite) $("#code").value = s.invite;
}
const duoNames = [
  "挥手",
  "牵手",
  "拥抱",
  "击掌",
  "跳舞",
  "秋千",
  "野餐",
  "观星",
  "烟花",
  "钓鱼",
];
function options(names, fn) {
  return Object.fromEntries(names.map((k, i) => [k, () => fn(k, i)]));
}
function duo() {
  show(
    "邀请伙伴",
    "对方接受后，你们会在一起完成动作。",
    options(duoNames, (a) => {
      let [x, z] = {
        秋千: [6, 5],
        野餐: [-4, 3],
        观星: [0, -9],
        钓鱼: [-5.4, 3],
        烟花: [0, 6],
      }[a] || [view.position.x, view.position.z];
      pending = {
        a,
        x,
        z,
        id: crypto.randomUUID(),
        expires: net.now() + 15000,
      };
      net.send("offer", pending);
      close();
      toast("已发出邀请 · 15 秒内有效");
    }),
  );
}
function startPair(d) {
  close();
  view.together(d);
  toast("一起" + d.a + " ♡");
  ding(988);
  if (d.a === "钓鱼") setTimeout(() => go("湖畔"), 800);
  if (d.a === "观星" && s.slot === 0) act("weather", 2).catch(error);
}
function talk() {
  show(
    "悄悄话",
    chat.slice(-6).join("\n") || "聊天仅显示在本次会话中。",
    {
      发送: () => {
        let text = $("#msg").value.trim();
        if (!text || !view.online()) return;
        net.send("chat", { text });
        chat.push("我 · " + text);
        talk();
      },
      ...options(["❤️", "想你啦", "来这里"], (text) => {
        net.send("chat", { text });
        close();
      }),
    },
    '<input id="msg" maxlength="80" placeholder="说点什么…">',
  );
}
net.events.addEventListener("signal", ({ detail: { kind, data: d } }) => {
  if (kind === "chat" && typeof d.text === "string") {
    const m = "伙伴 · " + d.text.slice(0, 80);
    chat.push(m);
    ding();
    if (panel.open && $("h2").textContent === "悄悄话")
      $("dialog p").textContent = chat.slice(-6).join("\n");
    else toast(m);
  }
  if (kind === "pet") view.pet(d.a);
  if (
    kind === "offer" &&
    duoNames.includes(d.a) &&
    Math.hypot(d.x, d.z) < 14 &&
    d.expires > net.now()
  ) {
    show("伙伴的邀请", "要一起" + d.a + "吗？", {
      好呀: () => {
        if (d.expires < net.now() || !view.online()) throw Error("邀请已过期");
        let at = net.now() + 650;
        net.send("yes", { id: d.id, at });
        startPair({ ...d, at });
      },
      稍后: close,
    });
  }
  if (
    kind === "yes" &&
    pending &&
    pending.id === d.id &&
    net.now() < pending.expires &&
    Math.abs(d.at - net.now()) < 2500
  ) {
    startPair({ ...pending, at: d.at });
    pending = null;
  }
});
net.events.addEventListener("home", (e) => {
  let r = e.detail;
  if (s.id !== r.id) {
    view.position.set(r.slot ? 0.82 : -0.82, 0, 1.55);
    if (r.slot && !localStorage.getItem("planet.avatar")) {
      profile = { name: "小葵", hair: 2, color: 0x349f98 };
      view.dress(profile);
    }
  }
  render(r);
});
net.events.addEventListener("reset", () => {
  pending = null;
  chat = [];
});
net.events.addEventListener("warn", (e) => toast(e.detail));
setInterval(() => {
  if (
    panel.open &&
    $("h2")?.textContent.startsWith("双人岛 · ") &&
    panel.dataset.connection !== [net.ready, view.online(), s.full].join()
  )
    room();
  let msg = net.home
    ? net.ready
      ? view.online()
        ? "● 伙伴在线"
        : "共享岛 · 1 人"
      : "重连中"
    : "练习岛 · 本机";
  $("#place").textContent = msg;
  $("#tools button").classList.toggle("live", view.online());
}, 650);
function garden() {
  const original = structuredClone(s.beds),
    roomId = s.id;
  async function plant(i, arg) {
    const unchanged = () =>
      roomId === s.id &&
      JSON.stringify(original[i]) === JSON.stringify(s.beds[i]);
    if (!unchanged()) {
      garden();
      throw Error("伙伴动过这块地，已刷新");
    }
    try {
      await act("bed", arg, s.rev);
    } catch (e) {
      if (!e.message.includes("家园已更新")) throw e;
      if (!unchanged()) {
        garden();
        throw Error("伙伴动过这块地，已刷新");
      }
      await act("bed", arg, s.rev);
    }
  }
  show(
    "秘密花园",
    "选一块花田。播种后再浇水，离开小岛也会继续生长。",
    options(
      s.beds.map(
        (b, i) =>
          "田 " +
          (i + 1) +
          " · " +
          (!b
            ? "播种"
            : !b[1]
              ? "浇水"
              : net.now() >= b[1]
                ? "采摘"
                : "还需 " + Math.ceil((b[1] - net.now()) / 1000) + " 秒"),
      ),
      async (_, i) => {
        if (!s.beds[i])
          return show(
            "选一颗种子",
            "成熟后采摘可获得鲜花与金币。",
            options(
              seeds.map((n, j) => n + " " + (15 + j * 10) + "秒"),
              async (_, j) => {
                await plant(i, i + "," + j);
                garden();
              },
            ),
          );
        await plant(i, String(i));
        close();
        toast(s.beds[i] ? "浇好水啦" : "花朵和金币已入背包");
      },
    ),
  );
}
function fishing() {
  show("薄荷湖", "抛竿后等待咬钩，在 2.1 秒内收线。", {
    抛竿: async () => {
      await act("cast");
      view.animate("钓鱼", 7000);
      const end = s.cast_at[s.slot];
      show("等一等…", "水面静悄悄的。", {
        收线: async () => {
          if (net.now() < end) {
            close();
            toast("收早了，再试一次");
            return;
          }
          let coins = s.coins;
          await act("catch");
          close();
          toast("钓到了！ +" + (s.coins - coins) + " 金币");
        },
      });
      fishTimer = setInterval(() => {
        let gap = net.now() - end;
        if (gap > 2100) {
          close();
          toast("鱼儿游走了");
        } else if (gap >= 0 && $("h2").textContent !== "咬钩啦！") {
          $("h2").textContent = "咬钩啦！";
          $("dialog p").textContent = "快收线！";
          ding(980);
        }
      }, 65);
    },
    湖边野餐: () => {
      close();
      view.animate("野餐", 5000);
    },
  });
}
function furnish() {
  show(
    "小屋前庭",
    "每件 10 金币，买下后可免费移动和转向。",
    options(["蜜桃沙发", "小花桌", "暖灯"], (_, i) => {
      const rev = s.rev;
      show(
        "摆放家具",
        "从屋门向外看，选择空位和朝向。",
        {
          放在这里: async () => {
            await act(
              "furnish",
              [i, $("#slot").selectedIndex, $("#rot").selectedIndex].join(","),
              rev,
            );
            close();
          },
        },
        '<select id="slot">' +
          ["后排左", "后排中", "后排右", "前排左", "前排中", "前排右"]
            .map((x) => "<option>" + x + "</option>")
            .join("") +
          '</select> <select id="rot"><option>向前</option><option>向右</option><option>向后</option><option>向左</option></select>',
      );
    }),
  );
}
let lock = 0;
function go(k, i) {
  if (k === "星星") {
    if (busy || performance.now() < lock || s.stars.includes(i)) return;
    lock = performance.now() + 1700;
    return act("star", i)
      .then(() => toast("星星 +1  ·  金币 +4"))
      .catch(error);
  }
  const menus = {
    双人: room,
    地图: () =>
      show(
        "小岛地图",
        "点击目的地直接前往。也可以用左下摇杆或 WASD 自由走动，拖动画面转向。",
        options(
          spots.map((x) => x[0]),
          (name) => {
            close();
            view.travel(name);
          },
        ),
      ),
    我: () => {
      show(
        "昵称与外观",
        "点击名字即可修改。昵称最多 8 个字，只有同岛伙伴能看到。",
        {
          保存: () => {
            if (!$("#nick").value.trim()) throw Error("请先填写昵称");
            profile = {
              name: $("#nick").value.trim(),
              hair: $("#hair").selectedIndex,
              color: parseInt($("#color").value.slice(1), 16),
            };
            localStorage.setItem("planet.avatar", JSON.stringify(profile));
            view.dress(profile);
            render(s);
            close();
            toast("你好，" + profile.name + "！");
          },
        },
        '<label>玩家昵称<input id="nick" autocomplete="off" maxlength="8" placeholder="输入新昵称"></label><select id="hair"><option>双马尾</option><option>短发</option><option>丸子头</option></select><input type="color" id="color">',
      );
      $("#nick").value = profile.name;
      $("#hair").selectedIndex = profile.hair;
      $("#color").value = "#" + profile.color.toString(16).padStart(6, "0");
    },
    任务: () =>
      show(
        "初遇小岛",
        "一起照顾猫咪、拾到金星、背包留一朵花。\n" +
          [s.love > 0, s.stars.length > 0, s.flowers > 0].filter(Boolean)
            .length +
          " / 3  ·  奖励 25 金币",
        s.claimed
          ? { 已领取: close }
          : {
              领取奖励: async () => {
                await act("claim");
                close();
              },
              看地图: menus.地图,
            },
      ),
    猫咪: () => {
      show(
        s.pet + " · 亲密度 " + s.love,
        "亲密度达到 20 解锁蝴蝶结。",
        {
          ...options(["抚摸", "喂食", "玩耍", "洗澡", "睡觉"], async (a) => {
            await act("care");
            view.pet(a);
            net.send("pet", { a });
            close();
            toast("亲密度 " + s.love + " ♡");
          }),
          改名: async () => {
            let name = $("#pet").value.trim();
            if (name) await act("name", name);
            close();
          },
        },
        '<progress max="100" value="' +
          s.love +
          '"></progress><input id="pet" maxlength="10" placeholder="给猫咪取名">',
      );
    },
    花园: garden,
    湖畔: fishing,
    小屋: furnish,
    乐园: () => {
      view.animate("秋千", 5200);
      toast("一起摇呀摇");
    },
    星丘: async () => {
      await act("weather", 2);
      view.animate("观星", 5000);
      toast("今晚一起数星星");
    },
    秘境: () =>
      show(
        "星印宝箱",
        s.clues === 2
          ? letter
          : "两位伙伴各留一枚星印，解锁信件和 35 金币。已有 " +
              s.clues +
              " / 2。",
        s.clues === 2
          ? { 收好信: close }
          : {
              留下星印: async () => {
                await act("clue");
                go("秘境");
              },
            },
      ),
    咖啡馆: () =>
      show("青柠小馆", "今天的配方是草莓牛奶。", {
        倒入牛奶: () =>
          show("加入水果", "挑一颗红色的果实。", {
            草莓: () =>
              show("搅拌均匀", "最后放一片薄荷吧。", {
                加薄荷: () => {
                  close();
                  toast("草莓牛奶完成 ♡");
                  view.animate("跳舞");
                },
              }),
            蓝莓: menus.咖啡馆,
          }),
      }),
    天气: () =>
      show(
        "岛上的天气",
        "共享岛的天气会同步改变。",
        options(weather, async (_, i) => {
          await act("weather", i);
          close();
        }),
      ),
    动作: () =>
      show(
        "打个招呼",
        "",
        options(["挥手", "跳舞", "坐下", "烟花"], (a) => {
          close();
          view.animate(a, 3700);
        }),
      ),
    跳: () => view.animate("跳", 620),
    相机: view.photo,
    背包: () =>
      show(
        "小岛背包",
        "金币 " +
          s.coins +
          "  ·  鲜花 " +
          s.flowers +
          "  ·  收到的花 " +
          s.gifts[s.slot] +
          "\n星星 " +
          s.stars.length +
          " / 7  ·  鱼类 " +
          s.fish.length +
          " / 3\n" +
          s.fish.map((i) => fish[i]).join("、"),
        {
          去花园: () => view.travel("花园"),
          去钓鱼: () => view.travel("湖畔"),
        },
      ),
    设置: () =>
      show(
        "我们的小小星球",
        net.home
          ? "共享岛自动保存在云端。导出只包含家园快照，不含身份和邀请码。"
          : "练习岛只存在此浏览器。点右侧双人按钮即可开岛。",
        {
          昵称与外观: menus.我,
          切换声音: () => {
            localStorage.muted = localStorage.muted === "1" ? "0" : "1";
            close();
            toast(localStorage.muted === "1" ? "已静音" : "声音已开启");
          },
          导出存档: () => {
            const { invite, id, ...data } = s;
            const a = document.createElement("a");
            a.href = URL.createObjectURL(new Blob([JSON.stringify(data)]));
            a.download = "planet.save.json";
            a.click();
            setTimeout(() => URL.revokeObjectURL(a.href), 5000);
          },
          ...(!net.home
            ? {
                导入练习存档: () =>
                  show(
                    "恢复练习岛",
                    "会替换本机练习岛。云端房间不受影响，请先导出备份。",
                    {
                      确认恢复: async () => {
                        render(await restore($("#file").files[0]));
                        close();
                        toast("已恢复练习岛");
                      },
                    },
                    '<input type="file" id="file" accept=".json">',
                  ),
              }
            : {}),
          返回练习岛: () => {
            localStorage.removeItem("planet.room");
            location.href = location.pathname;
          },
        },
      ),
  };
  if (menus[k]) Promise.resolve(menus[k]()).catch(error);
}
document.addEventListener("click", (e) => {
  let b = e.target.closest("button");
  if (b) ding(530);
  if (b?.dataset.a) go(b.dataset.a);
});
if (!localStorage.getItem("planet.petVersion")) {
  if (s.pet === "奶糖") {
    s.pet = "皇子";
    localStorage.setItem("planet.preview", JSON.stringify(s));
  }
  localStorage.setItem("planet.petVersion", "1");
}
view.dress(profile);
render(s);
view.start(go);
async function boot() {
  session = (await net.db.auth.getSession()).data.session;
  if (invite) return rooms();
  if (session && localStorage.getItem("planet.room"))
    await enter(
      await net.request("read", "", localStorage.getItem("planet.room")),
    );
}
boot().catch(error);
addEventListener("hashchange", () => {
  const code = location.hash.match(/^#join=([a-f0-9-]{36})$/i)?.[1];
  if (code) {
    invite = code;
    rooms().catch(error);
  }
});

if ("serviceWorker" in navigator && location.protocol === "https:")
  navigator.serviceWorker
    .register("./sw.js")
    .catch(() => toast("离线缓存暂不可用"));
let note = 0;
setInterval(() => {
  if (!audio || document.hidden || localStorage.muted === "1") return;
  const zone = spots.findIndex(
    ([, x, z]) => Math.hypot(x - view.position.x, z - view.position.z) < 2,
  );
  const melody = [0, 4, 7, 11, 9, 7, 4, 2, 0, 7, 12, 14, 11, 7, 4, 2];
  let osc = audio.createOscillator(),
    gain = audio.createGain(),
    t = audio.currentTime;
  osc.frequency.value =
    220 *
    2 **
      ((melody[note++ % 16] + (zone + 1) * 2 - (s.weather === 2 ? 5 : 0)) / 12);
  gain.gain.setValueAtTime(0, t);
  gain.gain.linearRampToValueAtTime(0.025, t + 0.05);
  gain.gain.exponentialRampToValueAtTime(0.0001, t + 1.6);
  osc.connect(gain).connect(audio.destination);
  osc.start();
  osc.stop(t + 1.7);
}, 640);
