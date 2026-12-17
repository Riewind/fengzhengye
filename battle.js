"use strict";

const rules = {
  dash: 185,
  travel: 0.14,
  dodge: 0.2,
  refill: 1.65,
  perfect: 0.12,
  radius: 10,
  grace: 1.15,
  left: -1600,
  right: 2880,
  top: -950,
  bottom: 1670,
};
const species = {
  ghost: [24, 13, 1, "纸鬼"],
  drum: [96, 23, 4, "鼓鬼"],
  giant: [216, 31, 10, "大鼓鬼"],
  lamp: [48, 17, 3, "悬灯鬼"],
  lion: [3900, 36, 0, "吞灯狮"],
  fox: [28, 14, 2, "赤狐"],
  shade: [78, 19, 4, "青伞"],
  guard: [138, 25, 5, "金甲"],
  witch: [156, 24, 6, "紫巫"],
};
const homes = [
  {
    name: "面铺",
    x: 1630,
    y: 125,
    need: 3,
    gift: "回满冲刺",
    letter: "爹回来了。他还记得，我那碗不要葱。",
  },
  {
    name: "药铺",
    x: -540,
    y: 720,
    need: 5,
    gift: "回复两灯",
    letter: "门口那碗药还温着。娘说你回来时也喝一口。",
  },
  {
    name: "绣坊",
    x: -1210,
    y: -540,
    need: 6,
    gift: "线长 +120",
    letter: "我把你的名字缝进了袖口，免得有人叫错。",
  },
  {
    name: "更楼",
    x: 2420,
    y: 1290,
    need: 6,
    gift: "极闪更容易",
    letter: "今夜我没有敲过第七声。听见了也别开门。",
  },
  {
    name: "沈宅",
    x: 640,
    y: -640,
    need: 8,
    gift: "护身一灯",
    letter: "阿照，灯下面留着你的名字。回来吧。",
  },
];
const waves = [
  { at: 0, hp: 24, speed: 1, name: "白纸", tint: "#efe0be", tip: "" },
  { at: 18, hp: 32, speed: 1.06, name: "朱砂", tint: "#ff9578", tip: "赤狐迂回追击 · 重击震退" },
  { at: 40, hp: 41, speed: 1.12, name: "青煞", tint: "#54eddb", tip: "青伞正面挡箭 · 绕背收线或重击" },
  { at: 67, hp: 54, speed: 1.18, name: "鎏金", tint: "#ffc53d", tip: "金甲护阵 · 重击破盾" },
  { at: 118, hp: 66, speed: 1.22, name: "紫怨", tint: "#cc96ff", tip: "紫巫召鬼 · 重击打断" },
  { at: 180, hp: 80, speed: 1.27, name: "赤潮", tint: "#ff6546", tip: "纸鬼加速 · 先清后排" },
  { at: 245, hp: 96, speed: 1.3, name: "冥火", tint: "#6cafff", tip: "护阵增援 · 保留破盾灵力" },
  { at: 305, hp: 108, speed: 1.36, name: "夜魇", tint: "#fa75c1", tip: "最后一潮 · 绝技清场" },
];
const foeTile = { ghost: 1, drum: 2, giant: 2, lamp: 3, lion: 4, fox: 8, shade: 9, guard: 10, witch: 11 };
const clamp = (n, a, b) => Math.min(b, Math.max(a, n));
const dist = (a, b) => Math.hypot(b.x - a.x, b.y - a.y);
const point = (x, y) => ({ x, y });
const copy = (p) => point(p.x, p.y);
const at = (p, angle, length) => point(p.x + Math.cos(angle) * length, p.y + Math.sin(angle) * length);
const angleTo = (a, b) => Math.atan2(b.y - a.y, b.x - a.x);
const tau = Math.PI * 2;

function closeToLine(p, a, b, r) {
  const x = b.x - a.x,
    y = b.y - a.y;
  const t = clamp(((p.x - a.x) * x + (p.y - a.y) * y) / (x * x + y * y || 1), 0, 1);
  return (p.x - a.x - x * t) ** 2 + (p.y - a.y - y * t) ** 2 <= r * r;
}
function crossed(p, a, b, c, r) {
  if (closeToLine(p, a, b, r) || closeToLine(p, a, c, r) || closeToLine(p, b, c, r)) return true;
  const side = (u, v) => (p.x - u.x) * (v.y - u.y) - (p.y - u.y) * (v.x - u.x);
  const s = side(a, b),
    t = side(b, c),
    u = side(c, a);
  return (s > 0 && t > 0 && u > 0) || (s < 0 && t < 0 && u < 0);
}

class Battle {
  constructor(short, emit = () => {}, seed = Math.floor(Math.random() * 4294967296)) {
    this.short = short;
    this.emit = emit;
    this.seed = seed;
    this.state = seed;
    this.player = {
      x: 570,
      y: 360,
      hp: 5,
      angle: 0,
      facing: 1,
      charge: 2,
      reload: 0,
      speed: 275,
      stride: 0,
      immune: 0,
      level: 1,
      ammo: 3,
      maxAmmo: 3,
      stock: 0,
      combo: 0,
      ready: 0,
      chain: 0,
      counter: 0,
      castAt: 0,
      cut: 40,
    };
    this.stats = { kills: 0, perfect: 0, damage: 0, peak: 0, volleys: 0, slashes: 0, cuts: 0, cause: "无" };
    this.enemies = [];

    this.shots = [];

    this.echoes = [];

    this.rescued = [];
    this.pending = 0;
    this.time = 0;
    this.tier = 0;
    this.tether = null;
    this.boss = null;
    this.outcome = "";
    this.owned = new Set();
    this.anchors = [];
    this.power = 1;
    this.kiteHold = null;

    this.swing = null;
    this.attackAt = -1;
    this.throwAt = -1;
    this.souls = 0;
  }
  random() {
    this.state = (Math.imul(this.state, 1664525) + 1013904223) >>> 0;
    return this.state / 4294967296;
  }
  has(key) {
    return this.owned.has(key);
  }
  spawn(kind, x, y) {
    const [base, r] = species[kind];
    const wave = waves[this.tier];
    const hp =
      kind === "ghost" ? wave.hp : kind === "lion" ? base : Math.round(base * (1 + this.tier * 0.13));
    const e = {
      kind,
      x,
      y,
      hp,
      r,
      max: hp,
      phase: this.random() * tau,
      flash: 0,
      speed: (75 + this.random() * 30) * wave.speed,
      tier: this.tier,
      shield: kind === "guard",
      protectedBy: null,
      action: "walk",
      cool: 1,
      clock: 0,
      angle: 0,
    };
    this.enemies.push(e);
    if (kind === "lion") {
      this.boss = e;
      e.parts = [-1, 1].map((sign) => ({ owner: e, sign, x: x + sign * 58, y: y + 14, r: 19 }));
    }
    return e;
  }
  press(direction) {
    // Capture the intended heading even when a short key press ends before the next tick.
    this.pressDirection = direction;
    this.held = true;
    this.pending = 0.1;
  }
  release() {
    this.held = false;
  }
  get dodgeWindow() {
    return this.has("window") ? 0.275 : 0.215;
  }
  predictDanger() {
    const p = this.player;
    let threat = null;
    const consider = (source, eta) => {
      if (!source.rewarded && eta >= 0 && eta < 0.52 && (!threat || eta < threat.eta))
        threat = { source, eta };
    };
    const path = (source, radius, speed, delay, duration) => {
      const x = p.x - source.x,
        y = p.y - source.y,
        c = Math.cos(source.angle),
        s = Math.sin(source.angle);
      const along = x * c + y * s,
        side = Math.abs(x * s - y * c);
      if (side >= radius || along < 0) return;
      const entry = Math.max(0, along - Math.sqrt(radius * radius - side * side));
      if (entry <= speed * duration) consider(source, delay + entry / speed);
    };
    for (const e of this.enemies) {
      if (e.hp <= 0) continue;
      if (e.action === "claw" && dist(p, e.target) < e.rad) consider(e, e.clock);
      if (e.action === "drop" && dist(p, e.target) < 65) consider(e, e.clock);
      if (e.action === "swing" && dist(p, e) < 165) consider(e, e.clock);
      if (e.action === "aim" || e.action === "rush") {
        const aiming = e.action === "aim";
        path(e, e.r + rules.radius, e.parts ? 1150 : 900, aiming ? e.clock : 0, aiming ? 0.4 : e.clock);
      }
    }
    if (this.stripe && Math.abs(this.stripe.x - p.x) < 74) consider(this.stripe, this.stripe.clock);
    if (this.footfall && dist(p, this.footfall.target) < 116) consider(this.footfall, this.footfall.clock);

    return threat;
  }
  announceDanger() {
    const threat = this.predictDanger();
    const ready = threat && threat.eta <= this.dodgeWindow && !this.tether && this.player.charge;
    if (ready && !threat.source.cued) {
      this.emit("cue", this.player);
      threat.source.cued = true;
    }
    this.threat = threat;
  }
  begin() {
    const p = this.player;
    this.pending = 0;
    const origin = copy(p);
    p.charge--;
    p.immune = Math.max(p.immune, rules.dodge);
    this.tether = {
      origin,

      travelLength: rules.dash,
      fan: false,
      door: null,
      heading: p.angle,
      age: 0,
      marks: new Set(),
      trail: [copy(p)],
      perfect: false,
      landed: false,
      cart: false,
      maxAge: 0,
    };
    p.combo = 0;
    p.ready = 0;
    this.swing = null;
    if (this.has("echo")) this.echoes.push({ ...origin, until: this.time + 0.52 });
    if (this.has("spin")) this.spinAt = this.time + rules.travel;

    this.emit("dash", copy(p));
    if (Math.abs(Math.cos(p.angle)) > 0.01) p.facing = Math.sign(Math.cos(p.angle));
    const threat = this.predictDanger();
    if (threat) {
      if (threat.eta <= this.dodgeWindow) this.hit(threat.source, true);
      else this.tether.early = true;
    }
  }
  refill() {
    const p = this.player;
    while (p.reload >= rules.refill && p.charge < 2) {
      p.reload -= rules.refill;
      p.charge++;
    }
    if (p.charge === 2) p.reload = 0;
  }
  move(dt, input) {
    const p = this.player;
    const before = copy(p);
    p.immune = Math.max(0, p.immune - dt);
    if (p.charge < 2) {
      p.reload += dt * (this.has("fast") ? 1.4 : 1);
      this.refill();
    }
    p.moving = !!(input.x || input.y);
    if (p.moving) p.angle = Math.atan2(input.y, input.x);

    if (this.pending > 0 && !this.tether) {
      const dir = this.pressDirection || input;

      if (p.charge) {
        if (dir.x || dir.y) p.angle = Math.atan2(dir.y, dir.x);
        this.begin();
      }
    }
    this.pending = Math.max(0, this.pending - dt);
    const line = this.tether;
    let walkTime = dt;
    if (line) {
      const dashTime = clamp(rules.travel - line.age, 0, dt);
      if (dashTime > 0) {
        Object.assign(p, at(p, line.heading, (line.travelLength * dashTime) / rules.travel));
        walkTime -= dashTime;
      }
      line.age += dt;
      if (line.age >= rules.travel && !line.landed) {
        line.landed = true;
      }
    }
    if (p.moving) Object.assign(p, at(p, p.angle, p.speed * walkTime * (input.walk ? 0.52 : 1)));
    p.x = clamp(p.x, rules.left, rules.right);
    p.y = clamp(p.y, rules.top, rules.bottom);
    this.confine(p, before);
    const traveled = dist(before, p);
    if (!line || line.landed) {
      p.moving = traveled > 0.01;
      if (input.x) p.facing = Math.sign(input.x);
      if (p.moving) {
        const prior = Math.floor(p.stride / 48);
        p.stride += traveled;
        if (Math.floor(p.stride / 48) !== prior) this.emit("step", p);
      } else p.stride = 0;
    }
  }
  sweep() {
    const l = this.tether;
    if (!l.landed) return;
    if (l.early && !l.perfect) this.emit("early", this.player);
    this.tether = null;
  }
  get ammoInterval() {
    return this.has("supply") ? 1.65 : 4;
  }
  toggleLayout() {
    if (!this.has("layout") || this.phase !== "fight") return;
    if (this.anchors.length) {
      this.emit("blocked", "先轻点风筝回收锚点");
      return;
    }
    this.fireHeld = false;
    this.kiteHold = null;
    this.placing = !this.placing;
    this.emit("notice", this.placing ? "布阵 · 长按放点，轻点回收" : "连射 · 按住风筝键");
  }
  kiteDown(aim = null) {
    if (this.kiteHold || this.cards || this.outcome || this.phase !== "fight") return;
    if (!this.placing) {
      this.fireHeld = true;
      this.cast("kite", aim);
      return;
    }
    this.kiteHold = { age: 0, aim, done: false };
  }
  kiteUp() {
    this.fireHeld = false;
    const h = this.kiteHold;
    this.kiteHold = null;
    if (!h || h.done) return;
    if (this.anchors.length) this.recall();
    else this.cast("kite", h.aim);
  }
  plant() {
    const p = this.player;
    if (this.anchors.length >= 2) {
      this.emit("blocked", "已有两点 · 轻点回收");
      return;
    }
    if (!p.ammo) {
      this.emit("blocked", "没有风筝 · 近战或极闪补充");
      return;
    }
    if (this.anchors.some((q) => dist(q, p) < 75)) {
      this.emit("blocked", "走远一点再放第二只");
      return;
    }
    this.anchors.push(copy(p));
    p.ammo--;
    this.emit("anchor", p, this.anchors.length);
  }
  classify(e, points) {
    if (points.length < 2) return 0;
    const [a, b, c] = points,
      r = e.r + 10;
    if (!c && dist(a, b) < 75) return 0;
    if (closeToLine(e, a, b, r) || (c && (closeToLine(e, b, c, r) || closeToLine(e, c, a, r)))) return 2;
    if (c && crossed(e, a, b, c, 0)) return 1;
    return 0;
  }
  recall() {
    const pts = this.anchors.concat(copy(this.player));
    if (pts.length < 2) return;
    if (pts.length === 2 && dist(pts[0], pts[1]) < 75) {
      this.emit("blocked", "离开锚点，再轻点回收");
      return;
    }
    let lines = 0,
      inside = 0;
    for (const e of this.enemies) {
      const zone = this.classify(e, pts);
      if (!zone || e.hp <= 0) continue;
      if (zone === 2) lines++;
      else inside++;
      this.harm(e, zone === 2 ? 210 : 82, true, "cut");
      if (zone === 2 && e.kind === "lamp" && e.action === "drop") {
        this.stun(e, 1.25);
        this.emit("interrupt", e);
      }
      this.emit("impact", e, { big: zone === 2, a: angleTo(e, this.player) });
    }
    this.lastRecall = { pts, at: this.time, lines, inside };
    this.anchors = [];
    this.stats.cuts++;
    this.emit("recall", this.player, this.lastRecall);
  }
  stun(e, t) {
    e.action = "rest";
    e.clock = t;
    e.cool = t + 0.4;
  }
  displace(e, a, n) {
    const prev = copy(e);
    Object.assign(e, at(e, a, n));
    this.confine(e, prev);
  }
  harm(e, n, pull = false, source = "cut", origin = this.player) {
    if (e.hp <= 0) return;
    n = Math.round(n * this.power);
    const blocked =
      e.kind === "shade" &&
      e.action !== "rest" &&
      source !== "cut" &&
      Math.cos(angleTo(e, origin) - e.angle) > 0.12;
    if (blocked) n = Math.ceil(n * 0.15);
    this.stats.damage += n;
    this.stats.peak = Math.max(this.stats.peak, n);
    this.emit("damage", e, { value: n, source, blocked });
    e.hp -= n;
    e.flash = 0.11;
    if (e.hp > 0) return;
    if (this.training) {
      e.hp = e.max;
      return;
    }
    this.stats.kills++;

    this.emit("soul", e);
    this.emit("burst", e);
    if (e.parts) {
      this.emit("unravel", e);
      this.footfall = null;
    }
  }
  hit(e, attack = false) {
    const p = this.player,
      l = this.tether;
    if (attack && e.rewarded) return;
    if (attack && l && l.age <= rules.perfect && !l.perfect) {
      e.rewarded = true;
      l.perfect = true;
      p.charge = Math.min(2, p.charge + 1);
      this.refill();
      this.stats.perfect++;

      p.counter = 1.25;
      p.ready = 0;
      const gain = this.reloadKite();
      if (this.has("heal") && this.stats.perfect % 5 === 0) p.hp = Math.min(this.maxHp, p.hp + 1);

      this.emit("perfect", copy(p), gain);
      return;
    }
    if (p.immune > 0 || this.outcome) return;
    if (this.training) return;
    if (this.ward) {
      this.ward = false;
      p.immune = 1;
      this.emit("notice", "沈宅的灯替你挡下了一击");
      return;
    }
    if (attack) e.rewarded = true;
    p.hp--;
    this.stats.cause = e === this.stripe ? "沈宅鬼火" : species[e.kind][3];
    p.immune = rules.grace;
    for (const m of this.enemies) {
      if (m.kind === "ghost" && dist(m, p) < 92) Object.assign(m, at(m, angleTo(p, m), 65));
    }
    this.emit("hurt", copy(p));
    if (!p.hp) this.outcome = "长街梦断";
  }
  enemyStep(e, dt, allow) {
    const p = this.player;
    const d = dist(e, p),
      boss = e === this.boss,
      lamp = e.kind === "lamp";
    const slowing = 1;
    e.flash = Math.max(0, e.flash - dt);
    if (e.tug > 0) e.tug -= dt;
    e.clock -= dt;
    e.cool -= dt;

    if (e.windup > this.time) return;
    if (e.kind === "ghost" || e.kind === "shade") {
      this.claw(e, dt, allow);
      return;
    }
    if (e.action === "walk") {
      e.angle = angleTo(e, p);
      const speed = lamp ? 83 : boss ? (d > 520 ? 460 : 175) : 100;
      const outside = Math.abs(e.x - p.x) > 590 || Math.abs(e.y - p.y) > 270;
      if (lamp && d < 170) this.displace(e, e.angle + Math.PI, dt * 86);
      else if (outside || d > (lamp ? 320 : 115)) Object.assign(e, at(e, e.angle, speed * dt * slowing));
      if (allow && e.cool <= 0 && d < (lamp ? 400 : boss ? 460 : 315) && !outside) {
        e.rewarded = false;
        e.cued = false;
        if (lamp) {
          e.target = copy(p);
          e.rewarded = false;
          e.action = "drop";
          e.clock = 0.9;
        } else {
          e.action = "aim";
          e.clock = 0.85;
          e.repeat = e.kind === "giant" || (boss && e.hp < e.max / 2);
        }
        this.emit("warn", e);
      }
    } else if (e.action === "drop") {
      if (e.clock <= 0) {
        if (dist(e.target, p) < 65) this.hit(e, true);
        this.emit("blast", e.target, 60);
        e.action = "walk";
        e.cool = 4.1;
      }
    } else if (e.action === "aim") {
      if (e.clock > 0.32) e.angle = angleTo(e, p);
      if (e.clock <= 0) {
        e.action = "rush";
        e.clock = 0.4;
        e.trampled = new Set();
      }
    } else if (e.action === "rush") {
      Object.assign(e, at(e, e.angle, dt * (boss ? 1150 : 900)));
      e.x = clamp(e.x, rules.left, rules.right);
      e.y = clamp(e.y, rules.top, rules.bottom);
      if (!boss && e.trampled)
        for (const other of this.enemies)
          if (other !== e && !e.trampled.has(other) && dist(e, other) < e.r + other.r) {
            e.trampled.add(other);
            this.harm(other, 110, true, "heavy");
          }
      if (dist(e, p) < e.r + rules.radius) this.hit(e, true);
      if (e.clock <= 0) {
        if (e.repeat) {
          e.action = "aim";
          e.clock = 0.8;
          e.cued = false;
          e.rewarded = false;
          e.repeat = false;
          this.emit("warn", e);
        } else if (boss) {
          e.action = "swing";
          e.clock = 0.85;
          e.cued = false;
          e.rewarded = false;
          this.emit("warn", e);
        } else {
          e.action = "rest";
          e.clock = 1;
        }
      }
    } else if (e.action === "swing") {
      if (e.clock <= 0) {
        if (d < 165) this.hit(e, true);
        this.emit("blast", e, 160);
        e.action = "rest";
        e.clock = 1;
      }
    } else if (e.clock <= 0) {
      e.action = "walk";
      e.cool = boss ? 0.5 : 1.85;
    }
    if (boss) {
      const delta = e.angle - (e.tailHeading ?? e.angle);
      e.tailHeading = (e.tailHeading ?? e.angle) + Math.atan2(Math.sin(delta), Math.cos(delta)) * dt * 8;
      for (const part of e.parts) Object.assign(part, at(e, e.angle + part.sign * 1.86, 63));
    }
  }

  claw(e, dt, allow) {
    const p = this.player,
      d = dist(p, e),
      guard = e.kind === "shade";
    if (e.action === "rest") {
      if (e.clock <= 0) {
        e.action = "walk";
        e.cool = 0.45;
      }
      return;
    }
    if (e.action === "claw") {
      if (e.clock <= 0) {
        if (dist(p, e.target) < e.rad) this.hit(e, true);
        this.emit("swipe", e);
        this.stun(e, guard ? 1.15 : 0.8);
      }
      return;
    }
    const delta = angleTo(e, p) - e.angle;
    e.angle += clamp(
      Math.atan2(Math.sin(delta), Math.cos(delta)),
      -dt * (guard ? 2 : 9),
      dt * (guard ? 2 : 9),
    );
    if (d > 49)
      Object.assign(
        e,
        at(
          e,
          angleTo(e, p),
          dt * (guard ? 92 : 110 + this.tier * 10) * (this.tether?.marks.has(e) ? 0.48 : 1),
        ),
      );
    if (allow && e.cool <= 0 && d < 85 && (!guard || Math.cos(delta) > 0.6)) {
      e.action = "claw";
      e.clock = e.wind = guard ? 0.86 : 0.66;
      e.cued = e.rewarded = false;
      e.target = at(e, e.angle, 43);
      e.rad = guard ? 83 : 65;
      this.emit("warn", e);
    }
  }
  reloadKite() {
    const p = this.player;
    if (p.ammo >= p.maxAmmo) return 0;
    p.ammo++;
    p.stock = 0;
    this.emit("reload", p);
    return 1;
  }
  cast(type, aim) {
    if (this.cards || this.outcome) return;
    if (type === "strike") {
      this.attackAt = this.time + 0.18;
      this.cursor = aim;
    } else {
      this.throwAt = this.time + 0.2;
      this.throwAim = aim;
    }
  }
  target(range, ranged = false) {
    let best = null,
      score = Infinity;
    for (const e of this.enemies) {
      const d = dist(e, this.player);
      if (e.hp <= 0 || d > range) continue;
      const cost = d - (ranged && e.kind === "lamp" ? 750 : 0);
      if (cost < score) {
        score = cost;
        best = e;
      }
    }
    return best;
  }
  burst(q, r, n) {
    this.emit("heavy", { ...copy(q), radius: r });
    for (const e of this.enemies) if (dist(q, e) < r + e.r) this.harm(e, n, true, "cut", q);
  }
  strike(aim) {
    const p = this.player,
      near = this.target(220),
      counter = p.counter > 0,
      dash = this.tether && !this.tether.landed;
    const a = aim ? angleTo(p, aim) : near ? angleTo(p, near) : p.angle;
    p.facing = Math.cos(a) < 0 ? -1 : 1;
    const step = p.combo,
      fin = step === 2 && !dash && !counter;
    const n = counter ? 130 : dash ? 54 : [20, 25, 45][step];
    const r = (counter ? 170 : dash ? 126 : fin ? 110 : 86) + (this.has("reach") ? 50 : 0);
    const arc = counter ? tau : fin ? 3.66 : dash ? 1.65 : 2.15;
    p.ready = counter ? 0.34 : dash ? 0.23 : fin ? 0.49 : 0.29;
    p.combo = fin || dash || counter ? 0 : step + 1;
    p.chain = 0.72;
    p.counter = 0;
    this.attackAt = -1;
    if (!dash && near && dist(near, p) > 66) this.displace(p, a, fin ? 9 : 5);
    const swing = {
      ...copy(p),
      a,
      r,
      arc,
      fin,
      counter,
      dash,
      step,
      start: this.time,
      duration: fin || counter ? 0.29 : 0.19,
    };
    this.swing = swing;
    this.stats.slashes++;
    this.emit("slash", swing);
    let count = 0;
    for (const e of this.enemies) {
      if (e.hp <= 0 || dist(e, p) > r + e.r || Math.cos(angleTo(p, e) - a) < Math.cos(arc / 2)) continue;
      count++;
      const block = e.kind === "shade" && e.action !== "rest" && Math.cos(angleTo(e, p) - e.angle) > 0.12;
      this.harm(e, n + (this.has("force") ? 12 : 0), false, counter ? "storm" : "heavy");
      this.emit("impact", e, { a: angleTo(p, e), big: fin || counter, block });
      if (!block && !e.parts && e.action !== "rush" && (fin || counter || dash)) {
        if (e.action !== "aim" || counter) this.stun(e, counter ? 0.95 : 0.36);
        this.displace(e, angleTo(p, e), fin ? 59 : 24);
      }
    }
    if (count && p.ammo < p.maxAmmo && ++p.stock >= (this.has("stock") ? 2 : 4)) this.reloadKite();
    if (fin && this.has("wave"))
      for (const angle of [-0.36, 0, 0.36]) this.launch(a + angle, 65, false, true);
    if (fin && this.has("double")) this.echoes.push({ ...copy(p), until: this.time + 0.26, r: 155 });
    if (counter && this.has("refund")) this.reloadKite();
  }
  launch(a, n, split = false, wave = false, origin = this.player, skip = null, weak = false) {
    this.shots.push({
      ...copy(origin),
      angle: a,
      damage: n,
      weak,
      life: wave ? 0.48 : 0.85,
      hits: new Set(skip ? [skip] : []),
      wave,
      split,
    });
  }
  actions(dt, input) {
    const p = this.player;
    if (
      this.kiteHold &&
      !this.kiteHold.done &&
      (this.kiteHold.age += dt / (input.speedScale || 1)) >= 0.32
    ) {
      this.kiteHold.done = true;
      this.plant();
    }
    p.ready -= dt;
    p.chain -= dt;
    p.counter -= dt;
    if (p.chain <= 0) p.combo = 0;
    if (this.swing && this.time - this.swing.start >= this.swing.duration) this.swing = null;
    if (this.spinAt && this.time >= this.spinAt) {
      this.spinAt = 0;
      this.burst(p, 158, 85);
    }
    if (p.ammo >= p.maxAmmo) p.recharge = 0;
    else if ((p.recharge += dt) >= this.ammoInterval) {
      p.recharge = 0;
      this.reloadKite();
    }
    if ((this.throwAt >= this.time || this.fireHeld) && p.castAt <= this.time) {
      const manual = this.throwAt >= this.time;
      const target = (manual && this.throwAim) || input.throwAim || this.target(685, true);
      if (manual || target) {
        this.throwAt = -1;
        const weak = !p.ammo,
          a = target ? angleTo(p, target) : p.angle;
        if (!weak) p.ammo--;
        p.castAt = this.time + (weak ? (this.has("rapid") ? 0.19 : 0.31) : 0.34);
        this.stats.volleys++;
        const damage = weak ? (this.has("feather") ? 32 : 18) : 96;
        for (const off of this.has("pair") ? [-0.094, 0, 0.094] : [0])
          this.launch(a + off, damage, !weak && this.has("split"), false, p, null, weak);
        this.emit("shot", p);
      }
    }
    if (p.ready <= 0 && (input.attack || this.attackAt >= this.time))
      this.strike(input.aim || (this.attackAt >= this.time && this.cursor));
    for (const b of this.shots) {
      b.life -= dt;
      Object.assign(b, at(b, b.angle, 840 * dt));
      for (const e of this.enemies) {
        if (e.hp <= 0 || b.hits.has(e) || dist(e, b) > e.r + (b.wave ? 31 : 17)) continue;
        b.hits.add(e);
        const interrupt = !b.weak && !b.wave && e.kind === "lamp" && e.action === "drop";
        this.harm(e, b.damage + (interrupt ? 85 : 0), false, "shot", at(b, b.angle, -60));
        if (interrupt) {
          this.stun(e, 1.25);
          this.emit("interrupt", e);
        }
        if (this.has("blast") && !b.weak && !b.wave && b.hits.size === 1) this.burst(b, 155, 110);
        this.emit("impact", e, { a: b.angle, big: !b.weak });
        if (b.weak && this.has("bounce") && b.hits.size === 1) {
          const next = this.enemies
            .filter((q) => q !== e && q.hp > 0 && dist(e, q) < 385)
            .sort((u, v) => dist(e, u) - dist(e, v))[0];
          if (next) {
            b.angle = angleTo(b, next);
            b.life = 0.49;
          }
        }
        if (b.split) {
          b.split = false;
          for (const off of [-0.75, 0.75]) this.launch(b.angle + off, 52, false, false, b, e);
        }
        if (e.hp <= 0 && this.has("recycle") && !b.wave && !b.refunded) {
          this.reloadKite();
          b.refunded = true;
        }
      }
    }
    this.shots = this.shots.filter((b) => b.life > 0);
    this.echoes = this.echoes.filter((q) => {
      if (q.until > this.time) return true;
      this.burst(q, q.r || 202, q.r ? 95 : 90);
      return false;
    });
  }
  tick(dt, input) {
    if (this.cards || this.outcome) return;
    this.time += dt;
    if (this.phase !== "fight") {
      this.progress(dt);
      return;
    }
    this.move(dt, input);
    this.progress(dt);

    if (this.phase !== "fight") return;
    if (this.outcome || this.cards) return;
    this.actions(dt, input);
    if (this.outcome) return;
    if (this.training) {
      if (this.tether) this.sweep();
      return;
    }
    let busy = this.enemies.filter((e) =>
      ["claw", "aim", "drop", "rush", "swing"].includes(e.action),
    ).length;
    for (const e of this.enemies) {
      if (e.hp <= 0) continue;
      const before = copy(e),
        ready = e.action === "walk";
      this.enemyStep(e, dt, busy < (this.chapter < 2 ? 1 : 2));
      if (ready && e.action !== "walk") busy++;
      for (const other of this.enemies)
        if (other !== e && dist(e, other) < e.r + other.r + 9 && e.action === "walk")
          Object.assign(e, at(e, angleTo(other, e), dt * 90));
      this.confine(e, before);
      if (this.outcome) return;
    }
    if (this.tether) this.sweep();
    this.enemies = this.enemies.filter((e) => e.hp > 0);
    this.announceDanger();
  }
}
