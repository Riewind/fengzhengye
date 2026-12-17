"use strict";
const roomsPerAct = 5,
  roomCount = 25;
const opening = new Set(["wave", "pair", "spin", "double", "echo", "blast"]);
const skills = [
  ["supply", "自动补给", "强力风筝自动恢复", "每只 4 秒 → 1.65 秒", 1],
  ["rapid", "纸燕连发", "空仓仍可高速连射", "纸燕间隔 0.31 秒 → 0.19 秒", 1],
  ["feather", "锋利纸燕", "强化无限弹药的纸燕", "每只伤害 18 → 32", 1],
  ["bounce", "弹射纸燕", "纸燕击中后转向附近敌人", "可弹向 385 范围内另一只敌人", 1],
  ["wave", "三重剑气", "第三击射出三道剑气", "每道 65 伤害，能穿过整排敌人", 0],
  ["pair", "三重风筝", "一次放三只，只消耗一只", "贴近目标，两只都能命中", 1],
  ["spin", "闪避旋击", "闪避落地时自动攻击", "对身边一圈敌人造成 85 伤害", 2],
  ["reach", "加长攻击距离", "前两刀 86 → 136", "第三刀 110 → 160 · 突进也加长", 0],
  ["split", "风筝分裂", "第一次命中时再分出两只", "斜向穿透，每只造成 52 伤害", 1],
  ["layout", "稀有 · 风筝布阵", "长按 K 放点，轻点回收", "线伤 210 · 面伤 82 · 最多两只", 1],
  ["double", "双重旋斩", "第三击在原地再转一次", "延迟 0.26 秒，追加 95 伤害", 0],
  ["stock", "快速补充", "近战打中 2 次补一只", "原本需要打中 4 次", 1],
  ["echo", "闪避分身", "每次闪避都留下分身", "半秒后爆炸，造成 90 伤害", 2],
  ["force", "近战强化", "每次近战伤害 +12", "连击、突进斩和反击都有效", 0],
  ["recycle", "击杀回收", "风筝击杀敌人时补一只", "先瞄准残血目标", 1],
  ["window", "从容闪避", "极闪提前 0.06 秒", "更早亮起青圈", 2],
  ["blast", "爆裂风筝", "首次击中时爆炸", "附近敌人追加 110 伤害", 1],
  ["heal", "极闪回血", "每 5 次极闪恢复一灯", "计数跨房间保留", 2],
  ["fast", "轻步", "冲刺充能速度 +40%", "更快恢复第二次闪避", 2],
  ["refund", "反击补充", "极闪反击再补一只风筝", "闪避后按 J 发动", 1],
].map(([key, name, detail, description, group]) => ({ key, name, detail, description, group }));

const acts = [
  ["灯市", "百戏台", "花灯巷", "鱼龙街", "红纸铺", "听鼓院", "落花庭", "走马廊", "守门鼓将"],
  ["荒街", "药铺", "封井巷", "石狮道", "伞铺", "祈雨台", "空院", "纸马街", "青伞夫人"],
  ["河畔", "莲花渡", "河灯埠", "断桥", "水榭", "浮灯湾", "摆渡台", "芦苇滩", "引魂灯主"],
  ["旧城", "更楼", "城隍街", "驿站", "残垣", "南城门", "旧戏楼", "巡夜道", "双鼓夜巡"],
  ["鬼市", "绣坊", "沈宅", "鬼戏台", "无名巷", "纸人坊", "忘归路", "祭台", "吞灯狮"],
];
const prizes = {
  art: ["新招式", "随机抽三招 · 自选一招", 5],
  coin: ["钱袋", "铜钱 +45", 6],
  power: ["磨练", "所有伤害 +8%", 2],
  life: ["长明灯", "生命上限 +1 并回一灯", 6],
  heal: ["药汤", "恢复 3 灯", 13],
  kite: ["稀有 · 风筝布阵", "长按留点，轻点收线", 12],
  ammo: ["风筝袋", "容量 +1", 12],
  boss: ["守关首领", "解救街坊 · 恢复 4 灯", 4],
  trade: ["夜市", "买补给或攒下铜钱", 7],
  event: ["河神许愿", "选一种代价和馈赠", 13],
};
const styles = ["空庭", "石柱", "药灯", "撞钟", "火道", "落印"];
const formation = [
  ["ggg", "gggg", "dgg", "ggdg"],
  ["ggsg", "gdgg", "lggg", "sgdg", "ddgg"],
  ["slgg", "ldgg", "gsgsg", "Dggg", "lgdlg"],
  ["sdggl", "Dgglg", "ddsgg", "ssglg", "glgld"],
  ["Dsdlg", "lsdgg", "Dggls", "dsdgl", "dlsgl"],
];
const metaItems = [
  ["护心灯", "开局生命 +1", 65, 3],
  ["竹骨", "开局风筝容量 +1", 95, 2],
  ["磨锋", "基础伤害 +5%", 120, 4],
];
class Journey extends Battle {
  constructor(short = false, emit = () => {}, seed, profile = {}, saved = null) {
    super(short === true, emit, seed);
    this.training = short === "practice";
    this.doors = [];
    this.found = new Set();
    this.flames = [];
    this.talents = this.short || this.training ? [0, 0, 0] : profile.talents || [0, 0, 0];
    this.maxHp = 7 + this.talents[0];
    this.player.hp = this.maxHp;
    this.player.maxAmmo = 3 + this.talents[1];
    this.power = 1 + this.talents[2] * 0.05;
    this.coins = 0;
    this.room = 0;
    this.reward = "art";
    this.style = 0;
    this.elite = false;
    if (saved) {
      for (const k of [
        "seed",
        "state",
        "room",
        "reward",
        "style",
        "elite",
        "coins",
        "maxHp",
        "power",
        "time",
        "stats",
        "rescued",
      ])
        this[k] = JSON.parse(JSON.stringify(saved[k]));
      this.owned = new Set(saved.owned);
      Object.assign(this.player, saved.player);
    }
    if (this.training) {
      this.owned.add("layout");
      this.power = 1;
    }
    this.enter();
  }
  get camera() {
    const p = this.player,
      { x, y, w, h } = this.bounds;
    if (this.training) return point(0, 0);
    const offset =
      this.room === 0 && this.packIndex === 0 ? 156 * clamp(1 - (this.time - 1.6) / 1.4, 0, 1) : 0;
    return point(
      clamp(p.x - 640, x - w - 95, x + w - 1185),
      clamp(p.y - 360 - offset, y - h - 118, y + h - 602),
    );
  }
  world(q) {
    return point(q.x + this.camera.x, q.y + this.camera.y);
  }
  get bounds() {
    return this.training
      ? { x: 640, y: 360, w: 535, h: 230 }
      : { x: 640, y: 360, w: this.style === 3 ? 970 : 1100, h: this.style === 1 ? 800 : 750 };
  }
  confine(o, prev) {
    const { x, y, w, h } = this.bounds;
    o.x = clamp(o.x, x - w, x + w);
    o.y = clamp(o.y, y - h, y + h);
    for (const q of this.pillars)
      if (dist(o, q) < q.r + (o.r || 12)) {
        const a = angleTo(q, prev);
        Object.assign(o, at(q, a, q.r + (o.r || 12)));
        if (o.kind && o.action === "walk") Object.assign(o, at(o, a + Math.PI / 2, 1.25));
      }
  }
  snapshot() {
    const { hp, level, maxAmmo } = this.player;
    const save = { version: 2, player: { hp, level, maxAmmo }, owned: [...this.owned] };
    for (const k of [
      "seed",
      "state",
      "room",
      "reward",
      "style",
      "elite",
      "coins",
      "maxHp",
      "power",
      "time",
      "stats",
      "rescued",
    ])
      save[k] = JSON.parse(JSON.stringify(this[k]));
    return save;
  }
  get bossRoom() {
    return this.short ? this.room === 2 : this.room % roomsPerAct === 4;
  }
  enter() {
    this.chapter = this.short ? this.room : Math.floor(this.room / roomsPerAct);
    this.tier = this.chapter;
    this.site = {
      name: this.training
        ? "风筝练习"
        : this.short
          ? ["灯市口", "药铺", "吞灯狮"][this.room]
          : acts[this.chapter][[1, 3, 5, 7, 8][this.room % roomsPerAct]],
      x: 640,
      y: 360,
    };
    this.placing = this.training;
    this.fireHeld = false;
    this.player.recharge = 0;
    this.entry = this.snapshot();
    this.phase = "fight";
    this.packIndex = 0;
    this.enemies = [];
    this.boss = null;
    this.fury = false;
    this.footfall = this.stripe = null;
    this.nextHazard = this.time + 4;
    this.introUntil = this.time + 2.4;
    this.runes = [];
    this.anchors = [];
    this.shots = [];
    this.echoes = [];
    this.tether = null;
    this.swing = null;
    this.threat = null;
    this.lastRecall = null;
    this.kiteHold = null;
    this.bell = this.style === 3 ? { x: 640, y: 360, ready: 0 } : null;
    this.medicine = this.style === 2 ? point(640, 390) : null;
    this.pillars =
      this.style === 1
        ? [-1, 1].flatMap((i) => [-1, 1].map((j) => ({ x: 640 + 320 * i, y: 360 + 226 * j, r: 53 })))
        : [];
    Object.assign(this.player, {
      x: this.training ? 340 : 640,
      y: this.training ? 360 : 640,
      charge: 2,
      ammo: this.player.maxAmmo,
      ready: 0,
      immune: 1.2,
      stock: 0,
      counter: 0,
      combo: 0,
      angle: this.training ? 0 : -Math.PI / 2,
    });
    this.spinAt = 0;
    this.throwAt = this.attackAt = -1;
    if (this.training) {
      for (const [x, y] of [
        [525, 360],
        [737, 360],
        [630, 270],
        [824, 228],
        [834, 498],
      ]) {
        const e = this.spawn("ghost", x, y);
        e.max = e.hp = 1000;
      }
      return;
    }
    this.total = this.short
      ? this.bossRoom
        ? 1
        : 2
      : this.bossRoom
        ? 1
        : this.room === 0
          ? 1
          : 4 + (this.room % roomsPerAct >= 3 ? 1 : 0);
    this.spawnPack();
  }
  spawnPack() {
    const p = this.player,
      act = this.chapter,
      defs = formation[act];
    const index = Math.floor(this.random() * defs.length);
    let pack = this.short
      ? ["ggg", "ldgg", "B"][this.room]
      : this.bossRoom
        ? ["Dgg", "slsg", "lglgl", "DD", "B"][act]
        : this.room === 0
          ? ["ggg", "gggg", "dgg"][this.packIndex]
          : defs[index];
    if (this.elite) pack += "d";
    if (this.style === 3 && !this.bossRoom && !pack.includes("d") && !pack.includes("D"))
      pack = "d" + pack.slice(1);
    const angle = this.random() * tau;
    if (!this.short && this.room > 0 && !this.bossRoom && this.packIndex === 2) {
      this.runes = [-1, 1].map((side) => point(640 + side * 425, 360 + (this.room % 2 ? side * 262 : 0)));
      this.emit("notice", "穿过两盏青灯 · 震退场上敌人");
    }
    for (let i = 0; i < pack.length; i++) {
      let pos;
      for (let j = 0; j < 48; j++) {
        const a = angle + (tau * i) / pack.length + j * 0.41;
        pos = at(p, a, 415 + this.random() * 224);
        this.confine(pos, pos);
        if (dist(p, pos) > 380 && this.enemies.every((e) => dist(e, pos) > 100)) break;
      }
      if (!this.room && !this.packIndex) pos = point(215 + 425 * i, i === 1 ? 255 : 526);
      const e = this.spawn(
        { g: "ghost", s: "shade", D: "giant", d: "drum", l: "lamp", B: "lion" }[pack[i]],
        pos.x,
        pos.y,
      );
      const chief = this.bossRoom && (i === 0 || (act === 3 && i === 1));
      e.chief = chief;
      e.hp = e.max = chief
        ? this.short
          ? 1200
          : [1320, 1950, 2400, 1750, 5400][act]
        : Math.round(
            { ghost: 88, shade: 186, giant: 430, drum: 235, lamp: 108 }[e.kind] *
              (this.short
                ? 0.7
                : this.room === 0
                  ? 1
                  : 1.05 + act * 0.3 + (this.room % roomsPerAct) * 0.04) *
              (this.elite ? 1.2 : 1),
          );
      if (chief) e.r += 6;
      e.cool = 1 + i * 0.19;
      e.angle = angleTo(e, p);
      e.windup = this.time + 0.72;
    }
    this.nextWave = null;
  }
  get leader() {
    return this.enemies.find((e) => e.chief && e.hp > 0);
  }
  stage(dt) {
    if (this.runes.length) {
      for (const q of this.runes)
        if (dist(q, this.player) < 63 && !q.lit) {
          q.lit = true;
          this.emit("bell");
        }
      if (this.runes.every((q) => q.lit)) {
        this.emit("shock", copy(this.player), {
          lamps: this.runes.map(copy),
          hits: this.enemies.filter((e) => e.hp > 0).map(copy),
        });
        this.runes = [];
        for (const e of this.enemies) {
          this.harm(e, 285);
          this.stun(e, 1.6);
        }
        this.emit(
          "notice",
          "双灯震击 · 命中 " + this.enemies.length + " 只 · 每只 " + Math.round(285 * this.power) + " 伤害",
        );
        this.reloadKite();
      }
    }

    const p = this.player;
    if (this.medicine && p.hp < this.maxHp && dist(p, this.medicine) < 52) {
      this.medicine = null;
      p.hp++;
      this.emit("notice", "药灯 · 恢复一灯");
    }
    if (this.bell && this.time > this.bell.ready) {
      const ram = this.enemies.find((e) => e.action === "rush" && dist(e, this.bell) < 75);
      if (ram) {
        this.bell.ready = this.time + 4;
        this.burst(this.bell, 355, 135);
        this.stun(ram, 1.6);
        this.emit("bell");
      }
    }
    const boss = this.leader;
    if (boss && this.chapter === 2 && !this.short && boss.action === "drop" && !boss.markedDrop) {
      boss.markedDrop = true;
      this.footfall = { kind: "lion", clock: 1.28, target: at(this.player, this.player.angle, 168) };
    }
    if (boss && boss.action !== "drop") boss.markedDrop = false;
    if (boss && !this.fury && boss.hp <= boss.max * 0.5) {
      this.fury = true;
      this.emit("notice", "半血 · 避开落印，先清增援");
      this.emit("voice", 4);
      this.nextHazard = this.time + 1;
      for (const sign of [-1, 1]) {
        const q = at(p, (sign * Math.PI) / 2, 460);
        q.x += sign * 320;
        this.confine(q, q);
        const e = this.spawn(this.chapter === 2 ? "shade" : "lamp", q.x, q.y);
        e.hp = e.max = this.short ? 120 : 215;
      }
    }
    if (this.time >= this.nextHazard) {
      if (this.style === 4 && (!this.fury || this.random() < 0.5))
        this.stripe = { kind: "lamp", x: p.x, clock: 1.14 };
      else if (this.fury || this.style === 5)
        this.footfall = { kind: "lion", clock: 1.28, target: copy(p) };
      this.nextHazard = this.time + (this.fury ? 3.8 : 5.2);
    }
    if (this.stripe && (this.stripe.clock -= dt) <= 0) {
      if (Math.abs(p.x - this.stripe.x) < 74) this.hit(this.stripe, true);
      for (const e of this.enemies) if (Math.abs(e.x - this.stripe.x) < 74) this.harm(e, 90);
      this.emit("column", this.stripe);
      this.stripe = null;
    }
    if (this.footfall && (this.footfall.clock -= dt) <= 0) {
      const q = this.footfall;
      if (dist(q.target, p) < 116) this.hit(q, true);
      this.emit("blast", q.target, 116);
      this.footfall = null;
    }
  }
  progress(dt) {
    if (this.training) {
      this.player.ammo = this.player.maxAmmo;
      return;
    }
    if (this.short && this.time >= 90) {
      this.outcome = "更鼓已尽";
      return;
    }
    if (this.phase !== "fight") return;
    if (this.enemies.length) {
      this.stage(dt);
      return;
    }
    if (this.nextWave === null) {
      this.runes = [];
      this.nextWave = this.time + 1.3;
      this.emit("bell");
      this.footfall = this.stripe = null;
      this.shots = [];
      this.echoes = [];
      this.boss = null;
    }
    if (this.time < this.nextWave) return;
    if (++this.packIndex < this.total) {
      this.spawnPack();
      return;
    }
    this.clearRoom();
  }
  clearRoom() {
    this.coins += this.elite ? 35 : 12;
    if (!this.short && !this.bossRoom && this.player.hp <= 3) this.player.hp++;
    this.phase = "choice";
    this.earned = "";
    this.recent = "";
    this.tether = null;
    this.anchors = [];
    this.kiteHold = null;
    this.swing = null;
    if (this.bossRoom && !this.short) {
      const h = homes[this.chapter];
      this.rescued.push(this.chapter);
      this.emit("home", { ...h, id: this.chapter, need: 1, ...copy(this.player), gift: "恢复四灯" });
      this.player.hp = Math.min(this.maxHp, this.player.hp + 4);
    }
    if (this.room === (this.short ? 2 : roomCount - 1)) {
      this.outcome = this.short ? "试炼通过" : "万灯重明";
      return;
    }
    if (this.reward === "art") {
      const pool = skills.filter(
        (c) => c.key !== "layout" && !this.has(c.key) && (this.room > 0 || opening.has(c.key)),
      );
      this.cards = [];
      while (pool.length && this.cards.length < 3)
        this.cards.push(pool.splice(Math.floor(this.random() * pool.length), 1)[0]);
      if (this.room === 0 && !this.cards.some((c) => c.group === 1)) {
        const ranged = pool.filter((c) => c.group === 1);
        if (ranged.length) this.cards[2] = ranged[Math.floor(this.random() * ranged.length)];
      }
      if (
        this.room === 1 &&
        this.cards.length === 3 &&
        !this.has("reach") &&
        !this.cards.some((c) => c.key === "reach")
      )
        this.cards[2] = skills.find((c) => c.key === "reach");
      if (this.cards.length) {
        this.emit("level");
        return;
      }
      this.cards = null;
      this.reward = "power";
    }
    this.grant(this.reward);
    this.afterReward();
  }
  grant(key) {
    const p = this.player;
    if (key === "coin") this.coins += 45;
    if (key === "power") this.power += 0.08;
    if (key === "life") {
      this.maxHp++;
      p.hp++;
    }
    if (key === "heal") p.hp = Math.min(this.maxHp, p.hp + 3);
    if (key === "ammo") {
      p.maxAmmo++;
      p.ammo = p.maxAmmo;
      this.earned = "风筝袋 · 容量 " + (p.maxAmmo - 1) + " → " + p.maxAmmo + "  ·  已补满";
      this.recent = this.earned;
    }
    if (key === "kite") {
      this.recent = "点下方切换至布阵 · 长按留点，轻点回收";
      this.owned.add("layout");
      this.player.level++;
    }
  }
  afterReward() {
    if (!this.short && this.room % roomsPerAct === 2) {
      this.menu = "trade";
      return;
    }
    if (!this.short && this.room % roomsPerAct === 4) {
      this.menu = "event";
      return;
    }
    this.exits();
  }
  exits() {
    this.menu = "doors";
    const n = this.room + 1;
    const boss = this.short ? n === 2 : n % roomsPerAct === 4;
    const options = boss ? ["boss"] : this.short ? ["art", "life"] : ["coin", "power", "life", "heal"];
    if (!this.short && !boss) {
      if (n % roomsPerAct === 3) options.push("art", "art");
      if (this.player.maxAmmo < 6) options.push("ammo");
    }
    const keys = [];
    while (options.length && keys.length < (boss ? 1 : 2)) {
      const k = options.splice(Math.floor(this.random() * options.length), 1)[0];
      if (!keys.includes(k)) keys.push(k);
    }
    if (!boss && !this.short && n % roomsPerAct === 1) keys[0] = "art";
    if (!boss && keys[0] === keys[1]) keys[1] = "coin";
    if (!boss && !this.short && !this.has("layout") && n >= 2 && this.random() < 0.11) keys[1] = "kite";
    this.options = keys.map((reward, i) => ({
      reward,
      elite: !boss && !this.short && n >= 2 && (reward === "kite" || (i === 1 && this.random() < 0.32)),
      style: boss
        ? [3, 1, 2, 3, 4][this.short ? 4 : Math.floor(n / roomsPerAct)]
        : Math.floor(this.random() * (n < 3 ? 3 : 6)),
    }));
  }
  choose(i) {
    if (this.cards) {
      const c = this.cards[i];
      if (!c) return;
      this.owned.add(c.key);
      this.earned = "学会 " + c.name + "  ·  " + c.detail + "  ·  " + c.description;
      this.recent = c.name + " · " + c.detail;
      this.player.level++;
      this.cards = null;
      this.emit("upgrade", c);
      this.afterReward();
      return;
    }
    if (this.menu === "trade" || this.menu === "event") {
      const deal = this.deals[i];
      if (!deal || deal.price > this.coins) return;
      this.coins -= deal.price;
      this.grant(deal.key);
      this.exits();
      return;
    }
    const o = this.options?.[i];
    if (!o) return;
    this.room++;
    Object.assign(this, o);
    this.menu = null;
    this.options = null;
    this.enter();
    this.emit("entered", this.entry);
  }
  get deals() {
    return this.menu === "trade"
      ? [
          { key: "power", price: 65 },
          { key: "heal", price: 25 },
          { key: "skip", price: 0 },
        ]
      : [
          { key: "life", price: 35 },
          { key: "coin", price: 0 },
          { key: "power", price: 48 },
        ];
  }
}
