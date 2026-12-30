// One run on screen: takes the inputs, steps the game 60 times a second and draws in between.
// The idle screen uses the same thing with a recording or the demo player instead of a mouse.
import { FIRE, TICK, STAND, STREAK_TICKS, BREAK, BYTES, MAX_PITCH, packTick } from './sim.js';
import { sfx } from './sound.js';

const $ = (s) => document.querySelector(s), UNIT = Math.PI * 2 / 65536;
const MAX_YAW = 18200; // 100 degrees either way: every pot is inside that, and nobody ends up facing the wall
const COUNT = 3000, AWAY = 15000, num = (n) => n.toLocaleString('en-US');
const again = (el, name = 'go') => { el.classList.remove(name); void el.offsetWidth; el.classList.add(name); };
const swing = (from, to) => ((to - from + 98304) % 65536 + 65536) % 65536 - 32768;
let locked = false; // whether this browser has ever let us hold the mouse

export class Run {
  // feed(sim, tick) gives [keys, yaw, pitch]. Leave it out for a person with a mouse.
  constructor(world, { sim, feed = null, race = null, sens = 1, tell = null }, done) {
    Object.assign(this, { world, feed, race, sens, tell, done, live: !feed, free: false, stopped: false });
    if (this.live) this.lock(); // first, because browsers only allow it for a moment after the click
    this.sim = sim; this.log = new Uint8Array(sim.length * BYTES); this.view = new DataView(this.log.buffer);
    this.yaw = 0; this.pitch = -600; this.fire = false; this.tap = false;
    this.prev = new Map(); this.from = { yaw: 0, pitch: 0 }; this.clock = 0; this.last = performance.now(); this.lead = this.live ? COUNT : 0; this.count = 0;
    this.moved = this.last; this.off = []; this.shown = {};
    world.clear(); world.setMap(this.sim.map); this.reset();
    if (this.live) this.listen();
    const loop = () => { if (this.stopped) return; requestAnimationFrame(loop); this.frame(); };
    requestAnimationFrame(loop);
  }

  on(target, name, f, options) { target.addEventListener(name, f, options); this.off.push(() => target.removeEventListener(name, f, options)); }
  get active() { return !this.live || this.free || document.pointerLockElement === this.world.canvas; }

  // Holds the mouse, so it can't wander off the window. If the browser says no the first time, the run goes on
  // without it and every click asks again.
  // After Esc, browsers refuse for about a second: then the pause panel stays up and one more click works.
  async lock() {
    const c = this.world.canvas, ask = async (options) => { await c.requestPointerLock(options); locked = true; this.free = false; };
    try { await ask({ unadjustedMovement: true }); } catch (first) {
      try { await ask(); } catch (second) { if (!locked && !this.free) { this.free = true; console.warn(`Playing without holding the mouse. ${first.message} ${second.message}`); } }
    }
    this.pausePanel();
  }
  pausePanel() { if (!this.stopped) $('#paused').hidden = this.active; }

  listen() {
    this.on(document, 'pointerlockchange', () => { this.moved = performance.now(); if (!this.active) this.fire = this.tap = false; this.pausePanel(); });
    this.on(document, 'mousemove', (e) => {
      if (!this.active) return;
      this.moved = performance.now(); const k = 21 * this.sens;
      this.yaw = Math.max(-MAX_YAW, Math.min(MAX_YAW, this.yaw - e.movementX * k)); this.pitch = Math.max(-MAX_PITCH, Math.min(MAX_PITCH, this.pitch - e.movementY * k));
    });
    this.on(document, 'mousedown', () => { this.moved = performance.now(); if (this.active) this.fire = this.tap = true; if (!document.pointerLockElement) this.lock(); });
    this.on(document, 'mouseup', () => { this.fire = false; });
    this.on(window, 'blur', () => { this.fire = false; });
  }

  advance() {
    const now = performance.now(), gap = Math.min(100, now - this.last); this.last = now;
    if (this.live && now - this.moved > AWAY) { this.done({ left: true }); return; } // they walked away
    if (!this.active) return;
    if (this.lead > 0) {
      this.lead -= gap; const c = Math.max(0, Math.ceil(this.lead / 1000));
      if (c !== this.count) { this.count = c; $('#count').textContent = c || ''; sfx(c ? 'beep' : 'go'); }
      this.tap = false; return;
    }
    this.clock += gap;
    const target = Math.floor(this.clock * TICK / 1000);
    while (this.sim.tick < target && !this.sim.over) this.step();
    if (this.sim.over && !this.ended) { this.ended = true; if (this.live) sfx('win'); setTimeout(() => { if (!this.stopped) this.done({ sim: this.sim, log: this.log, comparison: this.race?.comparison ?? null }); }, 900); }
  }

  step() {
    const s = this.sim, n = s.tick;
    const [keys, yaw, pitch] = this.feed ? this.feed(s, n) : [this.fire || this.tap ? FIRE : 0, Math.round(this.yaw) & 65535, Math.round(this.pitch)];
    this.tap = false; packTick(this.view, n, keys, yaw, pitch);
    this.from.yaw = s.yaw; this.from.pitch = s.pitch; this.prev.clear(); for (const p of s.pots) this.prev.set(p.id, { x: p.x, y: p.y, z: p.z });
    s.step(keys, yaw, pitch);
    this.race?.advance();
    for (const e of s.events) this.react(e);
    if (this.live && n % 12 === 0) this.tell?.({ score: s.score, left: Math.ceil((s.length - s.tick) / TICK) });
  }

  sound(name) { if (this.live) sfx(name); }
  react(e) {
    const w = this.world, big = e.type === 'urn';
    switch (e.t) {
      case 'shot': w.fired(e); this.sound(`shot${e.tool}`); if (e.hits) { $('#cross').classList.remove('hit', 'crit'); again($('#cross'), e.plants ? 'crit' : 'hit'); } break;
      case 'hit': { const p = w.pots.get(e.id); if (p) p.hit = 1; w.puff(e.x, e.y, e.z, e.plant ? '#7fd35c' : '#f08a55', 4); if (!e.dead) this.sound(e.plant ? 'crit' : 'hit'); break; }
      case 'kill': w.smash(e.type, e.x, e.y, e.z); if (big) w.shake = Math.max(w.shake, 0.5); this.sound(big ? 'smashBig' : e.type === 'gold' ? 'gold' : 'smash'); this.points(e); break;
      case 'aim': { const p = w.pots.get(e.id); if (p) p.wind = 0.6; this.sound('aim'); break; }
      case 'spawn': w.puff(e.x, e.y + 0.1, e.z, '#5b3a24', 10, 4); break;
      case 'ducked': case 'left': w.puff(e.x, e.y + 0.2, e.z, '#5b3a24', 8, 3); if (e.t === 'ducked') this.sound('duck'); break;
      case 'burst': w.puff(e.x, e.y + 0.2, e.z, '#5b3a24', 14, 2); break; // small, because it happens right in front of you
      case 'thud': w.puff(e.x, e.y, e.z, '#cfe6a0', 4); break;
      case 'fled': w.puff(e.x, e.y + 0.3, e.z, '#ffc53d', 20, 4); break;
      case 'taken': w.taken(e); this.sound('taken'); this.points({ points: `${e.by} got it`, type: 'taken' }); break;
      case 'struck': w.shake = Math.max(w.shake, e.big ? 0.7 : 0.4); again($('#struck')); if (e.lost >= 6) { $('#lost').textContent = 'Streak lost'; again($('#lost')); } this.sound('struck'); break;
      case 'stage': this.banner(e.n); this.sound('stage'); break;
      case 'wave': case 'over': break;
      default: this.sound(e.t);
    }
  }

  banner(n) {
    const p = this.sim.parts[n]; $('#tool b').textContent = p.name; $('#tool span').textContent = p.tip; again($('#tool'));
    document.querySelectorAll('#stages li').forEach((li, i) => { li.classList.toggle('on', i === n); li.classList.toggle('past', i < n); });
  }

  points(e) {
    const box = $('#points'), d = document.createElement('div'); d.textContent = e.type === 'taken' ? e.points : `+${e.points}`; d.className = ['gold', 'taken'].includes(e.type) ? e.type : e.plant ? 'crit' : '';
    box.prepend(d); while (box.children.length > 4) box.lastChild.remove(); setTimeout(() => d.remove(), 1000);
  }

  reset() {
    for (const id of ['#points', '#count', '#lost']) $(id).textContent = '';
    $('#race').textContent = ''; $('#race').hidden = true;
    for (const id of ['#struck', '#lost', '#tool']) $(id).classList.remove('go');
    $('#cross').classList.remove('hit', 'crit'); $('#paused').hidden = $('#left').hidden = $('#right').hidden = true;
    this.parts = this.sim.parts; const duel = this.sim.rounds?.[0]; $('#duel').hidden = !duel; $('#them').textContent = duel?.team ?? '';
    $('#stages').className = duel ? 'short' : ''; $('#stages').innerHTML = this.parts.map((p, i) => `<li>${duel ? i + 1 : p.name}<i></i></li>`).join(''); this.bars = [...document.querySelectorAll('#stages i')];
  }
  set(id, text) { if (this.shown[id] !== text) { this.shown[id] = text; $(id).textContent = text; } }

  frame() {
    const before = this.last; this.advance(); if (this.stopped) return;
    const ms = this.last - before, dt = Math.min(0.05, Math.max(0.001, ms / 1000)), s = this.sim; this.world.pace(ms);
    const a = s.over ? 1 : Math.max(0, Math.min(1, this.clock * TICK / 1000 - s.tick));
    const yaw = this.live ? this.yaw : this.from.yaw + swing(this.from.yaw, s.yaw) * a, pitch = this.live ? this.pitch : this.from.pitch + (s.pitch - this.from.pitch) * a;
    this.world.frame(s, this.prev, a, dt, { yaw: yaw * UNIT, pitch: pitch * UNIT });
    if (!this.live) return;
    const left = Math.max(0, Math.ceil((s.length - s.tick) / TICK));
    this.set('#time', `${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}`); this.set('#score', s.score.toLocaleString('en-US')); this.set('#mult', s.mult > 1 ? `x${s.mult}` : '');
    if (this.race?.active) {
      const difference = s.score - this.race.score;
      this.set('#race', difference === 0 ? `Level with ${this.race.name}` : `${num(Math.abs(difference))} ${difference > 0 ? 'ahead of' : 'behind'} ${this.race.name}`);
      $('#race').hidden = false;
    } else { this.set('#race', ''); $('#race').hidden = true; }
    $('#streak i').style.transform = `scaleX(${s.streakLeft / STREAK_TICKS})`;
    this.bars.forEach((b, i) => { b.style.transform = `scaleX(${Math.max(0, Math.min(1, (s.tick - this.parts[i].from) / this.parts[i].ticks))})`; });
    if (s.rounds) this.edges(s, yaw);
    if (s.rounds) { this.set('#us b', String(s.kills)); this.set('#pro b', String(s.taken)); }
    $('#cross').classList.toggle('wait', !s.over && s.stageTick < BREAK);
  }

  // Points to pots that are off the side of the screen.
  edges(s, yaw) {
    const cam = this.world.camera, half = Math.atan(Math.tan(cam.fov * Math.PI / 360) * cam.aspect) / UNIT, off = s.pots.filter((p) => p.due && p.hp > 0).map((p) => swing(yaw, Math.atan2(STAND.x - p.x, STAND.z - p.z) / UNIT));
    $('#left').hidden = !off.some((d) => d > half); $('#right').hidden = !off.some((d) => d < -half);
  }

  stop() { this.stopped = true; for (const f of this.off) f(); if (document.pointerLockElement) document.exitPointerLock(); }
}
