const fs = require("node:fs"),
  path = require("node:path"),
  assert = require("node:assert/strict");
const source = ["battle.js", "journey.js"]
  .map((f) => fs.readFileSync(path.join(__dirname, "..", f), "utf8"))
  .join("\n");
const { Journey, point, dist, angleTo } = new Function(source + "\nreturn {Journey,point,dist,angleTo}")();
const step = (g, n, input = { x: 0, y: 0 }) => {
  for (let i = 0; i < n; i++) g.tick(1 / 120, input);
};
const place = (g) => {
  g.kiteDown();
  step(g, 42);
  g.kiteUp();
};
const tap = (g) => {
  g.kiteDown();
  g.kiteUp();
};
{
  const g = new Journey("practice");
  place(g);
  assert.equal(g.anchors.length, 1);
  assert.equal(g.stats.damage, 0);
  step(g, 216, { x: 1, y: 0 });
  place(g);
  step(g, 98, { x: 0, y: -1 });
  assert.equal(g.anchors.length, 2);
  assert.equal(g.stats.damage, 0);
  const before = g.enemies.map((e) => e.hp);
  tap(g);
  assert.equal(g.anchors.length, 0);
  assert.deepEqual(
    g.enemies.map((e, i) => before[i] - e.hp),
    [210, 210, 82, 210, 0],
  );
  assert.equal(g.stats.cuts, 1);
}
{
  const g = new Journey("practice");
  place(g);
  step(g, 150, { x: 1, y: 0 });
  tap(g);
  assert.equal(g.stats.damage, 210);
  assert.equal(g.lastRecall.inside, 0);
}
{
  const g = new Journey(false, undefined, 42);
  g.press({ x: 0, y: -1 });
  step(g, 100);
  g.release();
  assert.equal(g.stats.damage, 0);
  assert.equal(g.anchors.length, 0);
  assert.equal(g.tether, null);
  g.kiteDown();
  step(g, 12);
  g.kiteUp();
  assert.equal(g.stats.volleys, 1);
  assert.equal(g.player.ammo, 2);
  step(g, 5000);
  assert.equal(g.outcome, "长街梦断");
}

{
  const events = [];
  const g = new Journey(false, (...args) => events.push(args), 18);
  const p = g.player;
  g.grant("ammo");
  assert.equal(p.maxAmmo, 4);
  assert.equal(p.ammo, 4);
  p.ammo = 0;
  g.kiteDown();
  step(g, 45);
  g.kiteUp();
  assert(g.shots.some((b) => b.weak));
  assert.equal(g.stats.slashes, 0);
  step(g, 440);
  assert(p.ammo >= 1);
  g.runes = [
    { x: p.x, y: p.y },
    { x: p.x + 1, y: p.y },
  ];
  step(g, 1);
  assert.equal(events.filter(([kind]) => kind === "shock").length, 1);
  assert.equal(g.runes.length, 0);
}
for (let seed = 1; seed <= 60; seed++) {
  const g = new Journey(false, undefined, seed);
  g.clearRoom();
  assert.equal(g.cards.length, 3);
  assert(g.cards.some((c) => c.group === 1));
  const card = g.cards[0];
  g.choose(0);
  assert(g.earned.includes(card.name));
  g.choose(0);
  g.clearRoom();
  assert(g.cards.some((c) => c.key === "reach"));
}
for (const seed of [1, 2, 3, 4, 5, 6, 7, 8, 9]) {
  const ranged = seed >= 7;
  let stop = 0,
    slow = 0,
    wall = 0,
    choices = 0;
  const emit = (kind, obj, data) => {
    if (kind === "impact") stop = Math.max(stop, data.big && !data.block ? 0.05 : 0.014);
    if (kind === "perfect") {
      stop = 0.045;
      slow = 0.8;
    }
    if (kind === "heavy") stop = 0.028;
  };
  const g = new Journey(false, emit, seed),
    p = g.player;
  let prev = 0;
  for (let i = 0; i < 120 * 5000 && !g.outcome; i++) {
    if (g.phase === "choice") {
      choices++;
      if (g.cards) {
        assert(g.cards.length);
        g.choose(0);
        continue;
      }
      if (g.menu !== "doors") {
        g.choose(0);
        if (g.menu !== "doors") g.choose(1);
        if (g.menu !== "doors") g.choose(2);
        continue;
      }
      const k = g.options.findIndex((o) => o.reward === "art" || o.reward === "kite");
      g.choose(k < 0 ? 0 : k);
      prev = i;
      const resumed = new Journey(false, undefined, 0, {}, JSON.parse(JSON.stringify(g.entry)));
      assert.deepEqual(resumed.entry, g.entry);
      assert.deepEqual(
        resumed.enemies.map((e) => [e.kind, e.x, e.y]),
        g.enemies.map((e) => [e.kind, e.x, e.y]),
      );
    }
    assert(i - prev < 120 * 250, "room stalled");
    const e = g.target(3000),
      a = e ? angleTo(p, e) : 0,
      d = e ? dist(e, p) : 0,
      m = d > (ranged ? 365 : 49);
    const input = {
      x: m ? Math.cos(a) : 0,
      y: m ? Math.sin(a) : 0,
      attack: !ranged && d < 92 && !!e,
    };
    if (g.threat && g.threat.eta < 0.16 && !g.tether && p.charge) {
      g.press({ x: Math.cos(a), y: Math.sin(a) });
      g.release();
    }
    if (ranged) {
      if (!g.fireHeld) g.kiteDown();
    } else if (e && p.ammo && d < 630 && i % 52 === 0) tap(g);
    g.tick(1 / 120, input);
    const elapsed = stop + 1 / 120 / (1 - 0.78 * Math.min(slow / 0.22, 1));
    wall += elapsed;
    slow = Math.max(0, slow - elapsed);
    stop = 0;
    assert(p.ammo >= 0 && p.ammo <= p.maxAmmo);
    assert(Number.isFinite(p.x + p.y));
  }
  assert.equal(g.outcome, "万灯重明");
  assert.equal(g.room, 24);
  if (ranged) assert.equal(g.stats.slashes, 0);
  assert.equal(g.rescued.length, 5);
  console.log({
    seed,
    seconds: Math.round(g.time),
    withEffectsEstimate: Math.round(wall),
    choices,
    perfect: g.stats.perfect,
    kills: g.stats.kills,
  });
}
