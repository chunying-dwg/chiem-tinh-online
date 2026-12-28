// Bộ điều khiển chuyển động: chớp mắt, liếc, quay/nghiêng đầu, ngả người tựa tay, gõ ngón, thở, nói.
// Đầu ra là các tham số khớp mà shader dùng để biến dạng ảnh.

import { RIG } from './rig.js';
import { clamp, damp, noise1 } from './tween.js';

export const PARAM_KEYS = ['lean', 'roll', 'turnX', 'turnY', 'jaw', 'wide', 'blinkL', 'blinkR', 'gazeX', 'gazeY', 'brow', 'breath', 'tap', 'ear', 'flicker', 'magic'];

const FACE = { x: 790, y: 245 }; // giữa hai mắt
const DEPTH = 900; // khoảng cách giả định từ mặt tới mặt phẳng nhìn (px ảnh)
const GAZE_MAX = { x: 4.5, y: 2.6 };

const rnd = (a, b) => a + Math.random() * (b - a);

export class Character {
  constructor(voice) {
    this.voice = voice;
    this.t = 0;
    this.p = Object.fromEntries(PARAM_KEYS.map((k) => [k, 0]));
    this.p.flicker = 1;
    this.manual = null; // tham số do bảng "Khớp" đặt tay, ghi đè kết quả tự động
    this.focus = null; // điểm buộc phải nhìn (lá bài), toạ độ ảnh
    this.pointer = null;
    this.pointerAt = -99;
    this.glance = null;
    this.nextGlance = rnd(5, 9);
    this.blinkAt = rnd(1, 3);
    this.blinkStart = -1;
    this.doubleBlink = false;
    this.micro = { x: 0, y: 0, next: 0.6 };
    this.gaze = { x: 0, y: 0 };
    this.head = { x: 0, y: 0 };
    this.nodStart = -99;
    this.nodAmp = 0;
    this.tapUntil = 0;
    this.leanTarget = 0;
    this.browTarget = 0;
    this.browUntil = 0;
    this.magicTarget = 0;
    this.earAt = rnd(5, 12);
    this.earStart = -99;
    this.calm = false; // giảm biên độ khi người dùng bật giảm chuyển động
  }

  lookAt(pt) {
    this.focus = pt;
  }

  setPointer(pt) {
    this.pointer = pt;
    this.pointerAt = this.t;
  }

  nod(amp = 1) {
    this.nodStart = this.t;
    this.nodAmp = amp;
  }

  tapFingers(seconds) {
    this.tapUntil = this.t + seconds;
  }

  raiseBrows(seconds = 1.2) {
    this.browUntil = this.t + seconds;
  }

  lean(amount) {
    this.leanTarget = amount;
  }

  setMagic(v) {
    this.magicTarget = v;
  }

  blink() {
    if (this.blinkStart < 0) this.blinkStart = this.t;
  }

  // Điểm đang nhìn: lá bài > con trỏ mới di > liếc ngẫu nhiên > nhìn thẳng người xem.
  target() {
    if (this.focus) return this.focus;
    if (this.glance && this.t < this.glance.until) return this.glance.pt;
    const speaking = this.voice?.speaking;
    if (this.pointer && this.t - this.pointerAt < (speaking ? 0.8 : 2.2)) return this.pointer;
    return null;
  }

  update(dt) {
    const t = (this.t += dt);
    const p = this.p;
    const amp = this.calm ? 0.4 : 1;
    const v = this.voice ? this.voice.update(dt) : { jaw: 0, wide: 0, speaking: false, energy: 0 };

    // Liếc nhìn quanh phòng khi rảnh: quả cầu, con mèo, lá bài trên bàn.
    if (t > this.nextGlance) {
      this.nextGlance = t + rnd(6, 11);
      if (!this.focus && !v.speaking) {
        const spots = [RIG.ball.c, [1560, 780], [620, 900], [260, 420]];
        this.glance = { pt: spots[Math.floor(Math.random() * spots.length)], until: t + rnd(0.6, 1.3) };
      }
    }

    // Mắt đi nhanh, đầu theo chậm.
    const tg = this.target();
    let gx = 0;
    let gy = 0;
    let hx = 0;
    let hy = 0;
    if (tg) {
      const yaw = Math.atan2(tg[0] - FACE.x, DEPTH);
      const pitch = Math.atan2(tg[1] - FACE.y, DEPTH);
      gx = clamp(yaw * 9, -GAZE_MAX.x, GAZE_MAX.x);
      gy = clamp(pitch * 6, -GAZE_MAX.y, GAZE_MAX.y);
      hx = clamp(yaw * 1.1, -0.8, 0.8);
      hy = clamp(pitch * 0.9, -0.6, 0.7);
    }
    if (t > this.micro.next) {
      this.micro.next = t + rnd(0.35, 1.2);
      this.micro.x = rnd(-0.6, 0.6);
      this.micro.y = rnd(-0.35, 0.35);
    }
    const jump = Math.hypot(gx + this.micro.x - this.gaze.x, gy - this.gaze.y);
    if (jump > 2.5 && Math.random() < 0.02) this.blink();
    this.gaze.x = damp(this.gaze.x, gx + this.micro.x, 32, dt);
    this.gaze.y = damp(this.gaze.y, gy + this.micro.y, 32, dt);
    this.head.x = damp(this.head.x, hx, 3.2, dt);
    this.head.y = damp(this.head.y, hy, 3.2, dt);

    // Chớp mắt: nhắm 60 ms, giữ 20 ms, mở 90 ms; đôi khi chớp hai lần.
    if (t > this.blinkAt && this.blinkStart < 0) this.blink();
    let blink = 0;
    if (this.blinkStart >= 0) {
      const k = t - this.blinkStart;
      if (k < 0.06) blink = (k / 0.06) ** 2;
      else if (k < 0.08) blink = 1;
      else if (k < 0.17) blink = 1 - ((k - 0.08) / 0.09) ** 0.8;
      else {
        this.blinkStart = -1;
        if (!this.doubleBlink && Math.random() < 0.15) {
          this.doubleBlink = true;
          this.blinkAt = t + 0.12;
        } else {
          this.doubleBlink = false;
          this.blinkAt = t + rnd(2.2, 5.5);
        }
      }
    }

    // Gật đầu: dao động tắt dần.
    const nk = t - this.nodStart;
    const nod = nk < 0.9 ? Math.sin(nk * 11) * Math.exp(-nk * 4.5) * this.nodAmp : 0;

    // Thở và lắc lư rất nhẹ.
    const breath = Math.sin((t * Math.PI * 2) / 4.6);
    const talk = v.energy;

    p.breath = breath * amp;
    p.lean = damp(p.lean, this.leanTarget, 2.5, dt);
    const leanIdle = (0.006 * noise1(t * 0.15, 1) + 0.002 * breath) * amp;
    p.roll = (0.012 * noise1(t * 0.11, 3) + 0.006 * talk * Math.sin(t * 2.1)) * amp - this.head.x * 0.012;
    p.turnX = this.head.x + 0.08 * noise1(t * 0.2, 7) * amp;
    p.turnY = this.head.y + 0.06 * noise1(t * 0.23, 9) * amp + nod * 0.55 + talk * 0.12;
    p.jaw = v.jaw;
    p.wide = v.wide;
    p.blinkL = blink;
    p.blinkR = blink;
    p.gazeX = this.gaze.x;
    p.gazeY = this.gaze.y;
    const browWant = t < this.browUntil ? 1 : clamp((talk - 0.45) * 1.2, 0, 0.5);
    this.browTarget = damp(this.browTarget, browWant, 6, dt);
    p.brow = this.browTarget;
    const tapping = t < this.tapUntil;
    p.tap = damp(p.tap, tapping ? Math.max(0, Math.sin(t * Math.PI * 2 * 1.5)) ** 2 : 0, 18, dt);
    p.flicker = 1 + (0.06 * noise1(t * 7, 11) + 0.03 * noise1(t * 17, 13)) * (this.calm ? 0.5 : 1);
    p.magic = damp(p.magic, this.magicTarget, 3, dt);

    if (t > this.earAt) {
      this.earAt = t + rnd(6, 14);
      this.earStart = t;
    }
    const ek = t - this.earStart;
    p.ear = ek < 0.5 ? Math.sin(ek * 25) * Math.exp(-ek * 6) : 0;

    const out = { ...p, lean: p.lean + leanIdle };
    if (this.manual) Object.assign(out, this.manual);
    return out;
  }
}

// Ánh xạ thanh trượt (-1..1) sang đơn vị của shader.
export const SLIDERS = {
  gazeX: { label: 'Mắt liếc ngang', min: -1, max: 1, to: (v) => v * GAZE_MAX.x },
  gazeY: { label: 'Mắt nhìn lên/xuống', min: -1, max: 1, to: (v) => v * GAZE_MAX.y },
  blink: { label: 'Nhắm mắt', min: 0, max: 1, to: (v) => v },
  jaw: { label: 'Mở miệng', min: -0.3, max: 1, to: (v) => v },
  wide: { label: 'Môi tròn ↔ bè', min: -1, max: 1, to: (v) => v },
  brow: { label: 'Nhướng mày', min: 0, max: 1, to: (v) => v },
  roll: { label: 'Nghiêng đầu', min: -1, max: 1, to: (v) => v * 0.045 },
  turnX: { label: 'Quay mặt trái/phải', min: -1, max: 1, to: (v) => v },
  turnY: { label: 'Cúi/ngẩng', min: -1, max: 1, to: (v) => v },
  lean: { label: 'Ngả người tựa tay', min: -1, max: 1, to: (v) => v * 0.02 },
  tap: { label: 'Ngón tay gõ má', min: 0, max: 1, to: (v) => v },
};

export function manualFromSliders(values) {
  const out = {};
  for (const [k, def] of Object.entries(SLIDERS)) {
    const v = def.to(values[k] ?? 0);
    if (k === 'blink') {
      out.blinkL = v;
      out.blinkR = v;
    } else out[k] = v;
  }
  return out;
}

