"use strict";

const canvas = document.querySelector("canvas");
const ctx = canvas.getContext("2d", { alpha: false });
const ink = "#100e0d",
  gold = "#e5bc7d",
  ivory = "#f6efdf",
  jade = "#92f4df",
  red = "#ff513e";
const song = '"Songti SC","STSong","Noto Serif CJK SC",serif';
const sans = '"PingFang SC","Microsoft YaHei",sans-serif';
const art = {};
const sprites = [];
const music = new Music();

async function loadArt() {
  const keys = ["night", "titleInk", "combat", "prologue", "market", "cast", "spirits", "omens", "stride"];
  let count = 0;
  await Promise.all(
    keys.map(
      (key) =>
        new Promise((resolve, reject) => {
          const img = new Image();
          img.onload = () => {
            art[key] = img;
            document.getElementById("progress").textContent = "点灯中  " + ++count + " / " + keys.length;
            resolve();
          };
          img.onerror = () => {
            img.onerror = () => reject(new Error("图片载入失败 " + key));
            img.src = "art/" + key + ".png";
          };
          img.src = packedArt[key];
        }),
    ),
  );
  // Cache each cell at gameplay resolution to keep large crowds inexpensive.
  for (let i = 0; i < 28; i++) {
    const tile = document.createElement("canvas");
    tile.width = tile.height =
      [132, 92, 156, 128, 260, 164, 264, 264, 120, 156, 176, 196, 108, 170][i] || 154;
    const g = tile.getContext("2d");
    g.imageSmoothingQuality = "high";
    const cell = i >= 26 ? i - 24 : i >= 20 ? i - 20 : i >= 14 ? i - 14 :
      [0, 0, 1, 2, 3, 4, 4, 5, 0, 1, 2, 3, 4, 5][i];
    let sheet = art.spirits;
    if (i >= 26) sheet = art.cast;
    else if (i >= 20) sheet = art.combat;
    else if (i >= 14) sheet = art.stride;
    else if ([0, 5, 9, 12, 13].includes(i)) sheet = art.cast;
    else if (i >= 8) sheet = art.omens;
    const size = sheet.naturalWidth / 3;
    g.drawImage(
      sheet,
      (cell % 3) * size,
      Math.floor(cell / 3) * size,
      size,
      size,
      0,
      0,
      tile.width,
      tile.height,
    );
    // Discard faint atlas bleed when compositing sprites over dark floors.
    if (sheet !== art.omens) {
      const pixels = g.getImageData(0, 0, tile.width, tile.height);
      for (let j = 3; j < pixels.data.length; j += 4)
        pixels.data[j] = Math.max(0, (pixels.data[j] - 48) * 255 / 207);
      g.putImageData(pixels, 0, 0);
    }
    sprites.push(tile);
  }
  for (const w of waves) {
    const tile = document.createElement("canvas");
    tile.width = tile.height = 92;
    const g = tile.getContext("2d");
    g.drawImage(sprites[1], 0, 0);
    g.globalCompositeOperation = "source-atop";
    g.globalAlpha = 0.19;
    g.fillStyle = w.tint;
    g.fillRect(0, 0, 92, 92);
    w.sprite = sprites.push(tile) - 1;
  }
}
function text(s, x, y, size, color = ivory, weight = 600, font = song, align = "center") {
  ctx.font = weight + " " + size + "px " + font;
  ctx.textAlign = align;
  ctx.textBaseline = "middle";
  ctx.fillStyle = color;
  ctx.fillText(s, x, y);
}
function rect(x, y, w, h, color) {
  ctx.fillStyle = color;
  ctx.fillRect(x, y, w, h);
}
function polygon(points, fill, stroke, width = 1, close = true) {
  ctx.beginPath();
  for (const p of points) ctx.lineTo(p.x, p.y);
  if (close) ctx.closePath();
  if (fill) {
    ctx.fillStyle = fill;
    ctx.fill();
  }
  if (stroke) {
    ctx.strokeStyle = stroke;
    ctx.lineWidth = width;
    ctx.stroke();
  }
}
function line(a, b, color, width = 1) {
  polygon([a, b], null, color, width, false);
}
function round(x, y, r, fill, stroke, w = 1, start = 0, end = tau) {
  ctx.beginPath();
  ctx.arc(x, y, r, start, end);
  if (fill) {
    ctx.fillStyle = fill;
    ctx.fill();
  }
  if (stroke) {
    ctx.strokeStyle = stroke;
    ctx.lineWidth = w;
    ctx.stroke();
  }
}
function diamond(x, y, r, fill, stroke) {
  polygon([point(x - r, y), point(x, y - r), point(x + r, y), point(x, y + r)], fill, stroke);
}
function glow(x, y, r, color) {
  const g = ctx.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, color);
  g.addColorStop(1, "transparent");
  rect(x - r, y - r, r * 2, r * 2, g);
}
function sprite(i, x, y, size, angle = 0, flip = false, scaleY = 1) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.scale(flip ? -1 : 1, scaleY);
  ctx.drawImage(sprites[i], -size / 2, -size / 2, size, size);
  ctx.restore();
}
function shade(x, y, w) {
  ctx.beginPath();
  ctx.ellipse(x, y, w, w * 0.32, 0, 0, tau);
  ctx.fillStyle = "#02091c80";
  ctx.fill();
}
function timeString(t) {
  const pad = (n) => String(Math.floor(n)).padStart(2, "0");
  return pad(t / 60) + ":" + pad(t % 60);
}
function embers(t, n) {
  for (let i = 1; i <= n; i++) {
    const y = 740 - ((i * 127 + t * (8 + (i % 29))) % 760);
    const x = (i * 239 + t * 12 + Math.sin(t * 0.78 + i) * 24) % 1290;
    ctx.globalAlpha = 0.45 + 0.34 * Math.cos(i + t * 1.7);
    if (i % 4 === 0) glow(x, y, 10, "#ff972890");
    line(point(x, y), point(x + 1 + (i % 4), y - 1 - (i % 3)), i % 3 ? "#ffe093" : "#ff8e54", 1 + (i % 2));
  }
  ctx.globalAlpha = 1;
}
let slowLeft = 0,
  earlyLeft = 0,
  refund = 0;
let numbers = [],
  warningTime = 0,
  warningText = "",
  boost = null,
  boostTime = 0,
  denied = "",
  deniedTime = 0;
let particles = [],
  effects = [],
  shake = 0,
  damageFade = 0,
  stopTime = 0,
  notice = "",
  noticeTime = 0;
function resetEffects() {
  slowLeft = earlyLeft = 0;
  numbers = [];
  warningTime = boostTime = deniedTime = 0;
  particles = [];
  effects = [];
  shake = damageFade = stopTime = noticeTime = 0;
}
function effect(kind, pos, life, data = {}) {
  effects.push({ kind, ...copy(pos), life, total: life, ...data });
}
function battleFX(kind, obj, n) {
  if (kind !== "burst") music.play(kind, kind === "slash" ? obj : kind === "cut" ? obj.targets.length : n);
  switch (kind) {
    case "shock": {
      effect("shock", obj, 0.79, n);
      for (const q of n.hits) {
        effect("ring", q, 0.36, { r: 94, color: gold });
        for (let i = 0; i < 14; i++)
          particles.push({
            ...q,
            v: at(point(0, 0), (i * tau) / 14, 160 + Math.random() * 320),
            life: 0.24 + Math.random() * 0.16,
            color: i % 2 ? gold : jade,
          });
      }
      shake = 8;
      stopTime = 0.085;
      break;
    }
    case "entered":
      saveRun(obj);
      resetEffects();
      music.play("bell");
      break;
    case "interrupt":
      effect("words", obj, 0.65, { label: "打断", color: jade });
      break;
    case "damage": {
      const last = numbers.find(
        (f) =>
          f.target === obj && f.source === n.source && f.blocked === n.blocked && f.total - f.life < 0.065,
      );
      if (last) {
        last.value += n.value;
        break;
      }
      if (numbers.length >= 46) numbers.shift();
      numbers.push({
        ...copy(obj),
        ...n,
        target: obj,
        drift: Math.sin(obj.phase + numbers.length) * 22,
        life: 0.63,
        total: 0.63,
      });
      break;
    }
    case "danger":
      warningText = obj.name + "潮  ·  " + obj.tip;
      warningTime = 3.7;
      break;
    case "shatter":
      effect("words", obj, 0.67, { label: "破盾", color: gold });
      effect("ring", obj, 0.27, { r: 92, color: ivory });
      break;
    case "upgrade":
      boost = obj;
      boostTime = 2.1;
      effect("ring", game.player, 0.45, { r: 75, color: jade });
      break;
    case "shot":
      obj.throwStart = game.time;
      obj.throwAngle = game.shots[game.shots.length - 1].angle;
      break;
    case "impact": {
      const big = n.big && !n.block;
      for (let i = 0; i < (big ? 13 : 6); i++) {
        const v = at(point(0, 0), n.a + (Math.random() - 0.5) * 2.8, 110 + Math.random() * 390);
        particles.push({
          ...copy(obj),
          v,
          life: 0.11 + Math.random() * 0.14,
          color: n.block ? "#79caff" : i % 2 ? gold : ivory,
        });
      }
      if (big) {
        shake = 4.5;
        stopTime = Math.max(stopTime, 0.05);
        effect("ring", obj, 0.24, { r: 65, color: gold });
      } else stopTime = Math.max(stopTime, 0.014);
      break;
    }
    case "column":
      effect("column", { x: obj.x, y: game.player.y }, 0.31);
      music.play("blast");
      break;
    case "swipe":
      effect("ring", obj.target, 0.21, { r: obj.rad, color: red });
      break;
    case "reload":
      effect("words", obj, 0.5, { label: "风筝 +1", color: jade });
      break;
    case "blocked":
      denied = obj;
      deniedTime = 1;
      break;
    case "summon":
      effect("ring", obj, 0.45, { r: 83, color: "#e398ff" });
      break;
    case "heavy":
    case "storm":
      effect(kind, obj, 0.38, { radius: obj.radius });
      shake = kind === "heavy" ? 4 : 3;
      stopTime = 0.028;
      break;
    case "voice":
      music.call(obj, game.chapter >= 3 ? -0.72 : 0.61);
      effect("whisper", game.player, 3.1, {
        label: [
          "爹，你回来了。",
          "阿照，开门。",
          "热汤面，趁热吃。",
          "我在门外。你身后的是谁？",
          "别回头。",
          "快回来吧。",
        ][obj],
      });
      break;
    case "surge":
      effect("ring", obj, 0.7, { r: 200, color: gold });
      notice = "百灯借火 · 八秒无限冲刺";
      noticeTime = 2;
      break;
    case "chapter":
      notice = ["", "药铺余灯", "两街择一", "无影花车", "谁在叩门"][obj];
      noticeTime = 2;
      break;
    case "soul":
      effect("soul", obj, 0.53, { to: game.player });
      break;
    case "tie":
      obj.tug = 0.105;
      effect("ring", obj, 0.14, { r: 18, color: ivory });
      break;
    case "charged":
      effect("words", obj, 0.5, { label: "围灯成阵", color: gold });
      break;
    case "counter":
      effect("wave", obj, 0.45, { end: obj.end });
      effect("words", game.player, 0.8, { label: "还 鼓", color: "#ffac87" });
      shake = 5;
      stopTime = 0.06;
      break;
    case "return":
      effect("words", obj, 0.6, { label: "回 梭", color: jade });
      break;
    case "fan":
      effect("fan", obj.origin, 0.4, { trail: obj.trail });
      break;
    case "unravel":
      effect("unravel", obj, 1.3);
      for (let i = 0; i < 27; i++)
        effect("soul", obj, 0.8 + (0.7 * (i % 7)) / 7, {
          to: point(70 + ((i * 197) % 1140), i % 2 ? 46 : 667),
          angle: i,
        });
      break;
    case "break":
      effect("ring", obj, 0.55, { r: 220, color: ivory });
      shake = 6;
      stopTime = 0.07;
      break;
    case "decoy":
      effect("ring", obj, 0.6, { r: 120, color: red });
      notice = "纸门后的声音，和你一模一样";
      noticeTime = 2.6;
      break;
    case "home":
      if (obj.id === 0 || obj.id === 4) music.call(obj.id === 0 ? 0 : 5, 0.43);
      notice = obj.name + " · 魂归   " + obj.gift;
      noticeTime = 2.75;
      effect("ring", obj, 0.85, { r: 156, color: gold });
      for (let i = 0; i < obj.need; i++) effect("soul", game.player, 0.6 + i * 0.08, { to: obj, angle: i });
      effect("letter", obj, 3, { label: obj.letter });
      rememberHome(obj.id);
      break;
    case "dash":
      effect("ring", obj, 0.28, { r: 50, color: jade });
      break;
    case "burst":
      effect("fold", obj, 0.17, {
        tile: foeTile[obj.kind],
        size: obj.r * 2.6,
        dir: game.tether ? angleTo(obj, game.tether.origin) : 0,
      });
      for (let i = 0; i < 9 && particles.length < 460; i++) {
        const dir = game.tether ? angleTo(obj, game.tether.origin) : Math.random() * tau;
        const v = at(point(0, 0), dir + (Math.random() - 0.5) * 3, 65 + Math.random() * 250);
        particles.push({
          ...copy(obj),
          v,
          life: 0.22 + Math.random() * 0.2,
          color: [ivory, gold, "#ff8c4d", jade][i % 4],
        });
      }
      break;
    case "cut": {
      const count = obj.targets.length;
      effect("snap", obj.origin, 0.24, {
        end: obj.end,
        targets: obj.targets.map(copy),
        trail: obj.trail,
        tide: obj.tide,
      });
      if (obj.echo) effect("ring", obj.origin, 0.52, { r: 125, color: jade });
      if (count >= 2) {
        shake = Math.max(shake, count >= 6 ? 4 : 1.7);
        stopTime = Math.max(stopTime, count >= 6 ? 0.057 : 0.018);
        effect("words", obj.end, 0.78, {
          label: (obj.echo ? "回响  " : "一线  ") + count + " 结",
          color: gold,
        });
      }
      if (count >= 6) effect("ring", obj.end, 0.35, { r: 90, color: gold });
      break;
    }
    case "blast":
      effect("ring", obj, 0.4, { r: n, color: red });
      shake = 3;
      break;
    case "hurt":
      earlyLeft = 0;
      shake = 6;
      damageFade = 0.38;
      break;
    case "early":
      earlyLeft = 0.72;
      break;
    case "step":
      effect("dust", { x: obj.x - obj.facing * 7, y: obj.y + 18 }, 0.21);
      break;
    case "perfect":
      slowLeft = 0.8;
      earlyLeft = 0;
      refund = n;
      effect("ring", obj, 0.58, { r: 142, color: jade });
      stopTime = 0.045;
      break;
    case "treasure":
      boostTime = warningTime = 0;
      effect("ring", game.player, 0.7, { r: 170, color: jade });
    case "notice":
      notice = obj;
      noticeTime = 2.6;
      break;
  }
}
function ageEffects(dt) {
  slowLeft = Math.max(0, slowLeft - dt);
  earlyLeft = Math.max(0, earlyLeft - dt);
  warningTime -= dt;
  boostTime -= dt;
  deniedTime -= dt;
  for (const f of numbers) f.life -= dt;
  numbers = numbers.filter((f) => f.life > 0);
  stopTime = Math.max(0, stopTime - dt);
  noticeTime = Math.max(0, noticeTime - dt);
  shake = Math.max(0, shake - dt * 32);
  damageFade = Math.max(0, damageFade - dt);
  for (const f of particles) {
    f.x += f.v.x * dt;
    f.y += f.v.y * dt;
    f.life -= dt;
  }
  for (const e of effects) e.life -= dt;
  effects = effects.filter((e) => e.life > 0);
  particles = particles.filter((f) => f.life > 0);
}
function drawEffects() {
  for (const f of particles) {
    ctx.globalAlpha = clamp(f.life * 5, 0, 1);
    line(f, point(f.x + f.v.x * 0.026, f.y + f.v.y * 0.026), f.color, 3);
  }
  for (const e of effects) {
    const remain = e.life / e.total;
    ctx.globalAlpha = remain;
    const progress = 1 - remain;
    if (e.kind === "shock") {
      const r = 40 + 990 * (1 - remain ** 2);
      ctx.save();
      ctx.globalAlpha = remain;
      for (const [offset, col] of [
        [0, gold],
        [23, ivory],
        [61, jade],
      ]) {
        round(e.x, e.y, Math.max(0, r - offset), null, col, 3 + 6 * remain);
      }
      for (let i = 0; i < 36; i++) {
        const a = (i * tau) / 36;
        line(at(e, a, r * 0.67), at(e, a, r + 18), i % 3 ? gold : jade, 2.5 * remain);
      }
      for (const q of e.lamps) {
        glow(q.x, q.y, 175, "#83ffe986");
        sprite(6, q.x, q.y, 102 * remain);
        for (const target of e.hits) {
          const a = angleTo(q, target);
          const arc = Array.from({ length: 11 }, (_, j) =>
            at(
              at(q, a, (dist(q, target) * j) / 10),
              a + Math.PI / 2,
              j === 0 || j === 10 ? 0 : Math.sin(43 * j + progress * 17) * 14,
            ),
          );
          polygon(arc, null, "#00ffd477", 10 * remain, false);
          polygon(arc, null, ivory, 3 * remain, false);
        }
      }
      ctx.restore();
    }
    if (e.kind === "heavy" || e.kind === "storm") drawPulse(e, remain);
    if (e.kind === "preview") round(game.player.x, game.player.y, e.r, "#ff94511c", "#ffb587", 2);
    if (e.kind === "fold") {
      const pos = at(e, e.dir, progress ** 2 * 48);
      sprite(e.tile, pos.x, pos.y, e.size * (1 + progress * 0.4), progress * 0.5, false, remain ** 2);
      line(at(pos, -0.45, -e.size * 0.6), at(pos, -0.45, e.size * 0.6), ivory, 3 * remain);
    }
    if (
      e.kind === "whisper" &&
      game.player.y - game.camera.y < 531 &&
      !effects.some((f) => f.kind === "letter")
    ) {
      ctx.globalAlpha = Math.min(1, remain * 3, progress * 5);
      brush(game.camera.x + 640, game.camera.y + 241, 356, 33, "#050912df");
      text(
        "「 " + e.label + " 」",
        game.camera.x + 640,
        game.camera.y + 241,
        18,
        game.chapter >= 2 ? "#f6aa99" : ivory,
      );
    }
    if (e.kind === "letter") {
      ctx.globalAlpha = Math.min(1, remain * 4, progress * 7);
      brush(game.camera.x + 640, game.camera.y + 251, 473, 36, "#061426e0");
      text(e.label, game.camera.x + 640, game.camera.y + 251, 17, ivory);
    }
    if (e.kind === "soul") {
      ctx.globalAlpha = Math.min(1, remain * 3);
      const x =
        e.x + (e.to.x - e.x) * progress + Math.cos(e.angle || 0) * 42 * Math.sin(progress * Math.PI);
      const y = e.y + (e.to.y - e.y) * progress - 64 * Math.sin(progress * Math.PI);
      glow(x, y, 26, "#ffba4acd");
      diamond(x, y, 5, ivory);
    }
    if (e.kind === "unravel") {
      const art = sprites[4],
        w = art.width;
      for (const dir of [-1, 1]) {
        ctx.save();
        ctx.translate(e.x + dir * progress * 190, e.y - progress * 85);
        ctx.rotate(dir * progress * 0.9);
        ctx.drawImage(art, dir > 0 ? w / 2 : 0, 0, w / 2, w, dir > 0 ? 0 : -60, -60, 60, 120);
        ctx.restore();
      }
    }
    if (e.kind === "fan") {
      polygon([e, ...e.trail], "#ffc05b80", gold, 4 * remain);
      for (let i = 18; i < e.trail.length; i += 12) line(e, e.trail[i], ivory, 2 * remain);
    }
    if (e.kind === "wave") {
      const a = angleTo(e, e.end);
      const center = at(e, a, 640 * (1 - remain ** 3));
      for (let j = 0; j < 3; j++) {
        const q = at(center, a, -55 * j);
        round(q.x, q.y, 94, null, j === 0 ? ivory : red, remain * (9 - 2 * j), a - 1.22, a + 1.22);
      }
      line(e, center, "#ff886338", 112 * remain);
    }
    if (e.kind === "ring") round(e.x, e.y, e.r * (1 - remain ** 3), null, e.color, remain * 6);
    if (e.kind === "column") {
      rect(e.x - 74, e.y - 228, 148, 750, "#ff5431aa");
      rect(e.x - 3, e.y - 228, 6, 456, ivory);
    }
    if (e.kind === "dust") {
      for (let i = 0; i < 3; i++)
        diamond(e.x + (i - 1) * progress * 10, e.y - i * progress * 4, 2 * remain, "#e9bc8a");
    }
    if (e.kind === "shadow") {
      ctx.globalAlpha = remain * 0.45;
      drawRunner(e.x, e.y, 5, e.flip);
    }
    if (e.kind === "snap") {
      polygon([e, ...e.trail], e.tide ? "#4ffffab0" : "#ffd77b5c");
      line(e, e.end, ivory, remain * 5);
      for (const target of e.targets) {
        line(e, target, "#ffda7cb0", remain * 1.6);
        line(
          point(target.x - 26 * remain, target.y + 12 * remain),
          point(target.x + 26 * remain, target.y - 12 * remain),
          ivory,
          4 * remain,
        );
      }
    }
    if (e.kind === "words") {
      ctx.globalAlpha = Math.min(1, remain * 2);
      ctx.save();
      ctx.shadowColor = "#000";
      ctx.shadowBlur = 5;
      text(e.label, e.x, e.y - 85 + remain * 40, 23, e.color, 900);
      ctx.restore();
    }
  }
  ctx.globalAlpha = 1;
}
function warning(e) {
  if (e.kind === "shade" && e.action !== "rest")
    round(e.x, e.y, 41, null, "#80eaff", 5, e.angle - 1.43, e.angle + 1.43);
  if (e.action === "claw") {
    const q = e.target,
      k = clamp(1 - e.clock / e.wind, 0, 1);
    round(q.x, q.y, e.rad, "#ff432b39", red, 2);
    round(q.x, q.y, e.rad * k, "#ff562d45", k > 0.7 ? ivory : red, 2);
    line(e, q, red, 2);
  }

  if (e.action === "aim" || e.action === "rush") {
    ctx.save();
    ctx.translate(e.x, e.y);
    ctx.rotate(e.angle);
    const r = e.r + 3,
      length = e.parts ? 460 : 360;
    const bright = e.clock < 0.25 || e.action === "rush";
    const extent = e.action === "rush" ? length * Math.max(0, e.clock / 0.4) : length;
    rect(0, -r, extent, 2 * r, bright ? "#f642366c" : "#fe453439");
    for (const s of [-1, 1]) rect(0, r * s, extent, 2, bright ? "#ffb875" : red);
    for (let i = 45; i < extent - 10; i += 58)
      polygon([point(i - 8, -9), point(i + 3, 0), point(i - 8, 9)], null, "#ffd1aa", 3, false);
    ctx.restore();
  }
  if (e.action === "drop" || e.action === "swing") {
    const drop = e.action === "drop",
      r = drop ? 60 : 160;
    const { x, y } = drop ? e.target : e;
    round(x, y, r, "#ff392d35", red, 2);
    round(x, y, r * clamp(1 - e.clock / (drop ? 0.9 : 0.85), 0, 1), "#ff523733", "#ffc78a", 2);
  }
}
function drawOmen(e, t, l) {
  const { x, y, kind } = e;
  const size = { fox: 54, shade: 69, guard: 76, witch: 89 }[kind];
  const tint = { fox: "#ff7146", shade: "#56ffe0", guard: "#ffce54", witch: "#e993ff" }[kind];
  shade(x, y + e.r, e.r);
  if (e.shield) {
    round(x, y, 132, "#ffd2590e", "#f5be566e", 1.5);
    round(x, y, 42, "#ffa84916", gold, 2);
    for (let i = 0; i < 4; i++) {
      const q = at(e, t + (i * tau) / 4, 42);
      diamond(q.x, q.y, 5, gold, ink);
    }
  }
  if (e.action === "chant") {
    if (kind === "shade")
      for (const spread of [-0.27, 0, 0.27]) {
        const tail = at(e, e.angle + spread, 415);
        line(e, tail, "#64dfff42", 3);
        line(e, at(e, e.angle + spread, 415 * (1 - e.clock / 0.87)), tint, 1.7);
      }
    round(
      x,
      y,
      52,
      "#b93bea23",
      tint,
      3,
      -Math.PI / 2,
      -Math.PI / 2 + tau * (1 - e.clock / (kind === "witch" ? 1.35 : 0.87)),
    );
  }
  if (kind === "fox") line(e, at(e, e.angle + Math.PI, 43), "#e3372770", 6);
  glow(x, y, size * 0.8, tint + "63");
  ctx.globalAlpha = e.flash > 0 ? 0.63 : 1;
  const bob = Math.sin(t * (kind === "fox" ? 15 : 5) + e.phase);
  if (kind === "shade") {
    const attacking = e.action === "claw";
    const thrust = attacking && e.clock < 0.18;
    const pos = at(e, e.angle, thrust ? 13 : -e.flash*65);
    const flip = Math.cos(e.angle) < 0;
    sprite(thrust ? 26 : attacking ? 27 : 9, pos.x, pos.y-8+bob*3, 85, 0, attacking ? flip : !flip);
    if (e.action !== "rest") round(x, y, e.r+6, null, "#a1d5caab", 2, e.angle-1.44, e.angle+1.44);
  } else {
    sprite(foeTile[kind], x, y-4+bob*3, size, bob*0.1, Math.cos(e.angle)<0);
  }
  ctx.globalAlpha = 1;
  if (l?.marks.has(e)) diamond(x, y - e.r - 16, 8, gold, ink);
  if (e.hp < e.max || e.shield || kind === "witch") {
    rect(x - e.r - 1, y + e.r + 5, e.r * 2 + 2, 6, ink);
    rect(x - e.r, y + e.r + 6, (e.r * 2 * e.hp) / e.max, 4, tint);
    if (e.shield) text("盾", x + e.r + 10, y + e.r + 8, 13, gold);
  }
}
function drawNumbers() {
  ctx.save();
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.lineJoin = "round";
  const active = [];
  for (const f of numbers) {
    const strength = f.life / f.total;
    const age = 1 - strength;
    const large = f.source === "storm" || f.source === "heavy" || f.value >= 72;
    let x = f.x + f.drift * age;
    let y = f.y - 18 - 53 * Math.sqrt(age);
    for (let i = 0; i < 3 && active.some((q) => Math.abs(q.x - x) < 32 && Math.abs(q.y - y) < 17); i++)
      y -= 19;
    if (y - game.camera.y < 103) y = game.camera.y + 106;
    active.push({ x, y });
    ctx.globalAlpha = Math.min(1, 3 * strength);
    ctx.font =
      "900 " + Math.round((large ? 24 : 18) * (1 + 0.35 * Math.max(0, 1 - age * 5))) + "px " + sans;
    ctx.strokeStyle = "#0a0b1d";
    ctx.lineWidth = 4;
    ctx.fillStyle = f.blocked
      ? "#ffda92"
      : { cut: "#ffd35b", shot: "#e2fff8", heavy: "#ff9361", storm: "#cda0ff" }[f.source];
    const label = (f.blocked ? "盾 " : "") + f.value;
    ctx.strokeText(label, x, y);
    ctx.fillText(label, x, y);
  }
  ctx.restore();
}
function drawPulse(f, remaining) {
  const r = f.radius * (1 - remaining ** 4);
  const color = f.kind === "storm" ? "#c8adff" : "#ff965a";
  round(f.x, f.y, r, color + "24", color, 10 * remaining);
  round(f.x, f.y, r * 0.95, null, ivory, 2 * remaining);
  for (let i = 0; i < 18; i++) {
    const a = (i * tau) / 18 + remaining * 0.44;
    const q = at(f, a, r);
    if (f.kind === "storm" && i % 2 === 0) sprite(12, q.x, q.y, 39, a + Math.PI / 2);
    else line(at(f, a + 0.08, 0.7 * r), q, color, 3 * remaining);
  }
}
function drawEnemy(e, t, l) {
  if (e.chief) {
    glow(e.x, e.y, 95, "#fc352a88");
    round(e.x, e.y, e.r + 17, null, gold, 2);
    diamond(e.x, e.y - e.r - 28, 8, gold);
  }
  if (t < e.windup) {
    round(e.x, e.y, 68 * (e.windup - t), null, "#ffac71", 2);
  }

  if (foeTile[e.kind] >= 8) {
    drawOmen(e, t, l);
    return;
  }
  const { x, y, kind, r } = e;
  const bob = Math.sin(t * 5 + e.phase);
  const size = { ghost: 68, drum: 94, giant: 120, lamp: 85, lion: 155 }[kind];
  const tile = kind === "ghost" ? waves[e.tier].sprite : foeTile[kind];
  if (e.protectedBy?.shield) round(x, y, 18, "#ffca3716", gold, 1.6);
  shade(x, y + r * 0.83, r * 0.95);
  if (e.parts) {
    const heading = e.tailHeading ?? e.angle;
    for (let i = 7; i >= 1; i--) {
      const pos = at(e, heading + Math.PI + 0.25 * Math.sin(t * 5 - i * 0.55), i * 19);
      const radius = 34 - i * 2.2;
      ctx.save();
      ctx.translate(pos.x, pos.y);
      ctx.rotate(heading);
      round(0, 0, radius, "#771e1d", "#ffd598", 3);
      round(0, 0, radius * 0.86, i % 2 ? "#db4b29" : "#ab2b23", "#ff992f", 2);
      for (const s of [-1, 1]) {
        const offset = radius * s;
        polygon(
          [point(-9, offset * 0.7), point(-18, offset * 1.22), point(-2, offset), point(7, offset * 0.6)],
          ivory,
          "#d47131",
        );
      }
      diamond(-radius * 0.6, 0, 8, gold);
      diamond(-radius * 0.6, 0, 4, "#9f261d");
      ctx.restore();
    }
    for (const part of e.parts) {
      line(e, part, gold, 3);
      glow(part.x, part.y, 30, "#ffa032a8");
      sprite(3, part.x, part.y, 43);
      if (l?.marks.has(part)) diamond(part.x, part.y - 24, 7, gold, ink);
    }
  }
  if (kind === "lamp") glow(x, y, 40, "#ff65184d");
  const tied = l?.marks.has(e);
  if (tied) round(x, y, r + 4, "#ffbe4725", gold, 1.5);
  const facingLeft = Math.cos(e.angle) < 0;
  const rushing = e.action === "rush";
  const bracing = e.action === "aim";
  const reaching = e.action === "claw";
  const casting = e.action === "drop";
  const wind = reaching ? clamp(1 - e.clock/e.wind, 0, 1) : 0;
  const recoil = Math.sin(Math.PI * clamp(e.flash / 0.11, 0, 1));
  const offset = rushing ? 6 : bracing ? -7 : reaching ? -6 + 23 * wind ** 6 : 0;
  const body = at(e, e.angle, offset - recoil*7);
  const floating = kind === "lamp" || kind === "ghost";
  const gait = floating ? bob*4 : Math.abs(Math.sin(t*8+e.phase))*-3;
  const lift = casting ? 22*Math.sin(Math.PI*(1-e.clock/0.9)) : 0;
  const height = body.y - 6 + gait - lift + (bracing ? 7 : 0);
  let pose = tile;
  if (reaching) pose = wind < 0.76 ? 23 : 24;
  if ((kind === "drum" || kind === "giant") && (bracing || rushing)) pose = 25;
  if (rushing) {
    for (let i = 3; i > 0; i--) {
      const trail = at(e, e.angle, -i*18);
      ctx.globalAlpha = (4-i)*0.09;
      sprite(pose, trail.x, trail.y-5, size, 0, facingLeft);
    }
    ctx.globalAlpha = 1;
    splash(e.x, e.y+r, (t*7)%1, size*0.55);
  }
  if (casting || bracing) glow(body.x, height, size*0.78, "#ef3e2099");
  const lean = (facingLeft ? -1 : 1) * (rushing ? 0.21 : -0.21*recoil + bob*0.045);
  const scale = e.action === "rest" ? 0.86 : bracing ? 0.91 : 1;
  sprite(pose, body.x, height, size, lean, facingLeft, scale);
  if (e.flash > 0) {
    ctx.save();
    ctx.globalCompositeOperation = "lighter";
    ctx.globalAlpha = 0.75 * e.flash/0.11;
    sprite(pose, body.x, height, size, lean, facingLeft, scale);
    ctx.restore();
  }
  if (tied) {
    diamond(x, y - r - 12, 7, gold, ink);
    diamond(x, y - r - 12, 3, "#a34414");
  }
  if (e.hp < e.max && !e.parts) {
    rect(x - r, y + r + 4, r * 2, 3, ink);
    rect(x - r, y + r + 4, (r * 2 * e.hp) / e.max, 3, red);
  }
}
function runnerFrame(p, dashing) {
  if (dashing) return 5;
  if (!p.moving) return 0;
  return [1, 2, 4, 3][Math.floor(p.stride / 24) % 4];
}
function drawRunner(x, y, pose, flip) {
  const offsets = [-5, -5, -5, -3, -6, -8];
  const height = [-12, -12, -10, -11, -12, -9][pose];
  sprite(14 + pose, x + (flip ? -1 : 1) * offsets[pose], y + height, pose === 5 ? 83 : 70, 0, flip);
}
function drawFocus(g) {
  const p = g.player;
  if (slowLeft > 0) {
    ctx.save();
    const intensity = clamp(slowLeft / 0.23, 0, 1);
    ctx.globalAlpha = intensity;
    const tint = ctx.createRadialGradient(p.x, p.y, 60, p.x, p.y, 590);
    tint.addColorStop(0, "#34ffef0d");
    tint.addColorStop(1, "#00142dd9");
    rect(g.camera.x, g.camera.y, 1280, 720, tint);
    for (let i = 0; i < 32; i++) {
      const a = (i * tau) / 32;
      line(at(p, a, 140 + ((i * 121) % 305) + slowLeft * 140), at(p, a, 950), "#86fff929", 1 + (i % 3));
    }
    round(p.x, p.y, 55 + (1 - slowLeft) * 97, null, "#bdfff987", 2);
    ctx.restore();
  } else if (g.threat && !g.tether && !g.outcome) {
    const can = g.player.charge > 0;
    const ready = can && g.threat.eta <= g.dodgeWindow;
    const r = 32 + g.threat.eta * 83;
    const color = ready ? jade : red;
    round(p.x, p.y, r, null, color, ready ? 3 : 2);
    for (let i = 0; i < 4; i++) {
      const pt = at(p, (i * Math.PI) / 2, r);
      diamond(pt.x, pt.y, ready ? 6 : 4, color, ink);
    }
    const x = p.x,
      y = p.y - g.camera.y < 192 ? p.y + 63 : p.y - 66;
    brush(x, y, 100, 25, "#030f1ef0");
    text(!can ? "冲刺恢复中" : ready ? "空格 · 闪" : "将至", x, y, 15, color, 800, sans);
  }
}
function splash(x, y, progress, radius) {
  ctx.save();
  ctx.globalAlpha = (1-progress)*0.65;
  for (let i = 0; i < 9; i++) {
    const a = tau*i/9;
    const dx = Math.cos(a)*radius*progress;
    const dy = Math.sin(a)*radius*progress*0.36;
    const rise = Math.sin(progress*Math.PI)*(6+i%4*3);
    line(point(x+dx, y+dy-rise), point(x+dx*0.84, y+dy-rise+2), "#d5e3e7", 1.3);
  }
  ctx.restore();
}
function drawPlayer(p, t) {
  const flip = p.facing < 0;
  const dash = game.tether && !game.tether.landed;
  shade(p.x, p.y + 17, 26);
  if (p.moving || dash) splash(p.x, p.y+19, (p.stride/48)%1, dash ? 49 : 28);
  if (p.moving || dash) {
    const trail = [];
    for (let i = 0; i <= 12; i++) {
      const q = at(p, p.angle + Math.PI, i * 4 + 8);
      q.y -= 12 + Math.sin(t * 14 - i * 0.5) * i * 0.65;
      trail.push(q);
    }
    polygon(trail, null, "#470706c9", 6, false);
    polygon(trail, null, "#d74633d9", 2, false);
  }
  const dir = at(p, p.angle, 36);
  polygon([at(dir, p.angle, 10), at(dir, p.angle + 2, 7), at(dir, p.angle - 2, 7)], jade, ink);
  glow(p.x, p.y, 50, "#15ffe76b");
  if (p.immune > 0) round(p.x, p.y, 32, "#72ffdf1f", jade, 2);
  const s = game.swing;
  if (s) {
    const k = clamp((t - s.start) / s.duration, 0, 1);
    const push = Math.sin(k * Math.PI) * (s.fin ? 12 : 8);
    const pos = at(p, s.a, push);
    ctx.save();
    ctx.translate(pos.x, pos.y);
    ctx.rotate((s.step === 1 ? -1 : 1) * Math.sin(k * Math.PI) * 0.23);
    const reverse = s.step === 1;
    const pose = k < 0.16 ? 20 : (k < 0.65) !== reverse ? 21 : 22;
    sprite(pose, 0, -10, s.fin || s.counter ? 94 : 83, 0, flip);
    ctx.restore();
  } else if (!dash && t - p.throwStart < 0.17) {
    sprite(21, p.x, p.y-9, 82, 0, Math.cos(p.throwAngle)<0);
  } else {
    drawRunner(p.x, p.y, runnerFrame(p, dash), flip);
  }
  for (let i = 0; i < 2; i++) {
    const x = p.x - 20 + i * 21,
      y = p.y + 26;
    rect(x - 1, y - 1, 21, 6, "#061e31");
    rect(x, y, 19, 4, "#385059");
    rect(
      x,
      y,
      19 * (i < p.charge ? 1 : i === p.charge ? p.reload / rules.refill : 0),
      4,
      i < p.charge ? jade : ivory,
    );
  }
}
const seals = ["鱼", "莲", "燕"];
function nightfall(g) {
  const dread = clamp(g.chapter / 7, 0, 1);
  rect(0, 0, 1280, 720, "rgba(2,9,22," + (0.16 + dread * 0.25) + ")");
  const vignette = ctx.createRadialGradient(640, 360, 140, 640, 360, 720);
  vignette.addColorStop(0, "transparent");
  vignette.addColorStop(1, "#060505bf");
  rect(0, 0, 1280, 720, vignette);
  glow(g.player.x - g.camera.x, g.player.y - g.camera.y, 226, "#eee5ce25");
  if (g.chapter >= 2) {
    ctx.globalAlpha = (0.5 + 0.5 * Math.sin(g.time * 1.7)) * dread * 0.36;
    for (let i = 0; i < 5; i++) sprite(1, 150 + i * 238, i % 2 ? 651 : 69, 75);
    ctx.globalAlpha = 1;
    if (g.chapter >= 4) {
      for (const e of g.enemies) {
        if (e.kind === "ghost")
          line(
            point(e.x - g.camera.x, e.y - g.camera.y),
            at(point(e.x - g.camera.x, e.y - g.camera.y), angleTo(e, g.player), 72),
            "#00051198",
            11,
          );
      }
    }
  }
  embers(g.time, 24);
}
function drawField(g) {
  const p = g.player,
    t = g.time,
    l = g.tether;
  ctx.save();
  if (shake && shakeOn) ctx.translate((Math.random() - 0.5) * 2 * shake, (Math.random() - 0.5) * 2 * shake);
  drawTown(g);
  const victory = g.outcome === "万灯重明";
  if (victory) rect(0, 0, 1280, 720, "#ffb43812");
  else nightfall(g);
  ctx.translate(-g.camera.x, -g.camera.y);

  drawStage(g);
  if (g.medicine) {
    const q = g.medicine;
    glow(q.x, q.y, 89, "#65ffb67a");
    round(q.x, q.y, 42, null, jade, 2);
    sprite(6, q.x, q.y, 58);
    text("回血", q.x, q.y + 54, 16, jade);
  }
  if (g.bell) {
    const q = g.bell;
    ctx.globalAlpha = g.time < q.ready ? 0.34 : 1;
    round(q.x, q.y, 58, "#ffc33b30", gold, 2);
    sprite(7, q.x, q.y, 94);
    text("撞钟", q.x, q.y + 62, 16, gold);
    ctx.globalAlpha = 1;
  }
  for (const q of g.flames) {
    glow(q.x, q.y, 88, q.lit ? "#74ffffbb" : "#feba4866");
    round(q.x, q.y, 26, null, q.lit ? jade : gold, 2);
    sprite(6, q.x, q.y, 52);
    text(q.lit ? "已亮" : "扫线", q.x, q.y + 39, 15, q.lit ? jade : gold);
  }
  if (g.stripe) {
    const a = g.stripe.x,
      b = g.camera.y - 10,
      k = 1 - g.stripe.clock / 1.14;
    rect(a - 74, b, 148, 750, "#df1e3650");
    for (const d of [-1, 1]) {
      rect(a + d * 74, b, 3, 750, red);
      rect(a + d * 74 * (1 - k), b, 2, 750, gold);
    }
  }

  if (g.footfall) {
    const { target, clock } = g.footfall;
    const ready = clock <= g.dodgeWindow && dist(target, p) < 116 && !g.tether && p.charge;
    round(target.x, target.y, 116, "#942b264b", ready ? jade : red, 3);
    ctx.globalAlpha = 0.32;
    sprite(4, target.x, target.y, 160);
    ctx.globalAlpha = 1;
    round(target.x, target.y, 116 * clamp(1 - clock / 1.28, 0, 1), null, ready ? jade : ivory, 3);
  }
  if (!victory) {
    for (const e of g.enemies) warning(e);
    for (const e of g.enemies) if (!e.parts) drawEnemy(e, t, l);
  }
  if (g.boss && g.boss.hp > 0) drawEnemy(g.boss, t, l);
  for (const b of g.shots) {
    if (b.weak) {
      line(b, at(b, b.angle, -26), "#a2fff9ae", 2);
      sprite(12, b.x, b.y, 28, b.angle + Math.PI / 2);
      continue;
    }
    if (b.wave) {
      round(b.x, b.y, 34, null, gold, 6, b.angle - 1.4, b.angle + 1.4);
      continue;
    }
    for (const side of [-1, 1]) {
      const tail = [];
      for (let i = 0; i < 12; i++) {
        const pos = at(b, b.angle, -i*7);
        tail.push(at(pos, b.angle+Math.PI/2, side*6+Math.sin(i*0.7+t*22)*i*0.55));
      }
      polygon(tail, null, side < 0 ? "#ffb57cad" : "#cb3425dc", 2, false);
    }
    sprite(12, b.x, b.y, 54, b.angle + Math.PI / 2);
  }
  drawSwing(g);
  drawEffects();
  drawFocus(g);
  drawNumbers();
  drawPlayer(p, t);
  if (g.ward) round(p.x, p.y, 34, null, gold, 1.5);
  if (g.doors.length && g.souls) {
    for (let i = 0; i < g.souls; i++) {
      const q = at(p, (i * tau) / g.souls + t * 1.8, 39);
      diamond(q.x, q.y, 3.7, gold, ink);
    }
  }
  ctx.restore();
  if (damageFade > 0 && shakeOn) {
    const vignette = ctx.createRadialGradient(640, 360, 180, 640, 360, 670);
    vignette.addColorStop(0, "transparent");
    vignette.addColorStop(1, "#f13421");
    ctx.globalAlpha = damageFade * 1.8;
    rect(0, 0, 1280, 720, vignette);
    ctx.globalAlpha = 1;
  }
}

function drawSwing(g) {
  const s = g.swing;
  if (!s) return;
  const t = clamp((g.time - s.start) / s.duration, 0, 1),
    k = 1 - (1 - t) ** 3;
  const dir = s.step === 1 ? -1 : 1,
    base = s.a - dir * s.arc * 0.5;
  const col = s.counter ? "#9cfff1" : s.fin ? "#ffd064" : s.dash ? "#89edff" : "#ffffcf";
  ctx.save();
  ctx.globalAlpha = Math.min(1, (1 - t) * 2.7);
  const rim = [],
    inner = [];
  for (let j = 0; j <= 30; j++) {
    const u = j / 30,
      a = base + dir * s.arc * k * u,
      r = s.r * (0.8 + 0.2 * u);
    rim.push(at(s, a, r));
    inner.push(at(s, a, r - (4 + u * 25) * Math.sin(Math.PI * u * 0.9)));
  }
  for (let i = 0; i < 8; i++) {
    const radius = s.r * (0.72 + i*0.039);
    const start = base + dir*s.arc*k*(0.05+i%3*0.09);
    const end = base + dir*s.arc*k*(1-i%4*0.045);
    round(s.x, s.y, radius, null, i%3 ? "#160e0b85" : "#d634248c",
      i%3+1, Math.min(start,end), Math.max(start,end));
  }
  polygon([...rim, ...inner.reverse()], col + "ad");
  polygon(rim, null, col, 3, false);
  polygon(
    rim.map((q) => at(s, angleTo(s, q), dist(s, q) * 0.71)),
    null,
    col + "86",
    2,
    false,
  );
  const tip = rim[rim.length - 1];
  glow(tip.x, tip.y, 34, col + "a1");
  line(at(s, angleTo(s, tip), 16), tip, col, 2);
  for (let i = 0; i < 8; i++) {
    const angle = angleTo(s, tip) + dir*(1.1+i*0.13);
    line(at(tip, angle, i*2), at(tip, angle, 12+i*3), i%2 ? ivory : gold, 1.4);
  }
  ctx.restore();
}

function drawStage(g) {
  const { x, y, w, h } = g.bounds,
    col = ["#f7b150", "#5adfc8", "#69bcff", "#cd9ef7", "#ff6957"][g.chapter];
  for (const sign of [-1, 1]) {
    rect(x - w, y + h * sign, 2 * w, 2, col);
    rect(x + w * sign, y - h, 2, 2 * h, col);
    for (let i = -4; i <= 4; i++) {
      const u = x + (w * i) / 4,
        v = y + h * sign;
      if (Math.abs(u - g.player.x) > 780 || Math.abs(v - g.player.y) > 480) continue;
      glow(u, v, 94, col + "93");
      round(u, v, 11, red, gold, 2);
      diamond(u, v, 6, gold);
    }
  }
  for (const q of g.pillars) {
    shade(q.x, q.y + 28, 70);
    round(q.x, q.y, q.r, "#102334", gold, 2);
    for (let i = 0; i < 8; i++) {
      const b = at(q, (tau * i) / 8, 42);
      diamond(b.x, b.y, 6, gold);
    }
    round(q.x, q.y, 32, "#1d444a", "#9cc5be", 3);
    text("封", q.x, q.y, 31, gold);
  }
  for (const q of g.runes) {
    glow(q.x, q.y, 105, q.lit ? "#ffc54aa8" : "#4deaffaa");
    round(q.x, q.y, 63, null, q.lit ? gold : jade, 2);
    sprite(6, q.x, q.y, 92);
    text(q.lit ? "已点亮" : "走近点亮", q.x, q.y + 78, 18, q.lit ? gold : jade);
  }

}
