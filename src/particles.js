// Hạt sáng: bụi lơ lửng trong ánh đèn lồng, đốm sáng bay lên từ quả cầu, vệt lấp lánh theo lá bài.
// Toạ độ thế giới giống lá bài: pixel ảnh + z hướng về người xem.

import { RIG } from './rig.js';

const COLORS = {
  gold: [1, 0.84, 0.52],
  violet: [0.78, 0.68, 1],
  white: [1, 0.96, 1],
  warm: [1, 0.78, 0.5],
};

const rnd = (a, b) => a + Math.random() * (b - a);

export class Particles {
  constructor(max = 700) {
    this.max = max;
    this.list = [];
    this.out = new Float32Array(max * 7);
    this.dustClock = 0;
    this.ballClock = 0;
    this.calm = false;
  }

  add(x, y, z, o) {
    if (this.list.length >= this.max) return;
    this.list.push({ x, y, z, vx: o.vx ?? 0, vy: o.vy ?? 0, vz: o.vz ?? 0, life: o.life, age: 0, size: o.size, color: COLORS[o.color] ?? COLORS.gold, alpha: o.alpha ?? 1, rise: o.rise ?? 0, drag: o.drag ?? 1.2 });
  }

  burst(x, y, z, n, color = 'gold') {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2;
      const sp = rnd(60, 220);
      this.add(x + rnd(-30, 30), y + rnd(-50, 50), z, { vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 40, vz: rnd(-40, 80), life: rnd(0.7, 1.5), size: rnd(3, 8), color: Math.random() < 0.7 ? color : 'white', rise: 30, drag: 2.2 });
    }
  }

  sparkle(x, y, z, n, color = 'gold') {
    for (let i = 0; i < n; i++) this.add(x + rnd(-40, 40), y + rnd(-60, 60), z + rnd(0, 20), { vx: rnd(-20, 20), vy: rnd(-40, -10), life: rnd(0.4, 0.9), size: rnd(2, 5), color, rise: 15 });
  }

  update(dt) {
    // Bụi trong quầng đèn lồng (góc trái) và đốm sáng từ quả cầu.
    this.dustClock += dt * (this.calm ? 3 : 9);
    while (this.dustClock > 1) {
      this.dustClock -= 1;
      this.add(rnd(10, 460), rnd(40, 760), rnd(-40, 120), { vx: rnd(-4, 6), vy: rnd(-10, -2), life: rnd(4, 8), size: rnd(1.5, 3.2), color: 'warm', alpha: rnd(0.25, 0.6), drag: 0.1 });
    }
    this.ballClock += dt * (this.calm ? 2 : 5);
    while (this.ballClock > 1) {
      this.ballClock -= 1;
      const a = rnd(Math.PI * 1.1, Math.PI * 1.9);
      const r = rnd(0, RIG.ball.r * 0.8);
      this.add(RIG.ball.c[0] + Math.cos(a) * r, RIG.ball.c[1] + Math.sin(a) * r, 40, { vy: rnd(-26, -8), vx: rnd(-6, 6), life: rnd(1.5, 3.5), size: rnd(1.5, 4), color: Math.random() < 0.5 ? 'violet' : 'white', alpha: rnd(0.4, 0.9), drag: 0.2 });
    }
    const L = this.list;
    for (let i = L.length - 1; i >= 0; i--) {
      const p = L[i];
      p.age += dt;
      if (p.age >= p.life) {
        L[i] = L[L.length - 1];
        L.pop();
        continue;
      }
      const k = Math.exp(-p.drag * dt);
      p.vx *= k;
      p.vy = p.vy * k - p.rise * dt;
      p.vz *= k;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.z += p.vz * dt;
    }
  }

  // Trả về [x_clip, y_clip, cỡ (px canvas), r, g, b, cường độ] cho từng hạt.
  build(projectToClip, pxPerImage) {
    let n = 0;
    const o = this.out;
    for (const p of this.list) {
      const [cx, cy, s] = projectToClip(p.x, p.y, p.z);
      const k = p.age / p.life;
      const fade = Math.min(1, k * 6) * (1 - k) ** 1.5;
      const tw = 0.75 + 0.25 * Math.sin(p.age * 17 + p.x);
      o[n++] = cx;
      o[n++] = cy;
      o[n++] = Math.max(1, p.size * s * pxPerImage * 2.2);
      o[n++] = p.color[0];
      o[n++] = p.color[1];
      o[n++] = p.color[2];
      o[n++] = p.alpha * fade * tw;
    }
    return { data: o, count: n / 7 };
  }
}
