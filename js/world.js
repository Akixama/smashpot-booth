// Everything you see: the courtyard, the pots, the tools and the mess.
import * as THREE from 'three';
import { SIZE, POTS, STAND, EYE, BREAK, heightAt, rng } from './sim.js';

const C = (h) => new THREE.Color(h);
const col = { clay: '#d9683a', clayDark: '#a8451f', clayLite: '#f08a55', leaf: '#5fae4a', leafDark: '#33752f', soil: '#3a2417', ink: '#1a1210', gold: '#ffc53d', goldDark: '#c98a12', pink: '#ff6f91', bone: '#fff1d6', glaze: '#1f8f8a', wood: '#a87646', iron: '#56646a', ironLite: '#8b9aa0' };

// Joins coloured boxes into one shape. Each box: x, y, z (centre), w, h, d, colour.
function boxes(list) {
  const pos = [], nor = [], clr = [], idx = [];
  const F = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]];
  for (const [x, y, z, w, h, d, c] of list) {
    const k = C(c);
    for (const n of F) {
      const u = n[0] ? [0, 1, 0] : [1, 0, 0], v = [n[1] * u[2] - n[2] * u[1], n[2] * u[0] - n[0] * u[2], n[0] * u[1] - n[1] * u[0]], i = pos.length / 3;
      for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
        pos.push(x + (n[0] + u[0] * a + v[0] * b) * w / 2, y + (n[1] + u[1] * a + v[1] * b) * h / 2, z + (n[2] + u[2] * a + v[2] * b) * d / 2);
        nor.push(...n); clr.push(k.r, k.g, k.b);
      }
      idx.push(i, i + 1, i + 2, i, i + 2, i + 3);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(clr, 3)); g.setIndex(idx);
  return g;
}

function potBody(w, h, base, dark, lite) {
  const W = w * 2;
  return [[0, h * 0.14, 0, W * 0.62, h * 0.28, W * 0.62, dark], [0, h * 0.42, 0, W * 0.76, h * 0.3, W * 0.76, base], [0, h * 0.68, 0, W * 0.88, h * 0.24, W * 0.88, base],
    [0, h * 0.89, 0, W, h * 0.2, W, lite], [0, h * 1.0, 0, W * 0.8, 0.02, W * 0.8, col.soil]];
}
function face(w, h, z, mad = 1) {
  const e = w * 0.34, s = w * 0.3;
  return [[-e, h, z, s, s * 1.1, 0.05, col.bone], [e, h, z, s, s * 1.1, 0.05, col.bone], [-e * 0.85, h - s * 0.1, z + 0.02, s * 0.5, s * 0.6, 0.05, col.ink], [e * 0.85, h - s * 0.1, z + 0.02, s * 0.5, s * 0.6, 0.05, col.ink],
    [-e * 0.95, h + s * 0.72, z + 0.03, s * 1.35, s * 0.34, 0.06, col.ink], [e * 0.95, h + s * 0.72, z + 0.03, s * 1.35, s * 0.34, 0.06, col.ink], [0, h - s * 1.25, z, w * 0.62 * mad, s * 0.36, 0.05, col.ink]];
}

const SHAPES = {
  sprout: () => { const { w, h } = POTS.sprout; return [...potBody(w, h, col.clay, col.clayDark, col.clayLite), ...face(w, h * 0.55, w * 0.88), [0, h + 0.14, 0, 0.09, 0.28, 0.09, col.leafDark], [-0.15, h + 0.31, 0, 0.26, 0.12, 0.18, col.leaf], [0.15, h + 0.37, 0, 0.26, 0.12, 0.18, col.leaf], [0, h + 0.43, 0, 0.12, 0.12, 0.12, '#8fd06a']]; },
  cactus: () => { const { w, h } = POTS.cactus; const g = '#4f9e57', d = '#38793f'; return [...potBody(w, h, '#c98b52', '#8d5a30', '#e2aa70'), ...face(w, h * 0.55, w * 0.88), [0, h + 0.4, 0, 0.36, 0.8, 0.36, g], [-0.28, h + 0.42, 0, 0.2, 0.16, 0.18, d], [-0.35, h + 0.56, 0, 0.16, 0.3, 0.16, g], [0.28, h + 0.28, 0, 0.2, 0.16, 0.18, d], [0.35, h + 0.46, 0, 0.16, 0.34, 0.16, g], [0, h + 0.84, 0, 0.2, 0.1, 0.2, col.pink], [0.1, h + 0.55, 0.19, 0.05, 0.05, 0.05, col.bone], [-0.09, h + 0.3, 0.19, 0.05, 0.05, 0.05, col.bone], [-0.04, h + 0.66, 0.19, 0.05, 0.05, 0.05, col.bone]]; },
  urn: () => { const { w, h } = POTS.urn, W = w * 2; return [[0, 0.12, 0, W * 0.6, 0.24, W * 0.6, '#7b2f1a'], [0, 0.4, 0, W * 0.78, 0.34, W * 0.78, '#b04a28'], [0, 0.85, 0, W, 0.58, W, '#c5572f'], [0, 1.22, 0, W * 0.92, 0.18, W * 0.92, col.glaze], [0, 1.38, 0, W * 0.7, 0.16, W * 0.7, '#b04a28'], [0, 1.6, 0, W * 0.9, 0.22, W * 0.9, '#d9683a'], [-w * 1.05, 1.1, 0, 0.14, 0.6, 0.2, '#7b2f1a'], [w * 1.05, 1.1, 0, 0.14, 0.6, 0.2, '#7b2f1a'],
    ...face(w, 0.92, w + 0.01, 1.2), [0, h + 0.12, 0, 0.3, 0.24, 0.3, col.leafDark], [0, h + 0.4, 0, 0.94, 0.34, 0.94, '#a63a62'], [0, h + 0.42, 0.44, 0.8, 0.14, 0.1, col.bone], [0, h + 0.6, 0, 0.7, 0.08, 0.7, '#d1557f']]; },
  gold: () => { const { w, h } = POTS.gold; return [...potBody(w, h, col.gold, col.goldDark, '#ffe08a'), ...face(w, h * 0.55, w * 0.88, 0.6), [0, h + 0.1, 0, 0.07, 0.2, 0.07, col.leafDark], [0, h + 0.28, 0, 0.32, 0.22, 0.12, '#fff0b0'], [0, h + 0.28, 0, 0.14, 0.32, 0.14, col.gold]]; },
};
let shapes = null;
const shapeOf = (t) => (shapes ||= Object.fromEntries(Object.entries(SHAPES).map(([k, f]) => [k, boxes(f())])))[t];

function tex(draw) {
  const n = 32, c = document.createElement('canvas'); c.width = c.height = n; const g = c.getContext('2d'), r = rng(draw.length * 7 + 3);
  const px = (x, y, w, h, s) => { g.fillStyle = s; g.fillRect(x, y, w, h); };
  const speck = (a, amt) => { for (let y = 0; y < n; y += 2) for (let x = 0; x < n; x += 2) px(x, y, 2, 2, `rgba(${a},${r() * amt})`); };
  draw(px, speck, r);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.NearestFilter; t.anisotropy = 8;
  return t;
}
const TILES = {
  floor: () => tex((p, s) => { p(0, 0, 32, 32, '#d9c7a4'); p(0, 0, 16, 16, '#cdb88f'); p(16, 16, 16, 16, '#cdb88f'); s('90,60,30', 0.14); for (const i of [0, 16]) { p(i, 0, 1, 32, '#b39c74'); p(0, i, 32, 1, '#b39c74'); } }),
  plaster: () => tex((p, s, r) => { p(0, 0, 32, 32, '#f0e4cf'); s('150,110,70', 0.13); for (let i = 0; i < 4; i++) p(Math.floor(r() * 14) * 2, Math.floor(r() * 15) * 2, 4, 2, '#dccaa9'); p(0, 30, 32, 2, '#d8c6a4'); }),
  glaze: () => tex((p, s) => { p(0, 0, 32, 32, '#1d8580'); for (const [x, y] of [[0, 0], [16, 16]]) p(x, y, 16, 16, '#27a098'); for (const x of [0, 16]) for (const y of [0, 16]) { p(x + 6, y + 4, 4, 8, '#e9d9b4'); p(x + 4, y + 6, 8, 4, '#e9d9b4'); p(x, y, 16, 1, '#11605d'); p(x, y, 1, 16, '#11605d'); } s('0,40,40', 0.12); }),
  wood: () => tex((p, s) => { p(0, 0, 32, 32, '#9a6a3f'); for (let y = 0; y < 32; y += 8) { p(0, y, 32, 1, '#6b4526'); p(0, y + 1, 32, 1, '#b5834f'); } p(4, 0, 2, 32, '#7c5330'); p(26, 0, 2, 32, '#7c5330'); s('60,30,10', 0.15); }),
  hedge: () => tex((p, s, r) => { p(0, 0, 32, 32, '#3f8a3c'); for (let i = 0; i < 90; i++) p(Math.floor(r() * 16) * 2, Math.floor(r() * 16) * 2, 2, 2, ['#2f6d30', '#56a84b', '#74bf5c'][Math.floor(r() * 3)]); for (let i = 0; i < 4; i++) p(Math.floor(r() * 16) * 2, Math.floor(r() * 16) * 2, 2, 2, '#ff8fab'); s('0,30,0', 0.1); }),
  brick: () => tex((p, s) => { p(0, 0, 32, 32, '#8f4a33'); for (let y = 0; y < 4; y++) for (let x = -1; x < 2; x++) p(x * 16 + (y % 2) * 8 + 1, y * 8 + 1, 14, 6, (x + y) % 2 ? '#b9653f' : '#a95636'); s('40,10,0', 0.16); }),
};

export class World {
  constructor(canvas) {
    this.canvas = canvas;
    const r = this.renderer = new THREE.WebGLRenderer({ canvas, antialias: devicePixelRatio <= 1, /* costs a fifth of each frame, and small pixels hide the edges anyway */ powerPreference: 'high-performance' });
    r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFShadowMap; r.autoClear = false; r.toneMapping = THREE.ACESFilmicToneMapping; r.toneMappingExposure = 1.12;
    this.scene = new THREE.Scene(); this.scene.fog = new THREE.Fog('#e9b98a', 45, 120);
    this.camera = new THREE.PerspectiveCamera(75, 1, 0.05, 260); this.camera.rotation.order = 'YXZ';
    this.hand = new THREE.Scene(); this.handCam = new THREE.PerspectiveCamera(55, 1, 0.01, 10);
    const sun = this.sun = new THREE.DirectionalLight('#ffd9a8', 3.1); sun.position.set(SIZE / 2 + 26, 34, SIZE / 2 + 18); sun.target.position.set(SIZE / 2, 0, SIZE / 2);
    sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); const sc = sun.shadow.camera; sc.left = sc.bottom = -33; sc.right = sc.top = 33; sc.far = 100; sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.03;
    this.scene.add(sun, sun.target, new THREE.HemisphereLight('#bfe3e6', '#b58a5a', 1.7));
    const l2 = new THREE.DirectionalLight('#ffe2bd', 2.4); l2.position.set(1, 2, 1.5); this.hand.add(l2, new THREE.HemisphereLight('#d5eef0', '#a87a50', 1.9));
    this.flash = new THREE.PointLight('#ffb45c', 0, 9, 1.6); this.scene.add(this.flash);
    this.sky();
    this.mats = {}; for (const k in TILES) this.mats[k] = new THREE.MeshLambertMaterial({ map: TILES[k](), vertexColors: true });
    this.ground = new THREE.Group(); this.scene.add(this.ground);
    this.pots = new Map(); this.spare = [];
    this.bits = []; this.dummy = new THREE.Object3D();
    this.bitMesh = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshLambertMaterial(), 700); this.bitMesh.frustumCulled = false; this.bitMesh.count = 0; this.bitMesh.castShadow = true;
    this.bitMesh.setColorAt(0, C('#fff')); this.scene.add(this.bitMesh);
    this.spineMesh = new THREE.InstancedMesh(boxes([[0, 0, 0, 0.09, 0.09, 0.7, '#f3ffd0'], [0, 0, 0.3, 0.16, 0.16, 0.16, '#ff5a7a']]), new THREE.MeshBasicMaterial({ vertexColors: true }), 40); this.spineMesh.frustumCulled = false; this.spineMesh.count = 0;
    this.scene.add(this.spineMesh);
    this.trails = [...Array(24)].map(() => { const m = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshBasicMaterial({ color: '#ffe3a6', transparent: true, depthWrite: false })); m.visible = false; m.life = 0; this.scene.add(m); return m; });
    this.rings = [...Array(5)].map(() => { const m = new THREE.Mesh(new THREE.RingGeometry(0.86, 1, 4, 1), new THREE.MeshBasicMaterial({ color: '#ffb36b', transparent: true, side: THREE.DoubleSide, depthWrite: false })); m.rotation.x = -Math.PI / 2; m.visible = false; m.life = 0; this.scene.add(m); return m; });
    // The pro lining up a shot: a ring that closes on the pot, and touches it when they fire.
    this.aims = [...Array(5)].map(() => { const m = new THREE.Mesh(new THREE.RingGeometry(0.88, 1, 40), new THREE.MeshBasicMaterial({ color: '#6fd0ff', transparent: true, depthTest: false, depthWrite: false, toneMapped: false, fog: false })); m.renderOrder = 5; m.visible = false; this.scene.add(m); return m; });
    const gl = r.getContext(), info = gl.getExtension('WEBGL_debug_renderer_info'), chip = String(info ? gl.getParameter(info.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER));
    this.level = /Intel|UHD|Iris|Mali|Adreno/i.test(chip) ? 2 : 1; // laptop and phone graphics start lower
    this.slow = 0; this.shown = 0; this.smooth = 0; this.failed = [0, 0, 0, 0, 0]; this.tools(); this.time = 0; this.shake = 0; this.kick = 0; this.sway = [0, 0]; this.look = null;
    this.calm = matchMedia('(prefers-reduced-motion: reduce)');
    this.resize();
  }

  sky() {
    const c = document.createElement('canvas'); c.width = 4; c.height = 256; const g = c.getContext('2d'), l = g.createLinearGradient(0, 0, 0, 256);
    for (const [s, k] of [[0, '#0d3a42'], [0.26, '#1c5f66'], [0.4, '#7fa99a'], [0.47, '#f0c08c'], [0.5, '#ffb072'], [0.53, '#e9b98a'], [1, '#c99a6b']]) l.addColorStop(s, k);
    g.fillStyle = l; g.fillRect(0, 0, 4, 256); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
    const s = new THREE.Mesh(new THREE.SphereGeometry(220, 24, 24), new THREE.MeshBasicMaterial({ map: t, side: THREE.BackSide, fog: false, depthWrite: false, toneMapped: false })); s.position.set(SIZE / 2, 0, SIZE / 2); this.scene.add(s);
    // The town past the walls.
    const r = rng(41), list = [], mid = SIZE / 2;
    for (let i = 0; i < 80; i++) {
      const a = r() * 6.283, d = 32 + r() * 34, x = mid + Math.cos(a) * d * 1.1, z = mid + Math.sin(a) * d * 1.1;
      if (x > -4 && x < SIZE + 4 && z > -4 && z < SIZE + 4) continue;
      if (r() < 0.55) { const h = 7 + r() * 9; list.push([x, h * 0.45, z, 2.4, h, 2.4, '#2f6b45'], [x, h * 1.0, z, 1.4, h * 0.35, 1.4, '#3b7f50']); } else { const h = 5 + r() * 9, w = 4 + r() * 6; list.push([x, h / 2, z, w, h, w, r() < 0.5 ? '#ead8b8' : '#dcae82'], [x, h + 0.3, z, w + 0.6, 0.6, w + 0.6, '#b8593a']); }
    }
    list.push([mid, -0.6, mid, 260, 0.5, 260, '#c9a777']);
    this.scene.add(new THREE.Mesh(boxes(list), new THREE.MeshLambertMaterial({ vertexColors: true })));
  }

  setMap(map) {
    if (this.map?.seed === map.seed) return;
    this.map = map;
    for (const m of this.ground.children) m.geometry.dispose(); this.ground.clear();
    const out = {}; const r = rng(map.seed);
    const quad = (mat, p, n, uv, shade) => { const o = (out[mat] ||= { p: [], n: [], u: [], c: [], i: [] }), i = o.p.length / 3; for (let k = 0; k < 4; k++) { o.p.push(...p[k]); o.n.push(...n); o.u.push(...uv[k]); o.c.push(shade[k], shade[k], shade[k]); } if (shade[0] + shade[2] < shade[1] + shade[3]) o.i.push(i + 1, i + 2, i + 3, i + 1, i + 3, i); else o.i.push(i, i + 1, i + 2, i, i + 2, i + 3); };
    const H = (x, z) => heightAt(map, x, z);
    for (let z = 0; z < SIZE; z++) for (let x = 0; x < SIZE; x++) {
      const h = H(x, z), m = map.m[z * SIZE + x], top = h === 0 ? 'floor' : ['floor', 'plaster', 'glaze', 'hedge', 'brick'][m], side = ['floor', 'plaster', 'glaze', 'wood', 'brick'][m];
      const t = 0.94 + r() * 0.1, ao = (a, b) => t - 0.16 * ((H(x + a, z) > h) + (H(x, z + b) > h) + (H(x + a, z + b) > h && H(x + a, z) <= h && H(x, z + b) <= h));
      quad(top, [[x, h, z + 1], [x + 1, h, z + 1], [x + 1, h, z], [x, h, z]], [0, 1, 0], [[x / 2, -z / 2 - 0.5], [x / 2 + 0.5, -z / 2 - 0.5], [x / 2 + 0.5, -z / 2], [x / 2, -z / 2]], [ao(-1, 1), ao(1, 1), ao(1, -1), ao(-1, -1)]);
      for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const nx = x + dx, nz = z + dz; if (nx < 0 || nz < 0 || nx >= SIZE || nz >= SIZE) continue;
        for (let y = H(nx, nz); y < h; y++) {
          const cx = x + 0.5 + dx * 0.5, cz = z + 0.5 + dz * 0.5, ux = dz * 0.5, uz = -dx * 0.5, lo = y === H(nx, nz) ? 0.7 : 0.97;
          quad(side, [[cx - ux, y, cz - uz], [cx + ux, y, cz + uz], [cx + ux, y + 1, cz + uz], [cx - ux, y + 1, cz - uz]], [dx, 0, dz], [[0, 0], [1, 0], [1, 1], [0, 1]], [lo * t, lo * t, t, t]);
        }
      }
    }
    for (const k in out) {
      const o = out[k], g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(o.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(o.n, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(o.u, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(o.c, 3)); g.setIndex(o.i);
      const m = new THREE.Mesh(g, this.mats[k]); m.castShadow = k !== 'floor'; m.receiveShadow = true; this.ground.add(m);
    }
  }

  tools() {
    const w = col.wood, i = col.iron, l = col.ironLite, hand = [0.02, -0.12, 0.12, 0.13, 0.13, 0.16, '#e2a679'], cuff = [0.03, -0.17, 0.27, 0.17, 0.17, 0.2, col.glaze];
    const rake = [[0, 0, 0, 0.09, 0.1, 0.62, w], [0, -0.09, 0.1, 0.07, 0.14, 0.09, '#7c5330'], [0, 0.07, -0.02, 0.05, 0.05, 0.3, i], [0, 0.01, -0.36, 0.3, 0.05, 0.05, i]];
    for (let k = -2; k <= 2; k++) rake.push([k * 0.065, 0.01, -0.45, 0.025, 0.035, 0.16, l]);
    const spade = [[0, 0, 0.02, 0.1, 0.1, 0.46, w], [0, 0, -0.27, 0.12, 0.08, 0.14, i], [0, 0.02, -0.44, 0.26, 0.045, 0.26, l], [0, 0.02, -0.6, 0.16, 0.045, 0.08, l], [0, -0.09, 0.12, 0.08, 0.13, 0.1, '#7c5330'], [0, 0.0, 0.29, 0.2, 0.06, 0.06, '#7c5330']];
    const stake = [[0, 0, -0.08, 0.065, 0.065, 0.94, '#c9b35c'], [0, 0, -0.62, 0.045, 0.045, 0.2, l], [0, 0, -0.18, 0.085, 0.085, 0.03, '#7d8f38'], [0, 0, -0.42, 0.085, 0.085, 0.03, '#7d8f38'], [0, 0, 0.12, 0.085, 0.085, 0.03, '#7d8f38'], [0, 0.1, 0.02, 0.07, 0.07, 0.24, i], [0, 0.1, -0.11, 0.09, 0.09, 0.03, col.gold]];
    this.gun = new THREE.Group(); this.gun.scale.setScalar(0.8); this.hand.add(this.gun);
    this.guns = [rake, spade, stake].map((b) => { const m = new THREE.Mesh(boxes([...b, hand, cuff]), new THREE.MeshLambertMaterial({ vertexColors: true })); m.visible = false; this.gun.add(m); return m; });
    this.spark = new THREE.Mesh(boxes([[0, 0, 0, 0.16, 0.05, 0.05, '#ffe9b0'], [0, 0, 0, 0.05, 0.16, 0.05, '#ffc45c'], [0, 0, 0, 0.09, 0.09, 0.09, '#ffffff']]), new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false })); this.spark.position.set(0, 0.02, -0.72); this.spark.visible = false; this.gun.add(this.spark);
  }

  // Keeps play smooth: fewer pixels when frames come late, more again once it has been smooth for a while.
  pace(ms) {
    if (ms > 200 || performance.now() < 2500) return; // a hidden tab or a page still loading, not a slow computer
    this.shown++; if (ms > 21) this.slow++;
    if (this.shown < 45) return;
    const late = this.slow / this.shown; this.shown = this.slow = 0; this.smooth = late < 0.03 ? this.smooth + 1 : 0;
    if (late > 0.12 && this.level < 4) { this.failed[this.level]++; this.quality(this.level + 1); }
    else if (this.smooth >= 10 && this.level > 0 && this.failed[this.level - 1] < 2) this.quality(this.level - 1);
  }

  quality(level) {
    this.level = level; this.smooth = 0;
    const n = level < 3 ? 2048 : 1024, sh = this.sun.shadow; if (sh.mapSize.x !== n) { sh.mapSize.set(n, n); sh.map?.dispose(); sh.map = null; }
    this.resize();
  }

  resize() {
    const w = this.canvas.clientWidth || innerWidth, h = this.canvas.clientHeight || innerHeight;
    this.renderer.setPixelRatio(Math.min(devicePixelRatio, [1.75, 1.25, 1, 0.75, 0.55][this.level])); this.renderer.setSize(w, h, false);
    for (const c of [this.camera, this.handCam]) { c.aspect = w / h; c.updateProjectionMatrix(); }
  }

  pot(id, type) {
    let p = this.pots.get(id);
    if (!p) {
      p = this.spare.pop() || new THREE.Mesh(undefined, new THREE.MeshLambertMaterial({ vertexColors: true, emissive: '#fff', emissiveIntensity: 0 }));
      p.geometry = shapeOf(type); p.type2 = type; p.castShadow = true; p.hit = 0; p.hop = Math.random() * 3; p.visible = true; p.rise = 0; p.wind = 0; this.scene.add(p); this.pots.set(id, p);
    }
    return p;
  }
  dropPot(id) { const p = this.pots.get(id); if (p) { this.scene.remove(p); this.pots.delete(id); this.spare.push(p); } }
  clear() { for (const id of [...this.pots.keys()]) this.dropPot(id); this.bits.length = 0; this.spineMesh.count = 0; for (const t of [...this.trails, ...this.rings, ...this.aims]) { t.life = 0; t.visible = false; } this.look = null; this.shake = this.kick = 0; }

  posePot(p, x, y, z, fx, fz, speed, dt) {
    const slow = p.type2 === 'urn' ? 5 : p.type2 === 'gold' ? 15 : 11;
    if (speed > 0.6) p.hop += dt * slow; else p.hop += (Math.ceil(p.hop / Math.PI) * Math.PI - p.hop) * Math.min(1, dt * 10);
    const j = Math.abs(Math.sin(p.hop)); p.rise = Math.min(1, p.rise + dt * (p.quick ? 7 : 2.2));
    const up = p.type2 === 'urn' ? 0.16 : 0.28, sq = 1 - (1 - j) * 0.12 * Math.min(1, speed);
    p.wind = Math.max(0, p.wind - dt); const w = p.wind > 0 ? 1 + Math.sin(p.wind * 60) * 0.05 : 1;
    p.position.set(x, y + j * up * Math.min(1, speed) - (1 - p.rise) * 1.4, z); p.rotation.set(0, Math.atan2(fx, fz), Math.sin(p.hop) * 0.09 * Math.min(1, speed));
    p.scale.set((2 - sq) * w, sq * (2 - w), (2 - sq) * w); p.hit = Math.max(0, p.hit - dt * 7); p.material.emissiveIntensity = Math.max(p.hit * 0.75, p.wind > 0 ? 0.16 + 0.14 * Math.sin(p.wind * 40) : 0);
  }

  bit(x, y, z, vx, vy, vz, s, c, life = 1.4) { if (this.bits.length > 690) this.bits.splice(0, 40); this.bits.push({ x, y, z, vx, vy, vz, s, c: C(c), life, max: life, r: Math.random() * 6 }); }
  smash(type, x, y, z, n = 1) {
    const B = POTS[type], pal = type === 'gold' ? [col.gold, '#ffe08a', col.goldDark] : type === 'cactus' ? ['#c98b52', '#e2aa70', '#4f9e57'] : type === 'urn' ? ['#c5572f', '#7b2f1a', col.glaze, '#a63a62'] : [col.clay, col.clayLite, col.leaf];
    const count = (type === 'urn' ? 64 : 26) * n;
    for (let i = 0; i < count; i++) { const a = Math.random() * 6.283, s = 1.5 + Math.random() * 4.5; this.bit(x + Math.cos(a) * B.w * 0.6, y + Math.random() * B.h, z + Math.sin(a) * B.w * 0.6, Math.cos(a) * s, 2 + Math.random() * 5.5, Math.sin(a) * s, 0.07 + Math.random() * (type === 'urn' ? 0.24 : 0.15), Math.random() < 0.18 ? col.soil : pal[i % pal.length], 1 + Math.random()); }
  }
  puff(x, y, z, c, n, s = 3) { for (let i = 0; i < n; i++) this.bit(x, y, z, (Math.random() - 0.5) * s, Math.random() * s, (Math.random() - 0.5) * s, 0.04 + Math.random() * 0.06, c, 0.5 + Math.random() * 0.4); }
  ring(x, y, z, size) { const r = this.rings.find((q) => q.life <= 0); if (r) { r.position.set(x, y + 0.06, z); r.life = 0.4; r.size = size; r.visible = true; } }

  trail(a, b, thick = 0.018, colour = '#ffe3a6') {
    const t = this.trails.find((q) => q.life <= 0); if (!t) return;
    const A = new THREE.Vector3(...a), B = new THREE.Vector3(b[0], b[1], b[2]), d = A.distanceTo(B); if (d < 1) return;
    t.position.copy(A).lerp(B, 0.5); t.lookAt(B); t.scale.set(thick, thick, d); t.material.color.set(colour); t.life = t.max = 0.09; t.visible = true;
  }
  muzzle() { this.camera.updateMatrixWorld(); return this.camera.localToWorld(new THREE.Vector3(0.17, -0.16, -0.75)).toArray(); }

  fired(e) {
    this.kick = [0.55, 1.5, 1.3][e.tool]; this.shake = Math.max(this.shake, [0.05, 0.22, 0.2][e.tool]); this.flash.intensity = 26; this.spark.visible = true; this.spark.rotation.z = Math.random() * 3; this.spark.scale.setScalar([0.8, 1.7, 1.2][e.tool]);
    const from = this.muzzle(); this.flash.position.set(...from);
    for (const end of e.ends) { this.trail(from, end, e.tool === 2 ? 0.05 : 0.016); if (end[4]) this.puff(end[0], end[1], end[2], '#e8d6b0', e.tool === 1 ? 1 : 3); }
  }

  // The pro was faster: their shot comes in over your shoulder.
  taken(e) { this.trail([STAND.x + (e.x < STAND.x ? 5 : -5), STAND.y + 3, STAND.z - 1], [e.x, e.y + 0.5, e.z], 0.07, '#6fd0ff'); this.smash(e.type, e.x, e.y, e.z, 0.5); this.puff(e.x, e.y + 0.5, e.z, '#6fd0ff', 10, 4); }

  // Draws one frame of a run, part way between two steps.
  frame(sim, prev, a, dt, look) {
    const L = (p, q) => p + (q - p) * a, cam = this.camera, seen = new Set();
    for (const p of sim.pots) {
      seen.add(p.id); const m = this.pot(p.id, p.type), o = prev.get(p.id) || p; m.quick = !!p.due; // against a pro there is no time to wait for it
      this.posePot(m, L(o.x, p.x), L(o.y, p.y), L(o.z, p.z), p.fx, p.fz, p.wake > 0 ? 0 : p.peek ? 1.5 : Math.hypot(p.vx, p.vz), dt);
    }
    for (const id of [...this.pots.keys()]) if (!seen.has(id)) this.dropPot(id);
    const d = this.dummy; let n = 0;
    for (const s of sim.spines.slice(0, 40)) {
      const back = (1 - a) / 60; d.position.set(s.x - s.vx * back, s.y - s.vy * back, s.z - s.vz * back);
      d.lookAt(d.position.x + s.vx, d.position.y + s.vy, d.position.z + s.vz); d.scale.setScalar(1); d.updateMatrix(); this.spineMesh.setMatrixAt(n++, d.matrix);
    }
    d.rotation.set(0, 0, 0); this.spineMesh.count = n; this.spineMesh.instanceMatrix.needsUpdate = true;
    const still = this.calm.matches ? 0 : 1, shake = this.shake * 0.05 * still, jolt = () => (Math.random() - 0.5) * shake;
    const ease = (v, to, rate) => v + (to - v) * (1 - Math.exp(-dt * rate)), limit = (v) => Math.max(-1, Math.min(1, v));
    if (this.look) for (const [k, v] of [[0, look.yaw], [1, look.pitch]]) this.sway[k] = ease(this.sway[k], limit((v - this.look[k]) / dt * 0.12), 12);
    this.look = [look.yaw, look.pitch];
    cam.position.set(STAND.x, STAND.y + EYE + Math.sin(this.time * 1.4) * 0.012 * still, STAND.z);
    cam.rotation.set(look.pitch + this.kick * 0.012 * still + jolt(), look.yaw + jolt(), jolt());
    if (cam.fov !== 62) { cam.fov = 62; cam.updateProjectionMatrix(); }
    const due = sim.pots.filter((p) => p.due && p.hp > 0);
    this.aims.forEach((m, i) => {
      const p = due[i]; m.visible = !!p; if (!p) return;
      const left = Math.max(0, Math.min(1, (p.due - sim.tick - a) / p.lead)), far = Math.max(1, Math.hypot(p.x - STAND.x, p.z - STAND.z) / 12);
      m.position.set(p.x, p.y + 0.6, p.z); m.quaternion.copy(cam.quaternion); m.scale.setScalar((0.5 + left * 1.3) * far); m.material.opacity = Math.min(1, (1 - left) * 6);
    });
    const g = this.gun, change = Math.max(0, 1 - sim.stageTick / BREAK); // the new tool comes up from below
    g.position.set(0.24 + this.sway[0] * 0.035, -0.2 - this.sway[1] * 0.025 - change * 0.5, -0.72 + this.kick * 0.055);
    g.rotation.set(this.kick * 0.09 - change * 0.6, 0.04 + this.sway[0] * 0.07, change * 0.4);
    this.guns.forEach((m, i) => { m.visible = i === sim.stage; }); g.visible = true;
    this.draw(dt, true);
  }

  draw(dt, hand) {
    this.time += dt; this.shake = Math.max(0, this.shake - dt * 1.6); this.kick *= Math.exp(-dt * 13); this.flash.intensity *= Math.exp(-dt * 32); if (this.flash.intensity < 6) this.spark.visible = false;
    const d = this.dummy; let n = 0;
    for (const b of this.bits) {
      b.life -= dt; b.vy -= 17 * dt; b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt;
      const f = this.map ? heightAt(this.map, Math.floor(b.x), Math.floor(b.z)) : 0;
      if (b.y < f + b.s / 2 && b.y > f - 0.7) { b.y = f + b.s / 2; b.vy *= -0.32; b.vx *= 0.6; b.vz *= 0.6; }
    }
    this.bits = this.bits.filter((b) => b.life > 0);
    for (const b of this.bits) { d.position.set(b.x, b.y, b.z); d.rotation.set(b.r + b.x * 2, b.r, b.z * 2); d.scale.setScalar(b.s * Math.min(1, b.life * 3)); d.updateMatrix(); this.bitMesh.setMatrixAt(n, d.matrix); this.bitMesh.setColorAt(n++, b.c); }
    d.rotation.set(0, 0, 0); this.bitMesh.count = n; this.bitMesh.instanceMatrix.needsUpdate = true; this.bitMesh.instanceColor.needsUpdate = true;
    for (const t of this.trails) if (t.life > 0) { t.life -= dt; t.material.opacity = Math.max(0, t.life / t.max) * 0.8; t.visible = t.life > 0; }
    for (const r of this.rings) if (r.life > 0) { r.life -= dt; r.scale.setScalar(r.size * (1 - r.life / 0.4) + 0.2); r.material.opacity = Math.max(0, r.life / 0.4); r.visible = r.life > 0; }
    const R = this.renderer; R.clear(); R.render(this.scene, this.camera);
    if (hand) { R.clearDepth(); R.render(this.hand, this.handCam); }
  }
}
