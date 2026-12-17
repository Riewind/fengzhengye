"use strict";

class Music {
  constructor() {
    this.enabled = true;
    this.lines = new Set();
    this.callSerial = 0;
    this.beat = 0;
    this.next = 0;
    this.lastTie = 0;
  }
  unlock() {
    if (!this.enabled) return;
    if (!this.ctx) {
      const Audio = window.AudioContext || window.webkitAudioContext;
      if (!Audio) {
        this.enabled = false;
        return;
      }
      this.ctx = new Audio();
      this.master = this.ctx.createGain();
      this.master.gain.value = 0.6;
      this.master.connect(this.ctx.destination);
      this.noise = this.ctx.createBuffer(1, this.ctx.sampleRate * 0.3, this.ctx.sampleRate);
      const data = this.noise.getChannelData(0);
      for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    }
    if (this.ctx.state === "suspended") this.ctx.resume().catch(() => {});
  }
  async call(index, pan = 0) {
    if (typeof dialogue === "undefined") return;
    if (!this.enabled || !this.ctx) return;
    const c = this.ctx;
    const serial = ++this.callSerial;
    const bytes = Uint8Array.from(atob(dialogue[index]), (x) => x.charCodeAt(0));
    const buffer = await c.decodeAudioData(bytes.buffer);
    if (serial !== this.callSerial || !this.enabled) return;
    const ominous = index !== 0 && (index !== 2 || game?.time > 90);
    for (let step = 0; step < (ominous ? 3 : 1); step++) {
      const voice = c.createBufferSource(),
        gain = c.createGain(),
        filter = c.createBiquadFilter();
      voice.buffer = buffer;
      voice.playbackRate.value = (ominous ? 0.88 : 1.01) - step * 0.048;
      filter.type = "lowpass";
      filter.frequency.value = ominous ? 2700 : 6000;
      gain.gain.value = [0.81, 0.28, 0.13][step];
      const stereo = c.createStereoPanner();
      stereo.pan.value = step % 2 ? -pan : pan;
      voice.connect(filter).connect(gain).connect(stereo).connect(this.master);
      voice.start(c.currentTime + 0.04 + step * 0.265);
      this.lines.add(voice);
      voice.onended = () => this.lines.delete(voice);
    }
  }
  silence() {
    this.callSerial++;
    for (const voice of this.lines) voice.stop();
    this.lines.clear();
  }
  toggle() {
    this.enabled = !this.enabled;
    this.unlock();
    if (this.ctx) this.master.gain.setTargetAtTime(this.enabled ? 0.6 : 0, this.ctx.currentTime, 0.02);
    this.play("chosen");
  }
  note(hz, duration, volume, type = "sine", end = hz, delay = 0) {
    if (!this.enabled || !this.ctx) return;
    const c = this.ctx,
      t = c.currentTime + delay;
    const voice = c.createOscillator(),
      gain = c.createGain();
    voice.type = type;
    voice.frequency.setValueAtTime(hz, t);
    voice.frequency.exponentialRampToValueAtTime(end, t + duration * 0.8);
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.exponentialRampToValueAtTime(volume, t + 0.009);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + duration);
    voice.connect(gain).connect(this.master);
    voice.start(t);
    voice.stop(t + duration + 0.01);
  }
  rustle(freq, volume) {
    const c = this.ctx,
      t = c.currentTime,
      n = c.createBufferSource();
    const filter = c.createBiquadFilter(),
      gain = c.createGain();
    n.buffer = this.noise;
    filter.type = "bandpass";
    filter.frequency.setValueAtTime(freq, t);
    filter.frequency.exponentialRampToValueAtTime(380, t + 0.14);
    gain.gain.setValueAtTime(volume, t);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.24);
    n.connect(filter).connect(gain).connect(this.master);
    n.start();
  }
  play(kind, n = 1) {
    if (!this.ctx || !this.enabled) return;
    switch (kind) {
      case "tie":
        if (this.ctx.currentTime - this.lastTie > 0.034 || n === 6) {
          this.note([523, 587, 659, 784, 880, 1046, 1175][Math.min(n, 7) - 1], 0.24, 0.11);
          this.lastTie = this.ctx.currentTime;
        }
        break;
      case "slash":
        this.rustle(n.counter ? 4400 : n.fin ? 1800 : 3100, n.fin ? 0.44 : 0.24);
        this.note(n.fin ? 350 : 610, 0.135, 0.095, "triangle", 87);
        break;
      case "impact":
        this.rustle(n.block ? 5000 : 1550, n.big ? 0.47 : 0.24);
        this.note(
          n.block ? 1160 : n.big ? 170 : 285,
          n.big ? 0.26 : 0.12,
          n.big ? 0.41 : 0.22,
          "sine",
          n.block ? 840 : 39,
        );
        break;
      case "reload":
        this.note(736, 0.18, 0.1, "sine", 1100);
        break;
      case "shot":
        this.note(990, 0.08, 0.034, "sine", 530);
        break;
      case "dash":
        this.rustle(2600, 0.48);
        this.note(190, 0.19, 0.14, "triangle", 680);
        break;
      case "cut":
        this.rustle(5500, 0.52);
        this.note(360, 0.21, 0.2, "triangle", 60);
        if (n >= 3) this.note(128, 0.42, 0.55, "sine", 37, 0.018);
        if (n >= 6) this.note(1046, 0.65, 0.12, "triangle", 1046, 0.04);
        break;
      case "warn":
        this.note(145, 0.42, 0.25, "triangle", 78);
        break;
      case "hurt":
      case "blast":
        this.note(185, 0.38, 0.36, "triangle", 32);
        this.rustle(1250, 0.53);
        break;
      case "surge":
        for (let i = 0; i < 5; i++)
          this.note(260 * Math.pow(1.19, i), 1, 0.13, "triangle", 260 * Math.pow(1.19, i), i * 0.045);
        break;
      case "shock":
        this.rustle(4300, 0.6);
        this.note(190, 0.66, 0.56, "sine", 39);
        this.note(115, 0.43, 0.35, "triangle", 34, 0.08);
        [523, 784, 1046].forEach((f, i) => this.note(f, 1.35, 0.14, "sine", f, i * 0.06));
        break;
      case "bell":
      case "home":
        this.note(135, 0.16, 0.42, "triangle", 46);
        this.note(195, 0.18, 0.35, "triangle", 48, 0.14);
        [392, 587, 784].forEach((f, i) => this.note(f, 2.4, 0.12, "sine", f, 0.3 + i * 0.21));
        break;
      case "decoy":
      case "chapter":
        this.note(117, 2.3, 0.17, "triangle", 76);
        this.note(119, 2.3, 0.15, "sine", 73);
        this.rustle(1300, 0.23);
        break;
      case "fan":
      case "charged":
        this.note(290, 0.52, 0.2, "sine", 980);
        this.rustle(3800, 0.39);
        break;
      case "return":
        this.note(530, 0.3, 0.16, "triangle", 76);
        this.rustle(2200, 0.6);
        break;
      case "counter":
      case "break":
        for (let i = 0; i < 3; i++) this.note(143, 0.65, 0.45, "sine", 34, i * 0.092);
        this.rustle(1950, 0.55);
        break;
      case "perfect":
        this.note(1250, 0.76, 0.14, "sine", 1700);
        this.note(850, 0.57, 0.13, "triangle", 920, 0.08);
        break;
      case "level":
        this.note(620, 0.15, 0.14, "triangle", 330);
        this.note(940, 0.52, 0.1, "sine", 970, 0.09);
        break;
      case "win":
        [523, 659, 784, 1046].forEach((f, i) => this.note(f, 0.65, 0.145, "triangle", f, i * 0.08));
        break;
      case "lost":
        [392, 330, 220, 146].forEach((f, i) => this.note(f, 1, 0.12, "triangle", f, i * 0.2));
        break;
      case "heavy":
        this.note(179, 0.46, 0.5, "sine", 32);
        this.note(84, 0.5, 0.38, "triangle", 34, 0.036);
        this.rustle(1700, 0.68);
        break;
      case "storm":
        this.note(92, 0.52, 0.47, "sine", 29);
        this.note(475, 0.42, 0.14, "triangle", 930);
        this.rustle(3150, 0.4);
        break;
      case "cue":
        this.note(1318, 0.19, 0.15, "sine", 1260);
        break;
      case "ready":
        this.note(880, 0.44, 0.1);
        this.note(1174, 0.54, 0.11, "sine", 1174, 0.08);
        break;
      case "shatter":
        this.rustle(4400, 0.65);
        this.note(955, 0.5, 0.16, "triangle", 222);
        break;
      case "upgrade":
      case "chosen":
        this.note(784, 0.42, 0.11, "triangle");
        break;
    }
  }
  update(game) {
    if (!this.ctx || !this.enabled) return;
    if (slowLeft > 0) return;
    const boss = game.boss;
    const now = this.ctx.currentTime;
    if (game.chapter >= 3 && game.player.moving && now >= (this.stepAt || 0)) {
      this.rustle(520, 0.14);
      this.stepAt = now + 0.28;
      this.extraStep = true;
    }
    if (!game.player.moving && this.extraStep && now > this.stepAt + 0.17) {
      this.rustle(460, 0.24);
      this.note(135, 0.13, 0.17, "triangle", 62);
      this.extraStep = false;
    }
    if (now < this.next) return;
    if (!boss && game.chapter >= 5) {
      this.note(85, 1, 0.23, "sine", 36);
      this.next = now + 0.9;
      return;
    }
    this.next = this.ctx.currentTime + (boss ? 0.17 : 0.225);
    const k = this.beat++ % 32;
    if (k % 16 === 0) {
      const low = game.chapter >= 3 ? 62 : 73;
      this.note(low, 3.7, 0.103, "sine", low - 1);
      this.note(low + 2.3, 3.2, 0.085, "triangle", low);
    }
    if (game.chapter >= 4 && !boss && k % 8 === 3) this.note(735, 2, 0.018, "sine", 738);
    const root = [146.83, 130.81, 110, 98][Math.floor(k / 8)];
    const step = [0, 2, 4, 0, 3, 2, 0, 1, 2, 0, 1, 0, 3, 4, 2, 1][Math.floor(k / 2)];
    if (k % 4 === 0) this.note(100, 0.35, 0.18, "sine", 38);
    if (k % 8 === 0) this.note(root, 1.7, 0.095, "triangle");
    if (k % 2 === 0 && step && (game.chapter < 3 || boss || k % 8 === 4)) {
      const tone = [0, 293.66, 329.63, 392, 440][step];
      this.note(tone, 0.75, 0.066, "triangle");
      this.note(tone * 2, 0.9, 0.024);
    }
    if (k % 8 === 6 || (boss && k % 4 === 3)) this.rustle(800, 0.09);
  }
}
