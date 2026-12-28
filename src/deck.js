// Bộ bài 3D: tráo (chia đôi rồi xen kẽ, xoay vòng, cắt bài), xoè quạt cho người xem chọn, đặt ba lá và lật.
// Toạ độ thế giới: x, y là pixel ảnh; z hướng về người xem (z = 0 nằm trên mặt phẳng ảnh).

import { CARDS } from './tarot.js';
import { cellUV, CELL_BACK, CELL_GLOW, CELL_SHADOW } from './card-art.js';
import { ease, lerp, randomInt, shuffled } from './tween.js';

export const CAM = { f: 2400, cx: 836, cy: 470 };
export const CARD = { w: 116, h: 201 };
export const FLOATS_PER_VERTEX = 12;
const LIGHT = normalize([-0.45, -0.55, 0.7]);
const HALF = normalize([LIGHT[0], LIGHT[1], LIGHT[2] + 1]);

function normalize(v) {
  const l = Math.hypot(...v);
  return v.map((x) => x / l);
}

export function project(x, y, z) {
  const s = CAM.f / (CAM.f - Math.min(z, CAM.f * 0.6));
  return [CAM.cx + (x - CAM.cx) * s, CAM.cy + (y - CAM.cy) * s, s];
}

// R = Rz · Ry · Rx (xoay quanh x trước).
function rotation(rx, ry, rz) {
  const cx = Math.cos(rx), sx = Math.sin(rx), cy = Math.cos(ry), sy = Math.sin(ry), cz = Math.cos(rz), sz = Math.sin(rz);
  return [cz * cy, cz * sy * sx - sz * cx, cz * sy * cx + sz * sx, sz * cy, sz * sy * sx + cz * cx, sz * sy * cx - cz * sx, -sy, cy * sx, cy * cx];
}

const all = (list) => Promise.all(list);

export class Deck {
  constructor(timeline, particles) {
    this.tl = timeline;
    this.fx = particles;
    this.cards = [];
    this.order = [];
    this.picked = [];
    this.hover = null;
    this.mode = 'hidden'; // hidden | shuffling | fan | pick | placing | reading
    this.session = 0;
    this.quads = new Map();
    this.buf = new Float32Array(22 * 3 * 6 * FLOATS_PER_VERTEX);
    this.view = null;
  }

  newDeck() {
    const ids = shuffled([...CARDS.keys()]);
    this.cards = ids.map((cid, i) => ({ i, cid, x: 0, y: 0, z: 0, rx: 0, ry: 0, rz: 0, s: 1, a: 0, glow: 0, lift: 0, sheen: 0 }));
    this.order = [...this.cards];
    this.picked = [];
    this.hover = null;
  }

  stackPose(k, b) {
    return { x: b.x + k * 0.12, y: b.y - k * 0.7, z: b.z + k * 0.9, rx: b.rx ?? 0.12, ry: 0, rz: (b.rz ?? 0) + Math.sin(k * 12.9898) * 0.012, s: b.s ?? 1 };
  }

  // Điểm nhân vật nên nhìn theo: tâm bộ bài khi tráo, lá đang được trỏ khi chọn.
  focus() {
    if (this.mode === 'shuffling' || this.mode === 'fan' || this.mode === 'placing') {
      const vis = this.cards.filter((c) => c.a > 0.3);
      if (!vis.length) return null;
      const m = vis.reduce((acc, c) => [acc[0] + c.x, acc[1] + c.y, acc[2] + c.z], [0, 0, 0]).map((v) => v / vis.length);
      return project(m[0], m[1], m[2]);
    }
    if (this.mode === 'pick' && this.hover) return project(this.hover.x, this.hover.y, this.hover.z);
    return null;
  }

  begin() {
    this.tl.clear();
    return ++this.session;
  }

  async shuffle(view) {
    const id = this.begin();
    const alive = () => id === this.session;
    this.view = view;
    this.newDeck();
    this.mode = 'shuffling';
    const C = { x: view.cx, y: view.deckY, z: 170, rx: 0.12, s: view.cardScale };
    const T = { x: view.cx + 30, y: view.tableY, z: 300, rx: 1.2, s: view.cardScale };
    this.order.forEach((c, k) => Object.assign(c, this.stackPose(k, T), { a: 0 }));
    await all(this.order.map((c, k) => this.tl.tween(c, { a: 1 }, 0.45, { delay: k * 0.012 })));
    if (!alive()) return false;
    this.fx.burst(T.x, T.y, T.z, 28);
    await all(this.order.map((c, k) => this.tl.tween(c, this.stackPose(k, C), 0.9, { delay: k * 0.016, arc: 50 })));
    for (let r = 0; r < 2 && alive(); r++) await this.riffle(C, alive);
    if (alive()) await this.orbit(C, alive);
    if (alive()) await this.cut(C, alive);
    return alive();
  }

  // Chia đôi bộ bài sang hai bên rồi để từng lá bay cung về giữa, xen kẽ ngẫu nhiên.
  async riffle(C, alive) {
    const half = (this.order.length >> 1) + randomInt(5) - 2;
    const L = this.order.slice(0, half);
    const R = this.order.slice(half);
    const off = 150 * (this.view?.spreadScale ?? 1);
    const side = (list, s) => list.map((c, k) => this.tl.tween(c, this.stackPose(k, { ...C, x: C.x + s * off, y: C.y + 8, rz: -s * 0.2 }), 0.42, { arc: 22, delay: k * 0.006 }));
    await all([...side(L, -1), ...side(R, 1)]);
    if (!alive()) return;
    const merged = [];
    let i = 0;
    let j = 0;
    while (i < L.length || j < R.length) {
      const takeL = j >= R.length || (i < L.length && randomInt(2) === 0);
      merged.push(takeL ? L[i++] : R[j++]);
    }
    await all(
      merged.map((c, k) =>
        this.tl.tween(c, this.stackPose(k, C), 0.34, { delay: k * 0.034, arc: 55 + (k % 3) * 12, easing: ease.out }).then(() => this.fx.sparkle(c.x, c.y, c.z, 2)),
      ),
    );
    this.order = merged;
    await this.tl.wait(0.1);
  }

  // Bài bay thành vòng quanh bộ bài như được phép thuật nâng lên, rồi hạ về theo thứ tự mới.
  async orbit(C, alive) {
    const n = this.order.length;
    const sc = this.view?.spreadScale ?? 1;
    const ring = (k, phase) => {
      const a = phase + (k / n) * Math.PI * 2;
      return { x: C.x + Math.cos(a) * 240 * sc, y: C.y - 40 + Math.sin(a) * 58, z: C.z + 70 + Math.sin(a) * 120, rx: 0.1, ry: Math.cos(a) * 0.55, rz: -Math.cos(a) * 0.12, s: C.s };
    };
    await all(this.order.map((c, k) => this.tl.tween(c, ring(k, 0), 0.55, { delay: k * 0.012, easing: ease.out })));
    if (!alive()) return;
    const final = shuffled(this.order);
    await this.tl.run(
      1.5,
      (e) => {
        const phase = e * Math.PI * 2.4;
        this.order.forEach((c, k) => {
          Object.assign(c, ring(k, phase));
          if (Math.random() < 0.06) this.fx.sparkle(c.x, c.y, c.z, 1, Math.random() < 0.5 ? 'gold' : 'violet');
        });
      },
      { easing: ease.inOut },
    );
    if (!alive()) return;
    await all(final.map((c, k) => this.tl.tween(c, this.stackPose(k, C), 0.5, { delay: k * 0.015 })));
    this.order = final;
  }

  async cut(C, alive) {
    const k0 = 8 + randomInt(7);
    const bottom = this.order.slice(0, k0);
    const top = this.order.slice(k0);
    const sc = this.view?.spreadScale ?? 1;
    await all(top.map((c, k) => this.tl.tween(c, this.stackPose(k, { ...C, x: C.x + 120 * sc, y: C.y - 70, z: C.z + 30, rz: -0.1 }), 0.4)));
    if (!alive()) return;
    await all(bottom.map((c, k) => this.tl.tween(c, this.stackPose(top.length + k, C), 0.4, { arc: 30 })));
    await all(top.map((c, k) => this.tl.tween(c, this.stackPose(k, C), 0.4)));
    this.order = [...top, ...bottom];
  }

  fanPose(k, n, v) {
    const a = lerp(-v.spread, v.spread, n === 1 ? 0.5 : k / (n - 1));
    return { x: v.cx + Math.sin(a) * v.fanR, y: v.fanY + (1 - Math.cos(a)) * v.fanR * 0.9, z: 180 + k * 0.8, rx: 0.08, ry: 0, rz: a * 0.9, s: v.cardScale };
  }

  async fan(view) {
    const id = this.session;
    this.view = view;
    this.mode = 'fan';
    const n = this.order.length;
    await all(this.order.map((c, k) => this.tl.tween(c, this.fanPose(k, n, view), 0.75, { delay: k * 0.02, easing: ease.out })));
    if (id === this.session) this.mode = 'pick';
  }

  // Sắp lại khi khung nhìn đổi cỡ (xoay máy, kéo cửa sổ).
  relayout(view) {
    this.view = view;
    if (this.mode === 'pick') {
      const rest = this.order.filter((c) => !this.picked.includes(c));
      rest.forEach((c) => Object.assign(c, this.fanPose(this.order.indexOf(c), this.order.length, view)));
    }
    this.picked.forEach((c, k) => {
      const ry = c.ry;
      Object.assign(c, this.slotPose(k, view), { ry });
    });
  }

  slotPose(k, v) {
    return { x: v.slotX[k], y: v.slotY, z: 240, rx: 0.05, ry: 0, rz: 0, s: v.slotScale };
  }

  setHover(card) {
    if (card === this.hover) return;
    if (this.hover) this.tl.tween(this.hover, { lift: 0 }, 0.18, { easing: ease.out });
    this.hover = card;
    if (card) {
      this.tl.tween(card, { lift: 1 }, 0.18, { easing: ease.out });
      this.fx.sparkle(card.x, card.y - 60, card.z + 40, 3);
    }
  }

  async pick(card, view) {
    if (this.mode !== 'pick' || !card || this.picked.includes(card)) return false;
    const id = this.session;
    const k = this.picked.length;
    this.picked.push(card);
    if (this.hover === card) this.hover = null;
    card.lift = 0;
    this.fx.sparkle(card.x, card.y, card.z, 10);
    const move = this.tl.tween(card, this.slotPose(k, view), 0.7, { arc: 70 });
    if (this.picked.length < 3) {
      await move;
      return true;
    }
    this.mode = 'placing';
    await move;
    if (id !== this.session) return true;
    const rest = this.order.filter((c) => !this.picked.includes(c));
    await all(rest.map((c, k2) => this.tl.tween(c, { ...this.stackPose(k2, { x: view.cx, y: view.tableY + 30, z: 280, rx: 1.25, s: view.cardScale }), a: 0 }, 0.6, { delay: k2 * 0.015 })));
    if (id === this.session) this.mode = 'reading';
    return true;
  }

  async reveal(k) {
    const c = this.picked[k];
    if (!c) return;
    this.fx.burst(c.x, c.y, c.z + 20, 36);
    c.glow = 1;
    await Promise.all([this.tl.tween(c, { ry: Math.PI }, 0.8, { arc: 26 }), this.tl.tween(c, { glow: 0 }, 1.4, { easing: ease.out })]);
  }

  async hide() {
    this.begin();
    const list = this.cards.filter((c) => c.a > 0);
    await all(list.map((c) => this.tl.tween(c, { a: 0, y: c.y + 40 }, 0.45)));
    this.cards = [];
    this.order = [];
    this.picked = [];
    this.hover = null;
    this.mode = 'hidden';
  }

  // Lá trên cùng nằm dưới điểm (px ảnh), chỉ xét các lá còn trong quạt.
  hitTest(x, y) {
    let best = null;
    for (const c of this.order) {
      if (this.picked.includes(c) || c.a < 0.5) continue;
      const q = this.quads.get(c);
      if (!q || !inQuad(q, x, y)) continue;
      if (!best || c.z > best.z) best = c;
    }
    return best;
  }

  // Một trong ba lá đã đặt có nằm dưới điểm không (để mở lại bảng kết quả).
  hitPicked(x, y) {
    return this.picked.find((c) => {
      const q = this.quads.get(c);
      return q && inQuad(q, x, y);
    }) ?? null;
  }

  // Dựng đỉnh: bóng đổ trước, rồi quầng sáng và mặt thẻ theo thứ tự xa → gần.
  geometry(imageToClip) {
    const list = this.cards.filter((c) => c.a > 0.002).sort((a, b) => a.z + a.lift * 30 - (b.z + b.lift * 30));
    const o = this.buf;
    let n = 0;
    const vert = (p, u, v, r, g, b, a, sheen, mode) => {
      const [nx, ny] = imageToClip(p[0], p[1]);
      const w = 1 / p[2];
      o[n++] = nx * w; o[n++] = ny * w; o[n++] = 0; o[n++] = w;
      o[n++] = u; o[n++] = v;
      o[n++] = r; o[n++] = g; o[n++] = b; o[n++] = a;
      o[n++] = sheen; o[n++] = mode;
    };
    const quad = (P, uv, tint, sheen, mode) => {
      const [r, g, b, a] = tint;
      const idx = [0, 1, 2, 0, 2, 3];
      for (const i of idx) vert(P[i], uv[i][0], uv[i][1], r, g, b, a, sheen, mode);
    };
    const corners = (c, scale, dx = 0, dy = 0, dz = 0) => {
      const R = rotation(c.rx, c.ry, c.rz);
      const hw = (CARD.w / 2) * c.s * scale;
      const hh = (CARD.h / 2) * c.s * scale;
      const lx = Math.sin(c.rz) * c.lift * 24;
      const ly = -Math.cos(c.rz) * c.lift * 24;
      return [[-hw, -hh], [hw, -hh], [hw, hh], [-hw, hh]].map(([x, y]) => project(c.x + lx + dx + R[0] * x + R[1] * y, c.y + ly + dy + R[3] * x + R[4] * y, c.z + c.lift * 30 + dz + R[6] * x + R[7] * y));
    };
    const uvOf = (cell, mirror) => {
      const [u0, v0, u1, v1] = cellUV(cell);
      return mirror ? [[u1, v0], [u0, v0], [u0, v1], [u1, v1]] : [[u0, v0], [u1, v0], [u1, v1], [u0, v1]];
    };
    for (const c of list) quad(corners(c, 1.03, 12, 20, -25), uvOf(CELL_SHADOW, false), [0, 0, 0, 0.45 * c.a], 0, 0);
    this.quads.clear();
    for (const c of list) {
      const glow = Math.max(c.glow, c.lift * 0.8);
      if (glow > 0.01) quad(corners(c, 1.12), uvOf(CELL_GLOW, false), [1, 0.85, 0.55, glow * c.a], 0, 1);
      const P = corners(c, 1);
      this.quads.set(c, P.map((p) => [p[0], p[1]]));
      const cross = (P[1][0] - P[0][0]) * (P[3][1] - P[0][1]) - (P[1][1] - P[0][1]) * (P[3][0] - P[0][0]);
      const back = cross > 0;
      const R = rotation(c.rx, c.ry, c.rz);
      const nrm = back ? [R[2], R[5], R[8]] : [-R[2], -R[5], -R[8]];
      const diff = 0.74 + 0.36 * Math.max(0, nrm[0] * LIGHT[0] + nrm[1] * LIGHT[1] + nrm[2] * LIGHT[2]);
      const spec = Math.max(0, nrm[0] * HALF[0] + nrm[1] * HALF[1] + nrm[2] * HALF[2]) ** 18 * 0.55 + c.sheen + c.glow * 0.3;
      quad(P, back ? uvOf(CELL_BACK, false) : uvOf(c.cid + 1, true), [diff, diff * 0.97, diff * 0.95, c.a], spec, 0);
    }
    return { data: o, count: n / FLOATS_PER_VERTEX };
  }
}

function inQuad(q, x, y) {
  let sign = 0;
  for (let i = 0; i < 4; i++) {
    const [ax, ay] = q[i];
    const [bx, by] = q[(i + 1) % 4];
    const c = (bx - ax) * (y - ay) - (by - ay) * (x - ax);
    if (c !== 0) {
      if (sign === 0) sign = Math.sign(c);
      else if (Math.sign(c) !== sign) return false;
    }
  }
  return true;
}
