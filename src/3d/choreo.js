// Vũ đạo bằng tay: trải bài và xoa trộn bằng hai lòng bàn tay, vun lại, miết thành dải cung,
// kéo lá được chọn lên trước, lật bài, đưa tay chỉ vào lá đang đọc.
// Bàn tay được điều khiển bằng mục tiêu IK (vị trí cổ tay, hướng ngón, hướng lòng bàn tay, dáng ngón);
// lá bài đi theo lòng bàn tay khi bị đẩy.

import * as THREE from 'three';
import { ease, lerp, shuffled } from '../tween.js';
import { SEAT, TABLE } from './scene.js';
import { CARD3D, cardQuat } from './cards3d.js';

const Y = TABLE.y;
const V = (x, y, z) => new THREE.Vector3(x, y, z);
const PALM_FWD = 0.055; // cổ tay → giữa lòng bàn tay
const PALM_DOWN = 0.03; // trục bàn tay → mặt lòng bàn tay
const LAYER = 0.0006;

export const REST = {
  left: { pos: V(0.2, Y + 0.032, -0.5), dir: V(-0.45, 0, 1).normalize(), normal: V(0, -1, 0), pose: { relaxed: 1 } },
  right: { pos: V(-0.2, Y + 0.032, -0.5), dir: V(0.45, 0, 1).normalize(), normal: V(0, -1, 0), pose: { relaxed: 1 } },
};

// Dải bài cong quanh người đọc; góc dương lệch về phía tay trái cô ấy (+x).
export const ARC = { cx: 0, cz: SEAT.z + 0.08, r: 0.44, a0: -0.5, a1: 0.5 };
// Ba vị trí trải bài, nhìn từ phía người xem: quá khứ (trái), hiện tại (giữa), tương lai (phải).
export const SLOTS = [V(-0.15, Y, -0.1), V(0, Y, -0.1), V(0.15, Y, -0.1)];
export const DECK = V(0, Y, -0.33);

export const arcPoint = (a) => V(ARC.cx + Math.sin(a) * ARC.r, Y, ARC.cz + Math.cos(a) * ARC.r);
const stackY = (layer) => Y + CARD3D.t / 2 + layer * LAYER;

export class Choreo {
  constructor({ body, cards, tl, behavior, stage }) {
    this.body = body;
    this.cards = cards;
    this.tl = tl;
    this.behavior = behavior;
    this.stage = stage;
    this.session = 0;
    this.picked = [];
    this.mode = 'idle'; // idle | shuffle | pick | placing | reading
    this.hover = null;
    for (const side of ['left', 'right']) this.copyHand(this.body.hands[side], REST[side]);
  }

  copyHand(H, T) {
    H.pos.copy(T.pos);
    H.dir.copy(T.dir);
    H.normal.copy(T.normal);
    H.pose = { ...T.pose };
  }

  begin() {
    this.tl.clear();
    return ++this.session;
  }

  // Chuyển bàn tay tới mục tiêu trong `dur` giây (nội suy vị trí, hướng và dáng ngón).
  handTo(side, target, dur, easing = ease.inOut) {
    const H = this.body.hands[side];
    let from = null;
    return this.tl.run(
      dur,
      (k) => {
        if (target.pos) H.pos.lerpVectors(from.pos, target.pos, k);
        if (target.dir) H.dir.lerpVectors(from.dir, target.dir, k).normalize();
        if (target.normal) H.normal.lerpVectors(from.normal, target.normal, k).normalize();
        if (target.pose) {
          const keys = new Set([...Object.keys(from.pose), ...Object.keys(target.pose)]);
          const p = {};
          for (const key of keys) p[key] = lerp(from.pose[key] ?? 0, target.pose[key] ?? 0, k);
          H.pose = p;
        }
      },
      { easing, begin: () => (from = { pos: H.pos.clone(), dir: H.dir.clone(), normal: H.normal.clone(), pose: { ...H.pose } }) },
    );
  }

  // Mục tiêu để lòng bàn tay áp lên mặt bàn tại điểm P, ngón hướng `dir`.
  palmOn(P, dir, pose = { flat: 1 }, lift = 0) {
    const d = dir.clone().setY(0).normalize();
    return { pos: P.clone().addScaledVector(d, -PALM_FWD).add(V(0, PALM_DOWN + CARD3D.t + lift, 0)), dir: d, normal: V(0, -1, 0), pose };
  }

  setPalm(side, P, dir, pose, lift = 0) {
    const T = this.palmOn(P, dir, pose, lift);
    const H = this.body.hands[side];
    H.pos.copy(T.pos);
    H.dir.copy(T.dir);
    H.normal.copy(T.normal);
    if (pose) H.pose = pose;
  }

  rest(dur = 0.5) {
    return Promise.all(['left', 'right'].map((s) => this.handTo(s, REST[s], dur)));
  }

  place(card, pos, yaw, faceUp = 0) {
    card.mesh.position.copy(pos);
    cardQuat(yaw, faceUp, card.mesh.quaternion);
  }

  cardTo(card, pos, yaw, dur, { delay = 0, arc = 0, faceUp = 0, easing = ease.inOut } = {}) {
    let p0 = null;
    let q0 = null;
    const q1 = cardQuat(yaw, faceUp);
    return this.tl.run(
      dur,
      (k, raw) => {
        card.mesh.position.lerpVectors(p0, pos, k);
        card.mesh.position.y += arc * Math.sin(Math.PI * raw);
        card.mesh.quaternion.slerpQuaternions(q0, q1, k);
      },
      { delay, easing, begin: () => ((p0 = card.mesh.position.clone()), (q0 = card.mesh.quaternion.clone())) },
    );
  }

  // Bộ bài nằm úp thành chồng trước mặt cô ấy.
  setup(ids) {
    this.cards.assign(ids);
    this.order = [...this.cards.cards];
    this.order.forEach((c, k) => {
      c.layer = k;
      this.cards.setGlow(c, 0);
      this.place(c, V(DECK.x, stackY(k), DECK.z), 0.02 * Math.sin(k * 7.3));
    });
    this.cards.setVisible(true);
    this.picked = [];
    this.hover = null;
  }

  // Trải bài ra và xoa trộn bằng hai lòng bàn tay theo vòng tròn ngược chiều nhau.
  async wash(alive, dur = 2.8) {
    const C = DECK.clone();
    const b = this.behavior;
    b.lookAt(C.clone().setY(Y + 0.05));
    const dirL = V(-0.25, 0, 1).normalize();
    const dirR = V(0.25, 0, 1).normalize();
    await Promise.all([
      this.handTo('left', this.palmOn(C.clone().add(V(0.06, 0, 0.01)), dirL), 0.55),
      this.handTo('right', this.palmOn(C.clone().add(V(-0.06, 0, 0.01)), dirR), 0.55),
    ]);
    if (!alive()) return;
    const st = this.order.map((c, k) => {
      const r = 0.05 + Math.random() * 0.1;
      const a = Math.random() * Math.PI * 2;
      return { c, p: new THREE.Vector2(c.mesh.position.x, c.mesh.position.z), goal: new THREE.Vector2(C.x + Math.cos(a) * r * 1.3, C.z + Math.sin(a) * r * 0.8), yaw: 0, spin: (Math.random() - 0.5) * 1.6, layer: k };
    });
    const layers = shuffled(st.map((_, k) => k));
    st.forEach((s, k) => (s.layer = layers[k]));
    let prev = null;
    let prevRaw = 0;
    await this.tl.run(
      dur,
      (_, raw) => {
        const dtl = Math.max(1e-4, (raw - prevRaw) * dur);
        prevRaw = raw;
        const ang = raw * Math.PI * 2 * 1.5;
        const pl = V(C.x + 0.06 + Math.cos(ang) * 0.075, Y, C.z + 0.01 + Math.sin(ang) * 0.06);
        const pr = V(C.x - 0.06 + Math.cos(Math.PI - ang) * 0.075, Y, C.z + 0.01 + Math.sin(Math.PI - ang) * 0.06);
        this.setPalm('left', pl, dirL.clone().applyAxisAngle(V(0, 1, 0), Math.sin(ang) * 0.25), { flat: 1 });
        this.setPalm('right', pr, dirR.clone().applyAxisAngle(V(0, 1, 0), -Math.sin(ang) * 0.25), { flat: 1 });
        const vel = prev ? [pl.clone().sub(prev[0]).divideScalar(dtl), pr.clone().sub(prev[1]).divideScalar(dtl)] : [V(0, 0, 0), V(0, 0, 0)];
        prev = [pl, pr];
        const spread = Math.min(1, raw / 0.22);
        for (const s of st) {
          if (spread < 1) s.p.lerp(s.goal, 0.12);
          [pl, pr].forEach((palm, h) => {
            const dx = s.p.x - palm.x;
            const dz = s.p.y - palm.z;
            const d = Math.hypot(dx, dz);
            if (d < 0.085) {
              const w = 1 - d / 0.085;
              s.p.x += vel[h].x * dtl * 0.7 * w;
              s.p.y += vel[h].z * dtl * 0.7 * w;
              s.yaw += (dx * vel[h].z - dz * vel[h].x) * dtl * 18 * w;
            }
          });
          s.yaw += s.spin * dtl * 0.3;
          // Giữ bài trong vùng trộn.
          const ox = s.p.x - C.x;
          const oz = s.p.y - C.z;
          const r = Math.hypot(ox / 1.3, oz / 0.85);
          if (r > 0.17) s.p.set(C.x + (ox * 0.17) / r, C.z + (oz * 0.17) / r);
          s.c.mesh.position.set(s.p.x, stackY(s.layer), s.p.y);
          cardQuat(s.yaw, 0, s.c.mesh.quaternion);
        }
      },
      { easing: ease.linear },
    );
    if (!alive()) return;
    // Vun lại thành chồng theo thứ tự mới; hai tay khép vào từ hai bên.
    this.order = shuffled(this.order);
    const sideL = { pos: V(C.x + 0.1, Y + 0.05, C.z), dir: V(0, 0, 1), normal: V(-1, 0, 0), pose: { flat: 1 } };
    const sideR = { pos: V(C.x - 0.1, Y + 0.05, C.z), dir: V(0, 0, 1), normal: V(1, 0, 0), pose: { flat: 1 } };
    await Promise.all([this.handTo('left', sideL, 0.35), this.handTo('right', sideR, 0.35)]);
    await Promise.all([
      ...this.order.map((c, k) => {
        c.layer = k;
        return this.cardTo(c, V(C.x, stackY(k), C.z), 0.03 * Math.sin(k * 3.1), 0.55, { delay: k * 0.008 });
      }),
      this.handTo('left', { ...sideL, pos: V(C.x + 0.055, Y + 0.05, C.z) }, 0.55),
      this.handTo('right', { ...sideR, pos: V(C.x - 0.055, Y + 0.05, C.z) }, 0.55),
    ]);
    // Gõ nhẹ cho thẳng chồng bài.
    await Promise.all([this.handTo('left', { pos: V(C.x + 0.045, Y + 0.05, C.z) }, 0.12), this.handTo('right', { pos: V(C.x - 0.045, Y + 0.05, C.z) }, 0.12)]);
    this.order.forEach((c, k) => cardQuat(0.004 * Math.sin(k * 5.7), 0, c.mesh.quaternion));
    await Promise.all([this.handTo('left', { pos: V(C.x + 0.07, Y + 0.05, C.z) }, 0.15), this.handTo('right', { pos: V(C.x - 0.07, Y + 0.05, C.z) }, 0.15)]);
  }

  // Một tay miết chồng bài thành dải cung: lá dưới cùng rơi lại trước, các lá trên trượt theo lòng bàn tay.
  async spread(alive) {
    const b = this.behavior;
    const start = arcPoint(ARC.a0);
    const dir0 = V(0, 0, 1);
    const left = this.handTo('left', REST.left, 0.45);
    await this.handTo('right', this.palmOn(DECK, dir0, { flat: 1 }), 0.4);
    await left;
    if (!alive()) return;
    // Kéo cả chồng tới đầu dải.
    const n = this.order.length;
    const fromDeck = DECK.clone();
    await this.tl.run(0.45, (k) => {
      const P = fromDeck.clone().lerp(start, k);
      this.setPalm('right', P, dir0, { flat: 1 });
      this.order.forEach((c, j) => this.place(c, V(P.x, stackY(j), P.z), 0));
      b.lookAt(P.clone().setY(Y + 0.03));
    });
    if (!alive()) return;
    await this.tl.run(
      1.35,
      (k) => {
        const a = lerp(ARC.a0, ARC.a1, k);
        const P = arcPoint(a);
        const dir = V(Math.sin(a) * 0.3, 0, 1).normalize();
        this.setPalm('right', P, dir, { flat: 1 });
        b.lookAt(P.clone().setY(Y + 0.03));
        this.order.forEach((c, j) => {
          const aj = lerp(ARC.a0, ARC.a1, j / (n - 1));
          c.layer = j;
          if (aj <= a) this.place(c, V(arcPoint(aj).x, stackY(j), arcPoint(aj).z), -aj);
          else this.place(c, V(P.x, stackY(j), P.z), -a);
        });
      },
      { easing: ease.inOut },
    );
    if (!alive()) return;
    b.lookAt(null);
    await this.rest(0.5);
  }

  async shuffle() {
    const id = this.begin();
    const alive = () => id === this.session;
    this.mode = 'shuffle';
    await this.wash(alive);
    if (alive()) await this.spread(alive);
    if (alive()) this.mode = 'pick';
    return alive();
  }

  setHover(card) {
    if (card === this.hover) return;
    if (this.hover && !this.picked.includes(this.hover)) {
      const h = this.hover;
      this.cards.setGlow(h, 0);
      h.mesh.position.y = stackY(h.layer);
    }
    this.hover = card;
    if (card) {
      this.cards.setGlow(card, 1);
      card.mesh.position.y = stackY(card.layer) + 0.006;
      this.behavior.lookAt(card.mesh.position.clone());
    } else this.behavior.lookAt(null);
  }

  // Kéo lá được chọn ra vị trí trải bài thứ k.
  async pick(card) {
    if (this.mode !== 'pick' || this.picked.includes(card)) return false;
    const id = this.session;
    const k = this.picked.length;
    this.picked.push(card);
    if (this.hover === card) this.hover = null;
    this.cards.setGlow(card, 0.6);
    const slot = SLOTS[k];
    const side = card.mesh.position.x + slot.x < 0 ? 'right' : 'left';
    const b = this.behavior;
    b.lookAt(card.mesh.position.clone());
    const from = card.mesh.position.clone();
    const yaw0 = new THREE.Euler().setFromQuaternion(card.mesh.quaternion, 'YXZ').y;
    const toward = slot.clone().sub(from).setY(0).normalize();
    await this.handTo(side, this.palmOn(from, toward.lengthSq() ? toward : V(0, 0, 1)), 0.45);
    if (id !== this.session) return true;
    card.layer = 40 + k;
    await this.tl.run(0.6, (e) => {
      const P = from.clone().lerp(slot, e);
      this.setPalm(side, P, toward, { flat: 1 }, 0.002);
      this.place(card, V(P.x, stackY(card.layer), P.z), lerp(yaw0, 0, e));
      b.lookAt(P);
    });
    this.cards.setGlow(card, 0);
    if (id !== this.session) return true;
    if (this.picked.length < 3) {
      b.lookAt(null);
      await this.handTo(side, REST[side], 0.45);
      return true;
    }
    // Đủ ba lá: tay kia gom phần còn lại sang góc bàn.
    this.mode = 'placing';
    const rest = this.order.filter((c) => !this.picked.includes(c));
    const pile = V(0.33, Y, -0.36);
    await Promise.all([
      this.handTo(side, REST[side], 0.45),
      ...rest.map((c, j) => {
        c.layer = j;
        return this.cardTo(c, V(pile.x, stackY(j), pile.z), 0.25, 0.6, { delay: j * 0.012 });
      }),
    ]);
    b.lookAt(null);
    if (id === this.session) this.mode = 'reading';
    return true;
  }

  // Lật lá thứ k bằng tay gần nhất: tay kẹp mép lá, lá xoay quanh trục dọc và nhấc lên rồi nằm ngửa.
  async reveal(k) {
    const card = this.picked[k];
    if (!card) return;
    const id = this.session;
    const slot = card.mesh.position.clone();
    const side = slot.x <= 0.01 ? 'right' : 'left';
    const sign = side === 'right' ? -1 : 1; // mép gần bàn tay nhấc lên trước
    const edge = slot.clone().add(V(-sign * CARD3D.w * 0.5, 0, 0));
    const b = this.behavior;
    b.lookAt(slot.clone());
    const dirIn = V(sign, 0, 0.6).normalize();
    await this.handTo(side, { ...this.palmOn(edge, dirIn, { pinch: 1 }, 0.01) }, 0.45);
    if (id !== this.session) return;
    await this.tl.run(0.7, (e, raw) => {
      const ang = sign * Math.PI * e;
      const lift = Math.sin(Math.PI * raw) * 0.045;
      const qy = new THREE.Quaternion();
      const qf = new THREE.Quaternion().setFromAxisAngle(V(0, 0, 1), ang);
      card.mesh.quaternion.copy(qy.multiply(qf));
      card.mesh.position.set(slot.x, stackY(card.layer) + lift, slot.z);
      // Bàn tay theo mép đang nhấc cho tới nửa vòng rồi buông.
      const follow = Math.min(1, e * 2);
      const edgeNow = V(-sign * Math.cos(ang) * CARD3D.w * 0.5, Math.abs(Math.sin(ang)) * CARD3D.w * 0.5, 0).add(card.mesh.position);
      if (follow < 1) this.setPalm(side, edgeNow.setY(Y), dirIn, { pinch: 1 }, edgeNow.y - Y + 0.01);
    });
    card.faceUp = true;
    this.cards.setGlow(card, 0.8);
    this.tl.run(1.2, (e) => this.cards.setGlow(card, 0.8 * (1 - e)));
    if (id !== this.session) return;
    await this.handTo(side, REST[side], 0.5);
  }

  // Đưa bàn tay ngửa chỉ về lá đang đọc.
  present(k) {
    const card = this.picked[k];
    if (!card) return Promise.resolve();
    const p = card.mesh.position;
    const side = p.x <= 0.01 ? 'right' : 'left';
    const pos = V(p.x * 0.75 + (side === 'right' ? -0.04 : 0.04), Y + 0.11, p.z - 0.2);
    const dir = p.clone().sub(pos).normalize();
    this.behavior.lookAt(p.clone());
    return this.handTo(side, { pos, dir, normal: V(0, 1, 0.2).normalize(), pose: { present: 1 } }, 0.6);
  }

  async clear() {
    this.begin();
    this.mode = 'idle';
    this.picked = [];
    this.hover = null;
    this.behavior.lookAt(null);
    await this.rest(0.4);
    this.cards.setVisible(false);
  }
}
