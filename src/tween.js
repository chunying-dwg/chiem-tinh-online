// Tiện ích toán học và bộ hẹn giờ hoạt cảnh (chạy theo dt của vòng vẽ, không theo setTimeout).

export const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
export const lerp = (a, b, t) => a + (b - a) * t;
export const damp = (cur, target, lambda, dt) => lerp(cur, target, 1 - Math.exp(-lambda * dt));

export const ease = {
  linear: (t) => t,
  inOut: (t) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2),
  out: (t) => 1 - (1 - t) ** 3,
  in: (t) => t * t * t,
  outBack: (t) => 1 + 2.4 * (t - 1) ** 3 + 1.4 * (t - 1) ** 2,
};

// Nhiễu một chiều mượt, trả về [-1, 1].
export function noise1(x, seed = 0) {
  const h = (n) => {
    const s = Math.sin((n + seed * 101.3) * 127.1) * 43758.5453;
    return s - Math.floor(s);
  };
  const i = Math.floor(x);
  const f = x - i;
  const u = f * f * (3 - 2 * f);
  return lerp(h(i), h(i + 1), u) * 2 - 1;
}

export class Timeline {
  constructor() {
    this.time = 0;
    this.jobs = new Set();
  }

  // Gọi fn(kđã_làm_mượt, kthô) mỗi khung trong `duration` giây. begin() chạy đúng lúc việc bắt đầu.
  run(duration, fn, { delay = 0, easing = ease.inOut, begin = null } = {}) {
    return new Promise((resolve) => {
      this.jobs.add({ start: this.time + delay, duration: Math.max(duration, 1e-6), fn, easing, begin, resolve, begun: false });
    });
  }

  wait(sec) {
    return this.run(sec, () => {}, { easing: ease.linear });
  }

  // Tween các thuộc tính số của obj; arc nâng đường bay thành cung (theo y âm, z dương).
  // Nếu y/z không nằm trong `to` thì chỉ cộng phần chênh của cung giữa hai khung, để vật về đúng chỗ cũ.
  tween(obj, to, duration, { delay = 0, easing = ease.inOut, arc = 0 } = {}) {
    let from = null;
    let prev = 0;
    return this.run(
      duration,
      (k, raw) => {
        for (const key in to) obj[key] = lerp(from[key], to[key], k);
        if (arc) {
          const a = raw >= 1 ? 0 : Math.sin(Math.PI * raw);
          obj.y -= arc * ('y' in to ? a : a - prev);
          obj.z += arc * 0.6 * ('z' in to ? a : a - prev);
          prev = a;
        }
      },
      {
        delay,
        easing,
        begin: () => {
          from = {};
          for (const key in to) from[key] = obj[key];
        },
      },
    );
  }

  update(dt) {
    this.time += dt;
    for (const j of [...this.jobs]) {
      if (this.time < j.start) continue;
      if (!j.begun) {
        j.begun = true;
        j.begin?.();
      }
      const raw = clamp((this.time - j.start) / j.duration, 0, 1);
      j.fn(j.easing(raw), raw);
      if (raw >= 1) {
        this.jobs.delete(j);
        j.resolve();
      }
    }
  }

  // Huỷ mọi việc đang chờ; các chuỗi async tự kiểm tra phiên của mình rồi dừng.
  clear() {
    for (const j of this.jobs) j.resolve();
    this.jobs.clear();
  }
}

// Ngẫu nhiên an toàn cho việc xáo bài (không dùng Math.random để thứ tự không đoán được).
export function randomInt(n) {
  if (globalThis.crypto?.getRandomValues) {
    const a = new Uint32Array(1);
    const limit = Math.floor(0x100000000 / n) * n;
    do globalThis.crypto.getRandomValues(a);
    while (a[0] >= limit);
    return a[0] % n;
  }
  return Math.floor(Math.random() * n);
}

export function shuffled(list) {
  const a = [...list];
  for (let i = a.length - 1; i > 0; i--) {
    const j = randomInt(i + 1);
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}
