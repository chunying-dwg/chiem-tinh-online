// Hành vi của nhân vật 3D: nhìn đâu, chớp mắt lúc nào, gật đầu, thở, biểu cảm và khẩu hình.
// Đầu ra là trạng thái cho Body.update(); không tự đụng vào xương.

import * as THREE from 'three';
import { VISEMES } from '../viseme.js';
import { damp, noise1 } from '../tween.js';

const rnd = (a, b) => a + Math.random() * (b - a);

export class Behavior {
  constructor(voice, camera) {
    this.voice = voice;
    this.camera = camera;
    this.t = 0;
    this.focus = null; // điểm buộc phải nhìn (lá bài, bàn tay), toạ độ thế giới
    this.pointer = null;
    this.pointerAt = -99;
    this.glance = null;
    this.nextGlance = rnd(5, 9);
    this.glanceSpots = [];
    this.blinkAt = rnd(1, 3);
    this.blinkStart = -1;
    this.doubleBlink = false;
    this.micro = { x: 0, y: 0, tx: 0, ty: 0, next: 0.5 };
    this.nodStart = -99;
    this.nodAmp = 0;
    this.browUntil = 0;
    this.smile = 0.32;
    this.manual = null; // biểu cảm đặt tay từ bảng Khớp
    this.calm = false;
    this.state = {
      breath: 0, sway: { yaw: 0, roll: 0 }, nod: 0, roll: 0, micro: { x: 0, y: 0 },
      eyeTarget: new THREE.Vector3(), lookTarget: new THREE.Vector3(), morphs: {},
    };
    this.brow = 0;
  }

  lookAt(p) {
    this.focus = p ? p.clone() : null;
  }

  setPointer(p) {
    this.pointer = p;
    this.pointerAt = this.t;
  }

  nod(amp = 1) {
    this.nodStart = this.t;
    this.nodAmp = amp;
  }

  raiseBrows(sec = 1.2) {
    this.browUntil = this.t + sec;
  }

  target() {
    if (this.focus) return this.focus;
    if (this.glance && this.t < this.glance.until) return this.glance.p;
    const speaking = this.voice?.speaking;
    if (this.pointer && this.t - this.pointerAt < (speaking ? 0.8 : 2.2)) return this.pointer;
    return this.camera.position;
  }

  update(dt) {
    const t = (this.t += dt);
    const s = this.state;
    const v = this.voice ? this.voice.update(dt) : { visemes: {}, energy: 0, speaking: false };
    const amp = this.calm ? 0.4 : 1;

    if (t > this.nextGlance) {
      this.nextGlance = t + rnd(6, 11);
      if (!this.focus && !v.speaking && this.glanceSpots.length) this.glance = { p: this.glanceSpots[Math.floor(Math.random() * this.glanceSpots.length)], until: t + rnd(0.6, 1.3) };
    }
    const tg = this.target();
    s.lookTarget.copy(tg);
    // Giật mắt nhỏ: mắt nhảy tới điểm mới rồi đứng yên.
    if (t > this.micro.next) {
      this.micro.next = t + rnd(0.35, 1.2);
      this.micro.tx = rnd(-0.03, 0.03);
      this.micro.ty = rnd(-0.02, 0.02);
      if (Math.random() < 0.08) this.blink();
    }
    this.micro.x = damp(this.micro.x, this.micro.tx, 40, dt);
    this.micro.y = damp(this.micro.y, this.micro.ty, 40, dt);
    s.micro.x = this.micro.x;
    s.micro.y = this.micro.y;
    s.eyeTarget.copy(tg);

    if (t > this.blinkAt && this.blinkStart < 0) this.blink();
    let blink = 0;
    if (this.blinkStart >= 0) {
      const k = t - this.blinkStart;
      if (k < 0.06) blink = (k / 0.06) ** 2;
      else if (k < 0.08) blink = 1;
      else if (k < 0.18) blink = 1 - ((k - 0.08) / 0.1) ** 0.8;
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

    const nk = t - this.nodStart;
    const nod = nk < 1 ? Math.sin(nk * 10) * Math.exp(-nk * 4) * this.nodAmp * 0.12 : 0;
    const talk = v.energy ?? 0;
    s.breath = Math.sin((t * Math.PI * 2) / 4.6) * amp;
    s.sway.yaw = 0.025 * noise1(t * 0.13, 2) * amp;
    s.sway.roll = 0.02 * noise1(t * 0.11, 5) * amp;
    s.nod = nod + talk * 0.05 * Math.sin(t * 7.3) + 0.015 * noise1(t * 0.3, 7) * amp;
    s.roll = 0.05 * noise1(t * 0.09, 3) * amp + talk * 0.02 * Math.sin(t * 2.1);

    const wantBrow = t < this.browUntil ? 0.7 : Math.max(0, talk - 0.45) * 0.8;
    this.brow = damp(this.brow, wantBrow, 6, dt);
    const smile = this.smile * (v.speaking ? 0.55 : 1);
    const m = s.morphs;
    m.eyeBlinkLeft = blink;
    m.eyeBlinkRight = blink;
    m.mouthSmileLeft = smile;
    m.mouthSmileRight = smile;
    m.cheekSquintLeft = smile * 0.4;
    m.cheekSquintRight = smile * 0.4;
    m.eyeSquintLeft = smile * 0.25;
    m.eyeSquintRight = smile * 0.25;
    m.browInnerUp = this.brow * 0.6;
    m.browOuterUpLeft = this.brow * 0.4;
    m.browOuterUpRight = this.brow * 0.4;
    for (const k of VISEMES) m[`viseme_${k}`] = k === 'sil' ? 0 : (v.visemes?.[k] ?? 0);
    if (this.manual) Object.assign(m, this.manual);
    return s;
  }

  blink() {
    if (this.blinkStart < 0) this.blinkStart = this.t;
  }
}
