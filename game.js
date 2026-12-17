"use strict";

let screenMode = "title",
  game = null,
  shakeOn = true,
  buttons = [],
  focused = 0,
  uiTime = 0;
let pointer = null,
  lastFrame = 0,
  carry = 0,
  choiceDelay = 0,
  records = {};
let celebration = 0;
let mouseFiring = false;
const down = new Set();
const fixed = 1 / 120;
try {
  records = JSON.parse(localStorage.getItem("kite-night-record")) || {};
} catch {}
if (!records || typeof records !== "object") records = {};
records.bank ??= 0;
records.talents ??= [0, 0, 0];
function go(mode) {
  resetContacts();

  screenMode = mode;
  mouseFiring = false;
  if (mode === "title" || mode === "pause" || mode === "end") music.silence();
  focused = 0;
  buttons = [];
  pointer = null;
  down.clear();
  carry = 0;
  if (game) {
    game.release();
    game.pending = 0;
  }
}
// Carry over chapter, boss progress, gear and currency from the 8-room chapters.
if (
  records.resume?.version === 1 &&
  Number.isInteger(records.resume.room) &&
  records.resume.room >= 0 &&
  records.resume.room < 40
) {
  const old = records.resume.room;
  records.resume.room = Math.floor(old / 8) * roomsPerAct + Math.floor(((old % 8) * roomsPerAct) / 8);
  records.resume.version = 2;
}
function validSave(s) {
  return (
    s?.version === 2 &&
    Number.isInteger(s.room) &&
    s.room >= 0 &&
    s.room < roomCount &&
    s.player?.hp > 0 &&
    Array.isArray(s.owned) &&
    Array.isArray(s.rescued) &&
    Number.isFinite(s.power) &&
    s.stats &&
    Number.isFinite(s.state)
  );
}
function saveRun(data) {
  if (game.short || game.training) return;
  records.resume = data;
  saveRecords();
}
function start(short = false, resume = false) {
  music.silence();
  if (!short && !resume && validSave(records.resume)) {
    go("replace");
    return;
  }
  game = new Journey(short, battleFX, undefined, records, resume ? records.resume : null);
  resetEffects();
  celebration = 0;
  go("play");
  saveRun(game.entry);
  music.play("chosen");
}
function finish() {
  const won = game.outcome === "万灯重明" || game.outcome === "试炼通过";
  game.kept = 0;
  if (!game.short && !game.training) {
    game.kept = Math.floor(game.coins * (won ? 1 : 0.35));
    records.bank = (records.bank || 0) + game.kept;
    delete records.resume;
    saveRecords();
  }
  go(won ? "celebrate" : "end");
  celebration = 1.65;
  music.play(won ? "win" : "lost");
}
function choose(i) {
  if (uiTime < choiceDelay) return;
  game.choose(i);
  choiceDelay = uiTime + 0.24;
  go(game.cards ? "upgrade" : game.menu ? "reward" : "play");
}
function pause() {
  if (screenMode === "intro") return closeIntro();
  if (["letters", "workshop", "replace"].includes(screenMode)) return home();
  if (screenMode === "play") go("pause");
  else if (screenMode === "pause" || screenMode === "atlas") go("play");
  else if (screenMode === "help") go(game ? "pause" : "title");
}

function home() {
  game = null;
  go("title");
}
function hitTest(b, p) {
  return p && Math.abs(b.x - p.x) <= b.w / 2 && Math.abs(b.y - p.y) <= b.h / 2;
}
function control(x, y, w, h, action, selectable = true) {
  const id = selectable ? buttons.filter((b) => b.id >= 0).length : -1;
  const b = { x, y, w, h, action, id };
  buttons.push(b);
  const over = hitTest(b, pointer);
  if (over && selectable) focused = id;
  return over || id === focused;
}
function rule(x, y, w, color = gold) {
  const g = ctx.createLinearGradient(x - w / 2, 0, x + w / 2, 0);
  g.addColorStop(0, "transparent");
  g.addColorStop(0.5, color);
  g.addColorStop(1, "transparent");
  rect(x - w / 2, y, w, 1, g);
  diamond(x, y, 4, color);
}
// Slightly irregular edges give the menu its painted paper silhouette.
function brush(x, y, w, h, fill) {
  const pts = [];
  for (let s of [-1, 1]) {
    for (let i = 0; i <= 60; i++) {
      const u = i / 60;
      const rough = Math.sin(i * 7.33) * 1.6 + Math.cos(i * 4.7) * 1.3;
      pts.push(point(x - s * w * (u - 0.5), y + s * h * 0.47 + rough + s * (u - 0.5) * 2));
    }
    for (let i = 0; i < 24; i++)
      pts.push(point(x - s * (w / 2 + Math.sin(4 * i) * 11 + 5), y + s * h * (0.48 - i / 24)));
  }
  polygon(pts, fill);
}
function menuItem(label, x, y, action, w = 242) {
  const active = control(x, y, w + 20, 54, action);
  if (active) {
    const gradient = ctx.createLinearGradient(x - w / 2, y, x + w / 2, y);
    gradient.addColorStop(0, "#94281bd1");
    gradient.addColorStop(0.4, "#d44a28");
    gradient.addColorStop(1, "#a52c1dcc");
    brush(x, y, w, 49, gradient);
    for (const dir of [-1, 1]) {
      const dx = x + dir * (w * 0.43 + 2 * Math.sin(uiTime * 4));
      diamond(dx, y, 6, ivory);
      diamond(dx, y, 3, "#a1331f");
    }
  }
  ctx.save();
  ctx.shadowColor = "#020613";
  ctx.shadowBlur = 6;
  text(label, x, y, active ? 26 : 23, active ? "#fff1cb" : "#efd7a9", 800);
  ctx.restore();
}
function icon(x, y, kind, action) {
  const hot = control(x, y, 44, 44, action, false);
  const c = hot ? "white" : ivory;
  round(x, y, 19, hot ? "#96402e" : "#04101ed4", "#d8b67eaa");
  ctx.save();
  ctx.translate(x, y);
  if (kind === "pause") {
    rect(-6, -7, 4, 14, c);
    rect(2, -7, 4, 14, c);
  } else if (kind === "audio") {
    polygon([point(-10, -3), point(-6, -3), point(-1, -8), point(-1, 8), point(-6, 3), point(-10, 3)], c);
    if (music.enabled) {
      for (const r of [6, 10]) round(-1, 0, r, null, c, 1.6, -0.78, 0.78);
    } else {
      for (const i of [-1, 1]) line(point(3, -3 * i), point(9, 3 * i), c, 1.7);
    }
  } else {
    for (const a of [-1, 1])
      for (const b of [-1, 1])
        polygon([point(3 * a, 7 * b), point(8 * a, 7 * b), point(8 * a, 2 * b)], null, c, 1.7, false);
  }
  ctx.restore();
}
function fullscreen() {
  if (document.fullscreenElement) document.exitFullscreen();
  else canvas.requestFullscreen?.().catch(() => {});
}
function topIcons() {
  icon(44, 42, "audio", () => music.toggle());
  if (document.fullscreenEnabled) icon(96, 42, "full", fullscreen);
}
let introTime = 0,
  storyOnly = false;
let saveFailed = false;
function saveRecords() {
  try {
    localStorage.setItem("kite-night-record", JSON.stringify(records));
  } catch {
    saveFailed = true;
  }
}
function rememberHome(id) {
  records.lit = (records.lit || 0) | (1 << id);
  saveRecords();
}
function intro(replay = false) {
  storyOnly = replay;
  introTime = uiTime;
  go("intro");
  music.play("bell");
}
function closeIntro() {
  records.read = true;
  saveRecords();
  if (storyOnly) go("title");
  else start(false);
}
function prologue() {
  const dt = uiTime - introTime;
  ctx.drawImage(art.prologue, 0, 0, 1280, 720);
  const fade = ctx.createLinearGradient(0, 210, 0, 690);
  fade.addColorStop(0, "transparent");
  fade.addColorStop(0.68, "#020911ea");
  fade.addColorStop(1, "#030913");
  rect(0, 0, 1280, 720, fade);
  const lines = [
    [
      "收灯人",
      "我叫沈照，是城里最后一个收灯人。",
      "上元夜，街坊把乳名写在灯底。",
      "谁丢了魂，我就用风筝线牵他回家。",
    ],
    ["纸狮醒了", "今夜，守城的纸狮自己醒了。", "它吞下整条街的本命灯，", "挨家挨户，学着亲人的声音叫门。"],
    [
      "天亮以前",
      "若魂还没回来，它就能顶着你的脸进门。",
      "我要撕开纸壳，把街坊送回家。",
      "再拆了狮头，取回本命灯。",
    ],
  ];
  for (let i = 0; i < 3; i++) {
    const x = 213 + i * 427;
    const opacity = clamp((dt - i * 0.85) * 2.3, 0, 1);
    rect(i * 427, 0, 428, 720, "rgba(3,7,12," + (1 - opacity) * 0.88 + ")");
    ctx.globalAlpha = opacity;
    text(lines[i][0], x, 430, 30, gold, 900);
    rule(x, 462, 222);
    lines[i].slice(1).forEach((l, j) => text(l, x, 497 + j * 33, 18, ivory, 600));
    ctx.globalAlpha = 1;
  }
  menuItem(storyOnly ? "回到灯市" : "执 线 入 夜", 640, 643, closeIntro);
  text("Esc  跳过", 1188, 678, 15, "#c9b68f", 500, sans);
}
function letters() {
  ctx.drawImage(art.market, 0, 0, 1280, 720);
  rect(0, 0, 1280, 720, "#040710bd");
  panel(640, 360, 925, 590);
  text("灯 底 家 书", 640, 126, 36, gold, 900);
  text("击败每章首领，送一户街坊回家。", 640, 174, 17, ivory);
  homes.forEach((h, id) => {
    const saved = records.lit & (1 << id),
      y = 237 + id * 64;

    if (saved) glow(271, y, 33, "#ef7224ad");
    diamond(271, y, 8, saved ? gold : ink, "#b79c6b");
    text(h.name, 337, y, 21, saved ? gold : "#8c929d");
    text(saved ? h.letter : "这盏灯还没有亮。", 402, y, 17, saved ? ivory : "#89959b", 500, sans, "left");
  });
  menuItem("重 温 前 尘", 492, 584, () => intro(true), 205);
  menuItem("返　回", 791, 584, home, 205);
}
function title() {
  ctx.drawImage(art.night, 0, 0, 1280, 720);
  embers(uiTime, 56);
  const x = 263;
  rule(x, 331, 266);
  const resume = validSave(records.resume);
  menuItem(resume ? "继续 · 第 " + (records.resume.room + 1) + " 房" : "夜 闯 灯 市", x, 378, () =>
    resume ? start(false, true) : records.read ? start() : intro(),
  );
  menuItem("风 筝 练 习", x, 437, () => start("practice"));
  menuItem("九十秒试炼", x, 496, () => start(true));
  menuItem("永久强化", x, 555, () => go("workshop"));
  menuItem("玩法说明", x, 614, () => go("help"));
  if (resume) menuItem("另开新局", 1062, 86, () => start(), 195);
  menuItem("灯底家书", 1062, 156, () => go("letters"), 195);
  topIcons();
  text("五章二十五房  ·  约 20 分钟", x, 675, 16, gold);

  for (let i = 0; i < homes.length; i++) {
    if (records.lit & (1 << i)) {
      glow(930 + i * 58, 657, 34, "#fd772aa6");
      diamond(930 + i * 58, 657, 5, gold);
      text(homes[i].name, 930 + i * 58, 682, 14, gold);
    }
  }
}
function panel(x, y, w, h, active = false) {
  const box = (d) => [
    point(x - w / 2 + d + 13, y - h / 2 + d),
    point(x + w / 2 - d - 13, y - h / 2 + d),
    point(x + w / 2 - d, y - h / 2 + d + 13),
    point(x + w / 2 - d, y + h / 2 - d - 13),
    point(x + w / 2 - d - 13, y + h / 2 - d),
    point(x - w / 2 + d + 13, y + h / 2 - d),
    point(x - w / 2 + d, y + h / 2 - d - 13),
    point(x - w / 2 + d, y - h / 2 + d + 13),
  ];
  polygon(box(0), active ? "#193a45fa" : "#081828f7", active ? gold : "#b99766", active ? 2 : 1);
  polygon(box(6), null, active ? "#f3cf8580" : "#af925c50", 1);
  for (const side of [-1, 1]) diamond(x + side * (w / 2 - 6), y, 4, gold);
}
function help() {
  if (game) drawField(game);
  else ctx.drawImage(art.market, 0, 0, 1280, 720);
  rect(0, 0, 1280, 720, "#030a19b8");
  panel(640, 360, 830, 578);
  text("收 灯 人 手 记", 640, 131, 35, gold, 900);
  rule(640, 171, 500);
  const rows = [
    ["移动", "方向键或 WASD，触屏拖动左半屏。"],
    ["J / 近战", "按住连击，第三击击退。闪避中接近战可突进。"],
    ["K / 风筝", "按住连射，强力风筝用尽后发射无限纸燕。"],
    ["补充", "每 4 秒自动补一只。近战命中四次或极闪也可补。"],
    ["空格 / 闪避", "青圈亮时闪避，接近战强力反击。"],
    ["稀有布阵", "按 R 或点切换布阵。长按风筝放点，最多两只。"],
    ["回收", "有锚点时轻点风筝键。金线伤害高，青面范围大。"],
  ];
  rows.forEach(([key, s], i) => {
    text(key, 422, 208 + i * 39, 18, jade, 600, sans, "right");
    text(s, 461, 208 + i * 39, 18, ivory, 500, sans, "left");
  });
  rule(640, 477, 550);
  text("每房结束选门。正式局关闭网页后可从房间入口续玩。", 640, 508, 19, gold);
  text("九十秒试炼需在倒计时结束前通过三关。", 640, 538, 17, "#c2d1d4", 500, sans);
  menuItem("返　回", 640, 589, pause, 190);
}

function direction(g) {
  const p = g.player,
    c = g.camera;
  for (const e of [...g.enemies, ...g.runes.filter((q) => !q.lit), ...g.anchors]) {
    const a = angleTo(p, e),
      dx = e.x - c.x,
      dy = e.y - c.y;
    if (dx > 36 && dx < 1244 && dy > 105 && dy < 610) continue;
    const base = point(p.x - c.x, p.y - c.y),
      u = Math.cos(a),
      v = Math.sin(a);
    const q = at(
      base,
      a,
      Math.max(
        0,
        Math.min(
          (u > 0 ? 1236 - base.x : 44 - base.x) / (u || 1e-9),
          (v > 0 ? 595 - base.y : 125 - base.y) / (v || 1e-9),
        ),
      ),
    );
    const color = e.kind ? (e.chief ? gold : red) : jade;
    round(q.x, q.y, 15, ink, color);
    polygon([at(q, a, 11), at(q, a + 2.42, 9), at(q, a - 2.42, 9)], color);
  }
}
function hud(g) {
  const p = g.player,
    layout = g.placing,
    n = g.anchors.length;
  direction(g);
  const fade = ctx.createLinearGradient(0, 0, 0, 116);
  fade.addColorStop(0, "#010a17fa");
  fade.addColorStop(0.65, "#031528d9");
  fade.addColorStop(1, "transparent");
  rect(0, 0, 1280, 116, fade);
  sprite(6, 51, 40, 63);
  rect(90, 29, 180, 13, "#41252d");
  rect(90, 29, (180 * p.hp) / g.maxHp, 13, "#f96546");
  text(p.hp + " / " + g.maxHp, 296, 36, 20, ivory, 800, sans, "left");
  text("铜钱 " + g.coins + "     风筝 " + p.ammo + "/" + p.maxAmmo, 91, 66, 18, gold, 600, sans, "left");
  text(
    g.training
      ? "风筝练习"
      : (g.short ? "试炼" : acts[g.chapter][0]) +
          "   ·   " +
          g.site.name +
          "    " +
          (g.room + 1) +
          " / " +
          (g.short ? 3 : roomCount),
    640,
    29,
    24,
    gold,
  );
  text(
    g.training
      ? "木偶不会反击   ·   风筝不限量"
      : g.nextWave
        ? "清场 · 下一波将至"
        : "第 " + (g.packIndex + 1) + " / " + g.total + " 波     剩余 " + g.enemies.length + " 只",
    640,
    64,
    18,
    ivory,
    600,
    sans,
  );
  text(timeString(g.short ? Math.max(0, 90 - g.time) : g.time), 1058, 38, 23, ivory, 700, sans);
  icon(1171, 44, "audio", () => music.toggle());
  icon(1240, 44, "pause", pause);
  const e = g.leader;
  if (e) {
    rect(438, 87, 404, 16, ink);
    rect(440, 89, (400 * e.hp) / e.max, 12, red);
    text(g.site.name + "   " + e.hp + " / " + e.max, 640, 94, 16, ivory, 800, sans);
  }
  const key = touchMode ? "风筝" : "K";
  let tip = layout
    ? n === 2
      ? "移动调整三角形，轻点 " + key + " 回收"
      : n
        ? "轻点 " + key + " 收线 · 或走开再长按放第二只"
        : "长按 " + key + " 留下锚点  ·  轻点发射"
    : !p.ammo
      ? "按住" + key + "发射无限纸燕 · 强力风筝自动恢复"
      : g.room === 0
        ? "靠近后连击  ·  青圈出现时闪避"
        : g.enemies.some((o) => o.kind === "lamp")
          ? "风筝打断落灯 · 额外 85 伤害"
          : g.enemies.some((o) => o.kind === "shade")
            ? "青伞挡正面 · 闪到背后再打"
            : "近战命中 " + (g.has("stock") ? 2 : 4) + " 次补一只风筝";
  if (!g.placing && g.room === 0) tip = "按住近战三连击 · 按住" + key + "持续射击";
  if (g.anchors.length === 1 && dist(p, g.anchors[0]) < 75) tip = "锚点已放好 · 走远，让金线穿过敌人";
  if (g.runes.length && !layout) tip = "穿过两盏青灯 · 震击全场";
  if (g.stripe) tip = "离开红色火道 · 引敌入火";
  if (g.bell && !layout) tip = "引鼓鬼撞钟 · 震晕敌人";
  if (g.training && n === 2 && g.anchors.some((q) => dist(q, p) < 65))
    tip = "向侧面走，拉开三角形 · 轻点回收";
  if (g.training && !n && g.lastRecall && g.time - g.lastRecall.at < 2.5)
    tip = "金线 210 伤害   ·   青色区域 82 伤害";
  if (
    g.training ||
    layout ||
    g.time < g.introUntil + 3 ||
    g.time < 15 ||
    g.stripe ||
    g.runes.length ||
    g.bell ||
    g.room < 3
  ) {
    brush(640, 601, 554, 35, "#021121dc");
    text(tip, 640, 601, touchMode ? 20 : 18, ivory, 600, sans);
  }
  let msg = deniedTime > 0 ? denied : noticeTime > 0 ? notice : "";
  if (earlyLeft > 0) msg = "闪早了 · 等青圈";
  if (p.counter > 0) msg = "极限闪避   ·   " + (touchMode ? "点近战" : "按 J") + " 反击";
  else if (slowLeft > 0) msg = "极限闪避   ·   反击已出";
  if (g.recent && g.time < g.introUntil + 1 && !msg) msg = g.recent;
  if (!g.training && g.room > 0 && g.time < g.introUntil && !msg)
    msg = g.site.name + "   ·   " + styles[g.style] + "   /   " + prizes[g.reward][0];

  if (msg) {
    const y = p.y - g.camera.y < 208 ? 490 : 146;
    brush(640, y, 590, 44, "#031527ec");
    text(msg, 640, y, 21, gold);
  }
  if (p.ammo < p.maxAmmo)
    for (let i = 0; i < (g.has("stock") ? 2 : 4); i++)
      rect(213 + i * 18, 82, 15, 4, i < p.stock ? jade : "#466273");
  if (g.has("layout")) {
    const x = touchMode ? 340 : 1082,
      y = touchMode ? 662 : 677;
    const hot = control(x, y, 184, 64, () => g.toggleLayout(), false);
    panel(x, y, 184, 56, hot);
    text((touchMode ? "" : "R  ") + (g.placing ? "切换连射" : "切换布阵"), x, y, 20, gold);
  }
  const meterX = touchMode ? 524 : 518;
  if (touchMode) {
    drawTouch(g);
    panel(640, 664, 370, 64);
    text("风筝 " + p.ammo + " / " + p.maxAmmo, 535, 664, 21, gold, 800, sans);
    for (let i = 0; i < p.maxAmmo; i++) {
      ctx.globalAlpha = i < p.ammo ? 1 : 0.28;
      sprite(12, 620 + i * 31, 664, 38);
    }
    ctx.globalAlpha = 1;
  } else {
    panel(640, 668, 908, 70);
    text("J   近战三连", 314, 664, 21, ivory);
    text(
      "K   " + (n ? "回收" : layout ? "长按放点" : "风筝 " + p.ammo + "/" + p.maxAmmo),
      606,
      656,
      20,
      gold,
    );
    for (let i = 0; i < p.maxAmmo; i++) {
      ctx.globalAlpha = i < p.ammo ? 1 : 0.22;
      sprite(12, 606 + (i - (p.maxAmmo - 1) / 2) * 28, 684, 33);
    }
    ctx.globalAlpha = 1;
    text("空格   闪避   " + p.charge + "/2", 882, 664, 21, jade);
  }
  rect(meterX, 703, 215, 6, "#22384b");
  rect(meterX, 703, p.ammo >= p.maxAmmo ? 215 : (215 * p.recharge) / g.ammoInterval, 6, jade);
  if (p.ammo < p.maxAmmo)
    text(
      Math.max(0, g.ammoInterval - p.recharge).toFixed(1) + "秒",
      meterX + 253,
      686,
      16,
      jade,
      700,
      sans,
    );
}
function reward() {
  const g = game,
    isDoor = g.menu === "doors",
    list = isDoor ? g.options : g.deals;
  rect(0, 0, 1280, 720, "#020811da");
  text(
    "已过 " +
      (g.room + 1) +
      " 房     ·     铜钱 " +
      g.coins +
      "     ·     生命 " +
      g.player.hp +
      "/" +
      g.maxHp,
    640,
    75,
    21,
    gold,
  );
  text(isDoor ? "选择下一扇门" : g.menu === "trade" ? "灯下夜市" : "河神的赠礼", 640, 134, 38, ivory);
  list.forEach((o, i) => {
    const x = 640 + (i - (list.length - 1) / 2) * 368,
      k = o.reward || o.key;
    const [name, desc, tile] = prizes[k] || ["攒下铜钱", "不买，继续前进", 6];
    const can = isDoor || g.coins >= o.price,
      hot = can && control(x, 370, 328, 359, () => choose(i));
    const y = hot ? 360 : 370,
      color = k === "kite" ? "#dfa4ff" : o.elite ? red : gold;
    panel(x, y, 328, 359, hot);
    text(
      isDoor
        ? (o.elite ? "精英  ·  多得 23 钱" : k === "boss" ? "首领战" : "普通战") +
            "   /   " +
            styles[o.style]
        : o.price
          ? "花费 " + o.price + " 钱"
          : "免费",
      x,
      y - 137,
      19,
      color,
    );
    glow(x, y - 63, 99, color + "45");
    sprite(tile, x, y - 60, 106);
    text(name, x, y + 18, 27, ivory);
    text(desc, x, y + 64, 18, jade, 600, sans);
    text(can ? "〔 " + (i + 1) + " 〕" : "铜钱不足", x, y + 125, 20, can ? gold : red);
  });
  const earned =
    g.reward === "kite"
      ? "已学布阵 · 点切换布阵或按 R，长按放点，轻点回收"
      : g.reward === "art"
        ? "新招式已生效"
        : g.reward === "boss"
          ? homes[g.chapter].letter
          : "已获得 · " + prizes[g.reward][1];
  brush(640, 580, 990, 45, "#104038ec");
  text(g.earned || earned, 640, 580, 21, jade, 800, sans);
  text(isDoor ? "击破门后的敌人，获得对应奖励" : "选好后继续选门", 640, 616, 18, ivory);
  if (!g.short) text("入房自动保存  ·  战败保留 35% 铜钱", 640, 650, 17, jade);
}
function workshop() {
  ctx.drawImage(art.market, 0, 0, 1280, 720);
  rect(0, 0, 1280, 720, "#010919bd");
  panel(640, 360, 902, 608);
  text("收灯人的工坊", 640, 113, 34, gold);
  text("留存铜钱 " + (records.bank || 0) + "    ·    购买后从下一局生效", 640, 171, 20, ivory);
  metaItems.forEach(([name, desc, cost, max], i) => {
    const y = 253 + i * 106,
      l = records.talents[i],
      price = cost * (l + 1);
    const can = l < max && records.bank >= price;
    const hot =
      can &&
      control(640, y, 774, 88, () => {
        records.bank -= price;
        records.talents[i]++;
        saveRecords();
        music.play("bell");
        buttons = [];
      });
    panel(640, y, 774, 88, hot);
    text(name + "  " + l + "/" + max, 340, y, 21, ivory, 700, sans, "left");
    text(desc, 626, y, 20, jade);
    text(l === max ? "已满" : price + " 铜钱", 916, y, 20, can ? gold : "#a5a9af");
  });
  menuItem("返回", 640, 587, home);
}

function upgrades() {
  rect(0, 0, 1280, 720, "#020812db");
  text(game.site.name + "  ·  已清场", 640, 78, 18, jade);
  text(game.room === 0 ? "开局选一招" : "选一招，立即生效", 640, 131, 38, gold);
  game.cards.forEach(({ name, detail, description, group, key }, i) => {
    const x = 640 + (i - (game.cards.length - 1) / 2) * 358,
      hot = control(x, 367, 326, 355, () => choose(i)),
      y = hot ? 357 : 367;
    const color = [gold, jade, "#cdb2ff"][group];
    panel(x, y, 326, 355, hot);
    text(["J   近战", "K   风筝", "空格   闪避"][group], x, y - 137, 16, color, 600, sans);
    const k = (uiTime * 0.8) % 1,
      ax = x - 72,
      ay = y - 79;
    glow(x, ay, 90, color + "30");
    sprite(0, ax, ay, 66);
    sprite(1, x + 77, ay, 49);
    if (key === "wave") {
      for (const a of [-0.35, 0, 0.35]) {
        const q = at(point(ax, ay), a, 145 * k);
        round(q.x, q.y, 20, null, gold, 4, a - 1.2, a + 1.2);
      }
    } else if (key === "pair") {
      for (const j of [-1, 0, 1]) sprite(12, ax + 155 * k, ay + j * 24 * k, 34, 1.57);
    } else if (key === "blast") {
      sprite(12, ax + Math.min(1, k * 1.6) * 145, ay, 39, 1.57);
      if (k > 0.6) round(ax + 145, ay, (k - 0.6) * 115, "#ff843c50", gold, 4);
    } else if (key === "spin" || key === "echo") {
      const xx = ax + Math.min(1, k * 2) * 117;
      sprite(0, xx, ay, 66);
      round(key === "spin" ? xx : ax, ay, k * 53, "#97ffe433", jade, 4);
    } else if (key === "double") {
      for (let j = 0; j < 2; j++)
        round(ax, ay, 36 + j * 14, null, j ? gold : ivory, 5, k * 9 + j * 2 - 2, k * 9 + j * 2);
    } else if (group === 0) {
      round(ax, ay, 40, null, color, 4, k * 6 - 1.8, k * 6);
      if (key === "wave") round(ax + 162 * k, ay, 23, null, gold, 4, -1.3, 1.3);
      else round(ax, ay, 62 * k, null, color, 2);
    } else if (group === 1) {
      for (const j of [-1, 1])
        sprite(12, ax + 155 * k, ay + j * (key === "split" ? Math.max(0, k - 0.5) * 65 : 12), 34, 1.57);
    } else {
      polygon([point(ax, ay - 26), point(ax, ay + 26), point(ax + 150 * k, ay)], "#7afffa36", color, 2);
      sprite(5, ax + 150 * k, ay, 41);
      round(ax + 150 * k, ay, k * 37, null, color, 2);
    }
    text(name, x, y - 13, 29, ivory, 900);
    rule(x, y + 18, 227, color);
    text(detail, x, y + 50, 17, color, 700, sans);
    text(description, x, y + 83, 15, ivory, 500, sans);
    text("〔 " + (i + 1) + " 〕", x, y + 139, 18, hot ? gold : ivory);
  });
  text("三招只选一招   ·   点击卡片或按 1 / 2 / 3", 640, 593, 17, ivory, 500, sans);
  text(
    "Lv. " + game.player.level + "    铜钱 " + game.coins + "    已救 " + game.rescued.length + " 户",
    640,
    640,
    16,
    gold,
    600,
    sans,
  );
}
function pauseMenu() {
  rect(0, 0, 1280, 720, "#020b1acc");
  panel(640, 360, 430, 515);
  panel(220, 360, 330, 515);
  panel(1060, 360, 330, 515);
  text("本局已学", 220, 147, 23, gold);
  [...game.owned].forEach((k, i) => {
    const c = skills.find((s) => s.key === k);
    if (!c) return;
    const spacing = Math.min(53, 410 / game.owned.size),
      y = 181 + i * spacing;
    text(c.name, 220, y, 17, jade);
    if (spacing >= 37) text(c.detail, 220, y + 18, 14, ivory);
  });
  text("本局进度", 1060, 147, 23, gold);
  [
    game.site.name,
    "第 " + (game.room + 1) + " 房",
    "伤害 " + Math.round(game.power * 100) + "%",
    "铜钱 " + game.coins,
    "极闪 " + game.stats.perfect + " 次",
    "回收 " + game.stats.cuts + " 次",
    game.training
      ? "练习不影响正式局"
      : game.short
        ? "试炼不存档"
        : saveFailed
          ? "存档失败"
          : "已保存房间入口",
  ].forEach((v, i) => text(v, 1060, 215 + i * 52, 18, jade));

  text("暂 歇", 640, 162, 36, gold, 900);
  rule(640, 201, 282);
  menuItem("继 续 游 戏", 640, 248, pause);
  menuItem("玩 法 说 明", 640, 308, () => go("help"));
  menuItem("声音  ·  " + (music.enabled ? "开" : "关"), 640, 368, () => music.toggle());
  menuItem("震动  ·  " + (shakeOn ? "开" : "关"), 640, 428, () => (shakeOn = !shakeOn));
  menuItem(game.training ? "重置练习" : game.short ? "重新开始" : "另开新局", 640, 488, () =>
    start(game.training ? "practice" : game.short),
  );
  menuItem("回到主画面", 640, 548, home);
}
function summary() {
  const { stats, outcome, short, time } = game;
  const won = outcome === "万灯重明" || outcome === "试炼通过";
  rect(0, 0, 1280, 720, "#020916af");
  panel(640, 360, 568, 535);
  const ending = short
    ? won
      ? "更鼓已响，长街的另一头还有人在等你。"
      : "这次，有人先你一步敲了门。"
    : won
      ? game.rescued.length === 5
        ? "门都关好了。街上只剩你一个人的脚步。"
        : "纸狮散了，没亮灯的门里却还有说话声。"
      : "天亮了。门外那个人，长着你的脸。";
  text(outcome, 640, 141, 38, won ? gold : "#fba687", 900);
  text(ending, 640, 185, 16, ivory);
  rule(640, 210, 394);
  const roster = game.rescued.map((id) => homes[id].name).join(" · ");
  const rows = [
    ["送魂归家", roster || "尚无人归"],
    ["总伤 / 最高一击", stats.damage.toLocaleString() + " / " + stats.peak],
    ["第 " + (game.room + 1) + " 房 · " + game.site.name, timeString(time)],
    ["击破数", stats.kills],
    ["近战 / 放风筝", stats.slashes + " / " + stats.volleys],
    ["精准闪避", stats.perfect],

    [
      short ? "回收次数" : "留存铜钱",
      short ? stats.cuts : "+" + game.kept + "   ·   工坊可用 " + records.bank,
    ],
  ];
  rows.forEach(([key, v], i) => {
    text(key, 456, 241 + i * 33, 18, "#c6d5d7", 500, sans, "left");
    text(v, 824, 241 + i * 33, 18, ivory, 700, sans, "right");
  });
  menuItem("再 来 一 局", 640, 506, () => start(short));
  menuItem("回到主画面", 640, 564, home);
}
function draw() {
  buttons = [];
  if (screenMode === "workshop") workshop();
  else if (screenMode === "replace") {
    ctx.drawImage(art.market, 0, 0, 1280, 720);
    panel(640, 360, 720, 365);
    text("新局会覆盖当前房间存档", 640, 254, 27, gold);
    menuItem("保留存档", 640, 342, home);
    menuItem("覆盖并开始", 640, 413, () => {
      delete records.resume;
      start();
    });
  } else if (screenMode === "title") title();
  else if (screenMode === "intro") prologue();
  else if (screenMode === "letters") letters();
  else if (screenMode === "help") help();
  else {
    drawField(game);
    if (screenMode === "play") {
      hud(game);
      if (saveFailed) text("存档失败 · 请保持网页打开", 640, 172, 16, red);
    }
    if (screenMode === "celebrate") {
      const alpha = Math.sin((celebration / 1.6) * Math.PI);
      ctx.globalAlpha = alpha * 0.28;
      rect(0, 0, 1280, 720, gold);
      ctx.globalAlpha = 1;
      embers(uiTime * 4, 165);
    }
    if (screenMode !== "play") buttons = [];
    if (screenMode === "reward") reward();
    if (screenMode === "pause") pauseMenu();
    if (screenMode === "upgrade") upgrades();
    if (screenMode === "end") summary();
  }
  canvas.style.cursor = buttons.some((b) => hitTest(b, pointer)) ? "pointer" : "default";
}
function keyVector() {
  if (stick) return copy(stick.v);
  const active = (a, b) => down.has(a) || down.has(b);
  return point(
    active("KeyD", "ArrowRight") - active("KeyA", "ArrowLeft"),
    active("KeyS", "ArrowDown") - active("KeyW", "ArrowUp"),
  );
}
function update(dt) {
  uiTime += dt;
  if (screenMode === "celebrate") {
    ageEffects(dt);
    celebration -= dt;
    if (celebration <= 0) go("end");
    return;
  }
  if (screenMode !== "play") return;
  ageEffects(dt);
  music.update(game);
  if (stopTime > 0) {
    if (game.kiteHold && !game.kiteHold.done && (game.kiteHold.age += dt) >= 0.32) {
      game.kiteHold.done = true;
      game.plant();
    }
    return;
  }
  const practice =
    game.footfall && game.threat?.source === game.footfall && game.threat.eta <= game.dodgeWindow;
  const scale = slowLeft > 0 ? 0.22 + 0.78 * (1 - clamp(slowLeft / 0.22, 0, 1)) : practice ? 0.55 : 1;
  carry += dt * scale;
  const input = keyVector();
  input.speedScale = scale;
  input.walk = down.has("ShiftLeft") || down.has("ShiftRight");
  input.attack = down.has("KeyJ") || mouseFiring || [...contacts.values()].includes("strike");
  if (mouseFiring && pointer) input.aim = game.world(pointer);
  if (game.fireHeld && game.throwAim && pointer) input.throwAim = game.world(pointer);
  while (carry >= fixed) {
    carry -= fixed;
    game.tick(fixed, input);
    if (game.outcome) {
      finish();
      break;
    }
    if (game.cards || game.menu) {
      go(game.cards ? "upgrade" : "reward");
      choiceDelay = uiTime + 0.22;
      break;
    }
    if (stopTime > 0) {
      carry = 0;
      break;
    }
  }
  if (game.tether && !game.tether.landed)
    effect("shadow", game.player, slowLeft > 0 ? 0.33 : 0.16, { flip: game.player.facing < 0 });
}
function frame(now) {
  const delta = Math.min(0.075, (now - lastFrame) / 1000);
  lastFrame = now;
  update(delta);
  draw();
  requestAnimationFrame(frame);
}
function coords(e) {
  const r = canvas.getBoundingClientRect();
  return point(((e.clientX - r.left) * 1280) / r.width, ((e.clientY - r.top) * 720) / r.height);
}

let touchMode = navigator.maxTouchPoints > 0 || matchMedia("(pointer:coarse)").matches;
const contacts = new Map();
let stick = null;
function resetContacts() {
  contacts.clear();
  stick = null;
  if (game) {
    game.kiteHold = null;
    game.fireHeld = false;
  }
}
const pads = [
  ["strike", 1133, 551, 78],
  ["kite", 1174, 379, 66],
  ["dash", 965, 571, 65],
];
function drawTouch(g) {
  const center = stick?.base || point(166, 527);
  round(center.x, center.y, 95, "#0516249c", "#c1e0d196", 3);
  const dot = stick?.dot || center;
  round(dot.x, dot.y, 42, "#6bd7cb75", ivory, 2);
  for (const [id, x, y, r] of pads) {
    const active = [...contacts.values()].includes(id),
      color = id === "kite" ? gold : id === "dash" ? jade : ivory;
    round(x, y, r, active ? "#327580e8" : "#061726d9", color, 3);
    round(x, y, r - 7, null, color + "6f", 1);
    text(
      id === "strike"
        ? g.player.counter > 0
          ? "反击"
          : "近战"
        : id === "dash"
          ? "闪避"
          : g.anchors.length
            ? "回收"
            : "风筝",
      x,
      y - 9,
      25,
      color,
    );
    text(
      id === "strike"
        ? "按住连击"
        : id === "dash"
          ? g.player.charge + " / 2"
          : g.placing
            ? "长按放点"
            : g.player.ammo
              ? "按住连射"
              : "无限纸燕",
      x,
      y + 24,
      17,
      ivory,
    );
  }
}
function steer(q) {
  if (!stick) return;
  const a = angleTo(stick.base, q),
    d = dist(q, stick.base);
  stick.dot = at(stick.base, a, Math.min(75, d));
  stick.v = d > 14 ? at(point(0, 0), a, 1) : point(0, 0);
}
function touchStart(e, q) {
  const id = e.pointerId;
  canvas.setPointerCapture(id);
  if (q.x < 610 && !stick) {
    contacts.set(id, "move");
    stick = { base: q, dot: q, v: point(0, 0) };
    return;
  }
  for (const [kind, x, y, r] of pads) {
    if (dist(q, { x, y }) > r + 16 || [...contacts.values()].includes(kind)) continue;
    contacts.set(id, kind);
    if (kind === "dash") game.press(keyVector());
    if (kind === "kite") game.kiteDown();
    if (kind === "strike") game.cast("strike");
    return;
  }
}
function endPointer(e) {
  if (e.pointerType !== "touch") {
    if (e.button === 0) mouseFiring = false;
    if (e.type === "pointercancel") {
      mouseFiring = false;
      if (game) {
        game.kiteHold = null;
        game.fireHeld = false;
      }
    } else if (e.button === 2 && game && screenMode === "play") game.kiteUp();
    return;
  }
  const kind = contacts.get(e.pointerId);
  contacts.delete(e.pointerId);
  if (kind === "move") stick = null;
  if (kind === "dash") game.release();
  if (kind === "kite") {
    if (e.type === "pointerup") game.kiteUp();
    else {
      game.kiteHold = null;
      game.fireHeld = false;
    }
  }
}
canvas.addEventListener("pointermove", (e) => {
  if (e.pointerType === "touch") {
    if (contacts.get(e.pointerId) === "move") steer(coords(e));
  } else pointer = coords(e);
});
canvas.addEventListener("pointerleave", () => (pointer = null));
canvas.addEventListener("contextmenu", (e) => e.preventDefault());
window.addEventListener("pointerup", endPointer);
window.addEventListener("pointercancel", endPointer);
canvas.addEventListener("lostpointercapture", (e) => {
  if (contacts.has(e.pointerId)) endPointer(e);
});
canvas.addEventListener("pointerdown", (e) => {
  e.preventDefault();
  music.unlock();
  const q = coords(e);
  if (e.pointerType === "touch") touchMode = true;
  const b = buttons.find((b) => hitTest(b, q));
  if (b) {
    if (e.button === 0) b.action();
    return;
  }
  if (screenMode !== "play") return;
  if (e.pointerType === "touch") {
    touchStart(e, q);
    return;
  }
  pointer = q;
  canvas.setPointerCapture(e.pointerId);
  if (e.button === 0) {
    mouseFiring = true;
    game.cast("strike", game.world(pointer));
  }
  if (e.button === 2) game.kiteDown(game.world(pointer));
});

window.addEventListener("keydown", (e) => {
  if (e.metaKey || e.ctrlKey || e.altKey) return;
  const code = e.code;

  if (code.startsWith("Arrow") || code === "Space") e.preventDefault();
  if (e.repeat) return;
  music.unlock();
  if (code === "KeyM") {
    music.toggle();
    return;
  }
  if (code === "Escape") {
    pause();
    return;
  }
  if (screenMode === "play") {
    if (code === "KeyR") game.toggleLayout();
    else if (code === "Space") game.press(keyVector());
    else if (code === "KeyK") game.kiteDown();
    else {
      down.add(code);
      if (code === "KeyJ") game.cast("strike");
    }
    return;
  }
  if (screenMode === "end" && code === "KeyR") {
    start(game.short);
    return;
  }
  if (["upgrade", "reward"].includes(screenMode) && /^Digit[123]$/.test(code)) {
    choose(+code.slice(-1) - 1);
    return;
  }
  const options = buttons.filter((b) => b.id >= 0);
  if (!options.length) return;
  if (code === "Enter" || (code === "Space" && screenMode !== "upgrade")) options[focused]?.action();
  else if (code.startsWith("Arrow") || ["KeyW", "KeyS", "KeyA", "KeyD"].includes(code)) {
    pointer = null;
    const next = ["ArrowDown", "ArrowRight", "KeyD", "KeyS"].includes(code);
    focused = (focused + (next ? 1 : -1) + options.length) % options.length;
  }
});
window.addEventListener("keyup", (e) => {
  down.delete(e.code);
  if (e.code === "KeyK" && screenMode === "play") game.kiteUp();
  if (e.code === "Space") game?.release();
});
function loseFocus() {
  resetContacts();
  down.clear();
  if (screenMode === "play") pause();
}
window.addEventListener("blur", loseFocus);
document.addEventListener("visibilitychange", () => {
  if (document.hidden) loseFocus();
});
loadArt()
  .then(() => {
    draw();
    clearTimeout(loadingTimer);
    document.getElementById("loading").remove();
    requestAnimationFrame(frame);
    if (typeof dialogue === "undefined") {
      const voice = document.createElement("script");
      voice.src = "voices.js";
      voice.async = true;
      document.head.appendChild(voice);
    }
  })
  .catch((error) => {
    clearTimeout(loadingTimer);
    bootError("未能点亮灯市，请重新载入");
    console.error(error);
  });
