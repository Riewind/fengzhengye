"use strict";
let pavement;
function drawTown(g) {
  const p = g.player,
    c = g.camera;
  rect(-8, -8, 1296, 736, "#06101c");
  for (let i = 0; i < 155; i++) {
    const x = (i * 321 + Math.sin(i * 11) * 89 + g.time * 12 - (c.x % 1320) + 2640) % 1320,
      y = (i * 121 + Math.cos(i) * 45 - (c.y % 760) + 1520) % 760;
    rect(x, y, 20 + 13 * Math.sin(i + g.time), 2, "#5987ad35");
  }
  ctx.save();
  ctx.translate(-c.x, -c.y);
  const img = art.market,
    w = img.width,
    h = img.height;
  if (!pavement) {
    const tile = document.createElement("canvas");
    tile.width = 2016;
    tile.height = 1112;
    const pen = tile.getContext("2d");
    for (const sx of [-1, 1])
      for (const sy of [-1, 1]) {
        pen.setTransform(sx, 0, 0, sy, 1008, 556);
        pen.drawImage(img, w * 0.08, h * 0.135, w * 0.84, h * 0.73, 0, 0, 1008, 556);
      }
    pavement = ctx.createPattern(tile, "repeat");
  }
  ctx.save();
  ctx.beginPath();
  ctx.rect(-1620, -975, 4520, 2670);
  ctx.clip();
  ctx.translate(136, 82);
  rect(c.x - 146, c.y - 92, 1300, 740, pavement);
  ctx.translate(-136, -82);
  for (const y of [-550, 360, 1300])
    for (const j of [-1, 1]) {
      const v = y + j * 116;
      rect(-1620, v, 4520, 3, "#a7937135");
      rect(-1620, v + 6, 4520, 1, "#ffa64c55");
      for (let x = Math.floor(c.x / 108) * 108; x < c.x + 1320; x += 108)
        diamond(x, v, 5, "#654938", "#cb946c80");
    }
  for (const x of [-1300, -400, 640, 1620, 2450])
    for (const j of [-1, 1]) rect(x + j * 121, -975, 3, 2670, "#b2926e37");
  for (let i = 0; i < 120; i++) {
    const x = c.x + ((i * 379 + Math.sin(i * 3) * 145 + g.time * 13 - (c.x % 1340) + 2680) % 1340) - 30;
    const y = c.y + ((i * 109 + Math.sin(i) * 138 + g.time * 25 - (c.y % 790) + 1580) % 790) - 35;
    diamond(x, y, 1 + (i % 3), i % 2 ? "#eb907d99" : "#ffce676b");
  }
  ctx.restore();
  const { x, y, w: rw, h: rh } = g.bounds;
  const tint = ["#dc603c", "#36ceb9", "#538cfc", "#b264df", "#de332e"][g.chapter];
  for (let j = -1; j <= 1; j++)
    for (const sign of [-1, 1]) {
      const a = x + rw * j * 0.85,
        b = y + rh * sign;
      if (Math.abs(a - p.x) < 1040 && Math.abs(b - p.y) < 760) glow(a, b, 570, tint + "99");
    }
  for (let j = -1; j <= 1; j++) {
    const u = x + (rw * (2 * j - 1)) / 3;
    ctx.drawImage(img, 0, 0, w, h * 0.134, u, y - rh - 102, (rw * 2) / 3 + 2, 104);
    ctx.drawImage(img, 0, h * 0.865, w, h * 0.135, u, y + rh, (rw * 2) / 3 + 2, 104);
  }
  for (const sign of [-1, 1])
    for (let j = 0; j < 2; j++) {
      ctx.drawImage(
        img,
        sign < 0 ? 0 : w * 0.944,
        0,
        w * 0.056,
        h,
        x + (sign < 0 ? -rw - 75 : rw),
        y - rh + j * rh,
        75,
        rh + 1,
      );
    }
  if (g.chapter === 2)
    for (let i = 0; i < 120; i++) {
      const u = ((i * 637) % 2200) - 460,
        v = 360 + Math.sin(i * 19) * 520;
      rect(u, v, 32 + 17 * Math.sin(g.time * 2 + i), 1.5, "#6bdfff57");
    }
  if (g.chapter === 4)
    for (let i = 0; i < 30; i++) {
      const q = at({ x, y }, (i * tau) / 30 + g.time * 0.08, 520);
      line(q, at(q, g.time + i, 76), "#bb232876", 3);
    }
  ctx.restore();
}
