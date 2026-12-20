"use strict";

function rain(t, amount) {
  ctx.save();
  ctx.strokeStyle = "#e6e7e826";
  ctx.beginPath();
  for (let i = 0; i < amount; i++) {
    const y = (i * 173 + t * (510 + i % 7 * 51)) % 770 - 30;
    const x = (i * 397 + 1440 - y * 0.34) % 1440 - 70;
    ctx.moveTo(x, y);
    ctx.lineTo(x - 5, y + 15);
  }
  ctx.lineWidth = 0.8;
  ctx.stroke();
  ctx.restore();
}

function drawTown(g) {
  const { x, y, w, h } = g.bounds;
  const c = g.camera;
  ctx.save();
  ctx.translate(-c.x, -c.y);
  ctx.drawImage(art.market, x-w-140, y-h-190, w*2+280, h*2+380);
  const tint = ["#52201724","#182b2960","#14314665","#3c292b60","#75180f55"][g.chapter];
  rect(c.x-10, c.y-10, 1300, 740, tint);
  for (let i = 0; i < 32; i++) {
    const u = (i * 317) % 1290 + c.x;
    const v = (i * 193) % 730 + c.y;
    const phase = (g.time * 1.3 + i * 0.37) % 1;
    ctx.globalAlpha = 0.28 * (1-phase);
    ctx.strokeStyle = "#e6e4d3";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.ellipse(u, v, 16*phase, 6*phase, 0, 0, tau);
    ctx.stroke();
  }
  ctx.restore();
  rain(g.time, 126);
}
