// Giọng nói và khẩu hình.
// Ba nguồn tiếng:
//  1. Web Speech (giọng tiếng Việt có sẵn trong trình duyệt/hệ điều hành) + dòng thời gian khẩu hình đoán từ chữ,
//     căn lại theo sự kiện boundary nếu giọng có phát.
//  2. Tệp/luồng âm thanh bất kỳ (giọng AI từ máy chủ): khẩu hình lấy từ biên độ và phổ âm theo thời gian thực.
//  3. Không có giọng: miệng vẫn mấp máy theo dòng thời gian và hiện phụ đề.

import { VISEMES, buildTimeline, itemForChar, mouthAt, splitSentences, visemesAt } from './viseme.js';
import { clamp, damp } from './tween.js';

export class Voice {
  constructor() {
    this.synth = globalThis.speechSynthesis ?? null;
    this.voice = null;
    this.voices = [];
    this.muted = false;
    this.rate = 0.95;
    this.speaker = null; // async (text) => Blob | string (URL âm thanh), gắn TTS máy chủ vào đây
    this.token = 0;
    this.current = null;
    this.audio = null;
    this.ctx = null;
    this.state = { jaw: 0, wide: 0, speaking: false, energy: 0, visemes: Object.fromEntries(VISEMES.map((k) => [k, 0])) };
    this.pace = 0.8; // tỉ lệ tốc độ thật của giọng so với dự đoán, học dần từ sự kiện boundary
    this.onCaption = null; // (text, wordIndexEnd) => void
    if (this.synth) {
      this.loadVoices();
      this.synth.addEventListener?.('voiceschanged', () => this.loadVoices());
    }
  }

  loadVoices() {
    const vi = this.synth.getVoices().filter((v) => /^vi\b|^vi[-_]/i.test(v.lang));
    // Giọng cục bộ phát sự kiện boundary nên khớp miệng tốt hơn giọng chạy qua mạng.
    vi.sort((a, b) => Number(b.localService) - Number(a.localService));
    this.voices = vi;
    if (!this.voice || !vi.includes(this.voice)) this.voice = vi[0] ?? null;
  }

  get voiceName() {
    if (this.speaker) return 'Giọng máy chủ (TTS)';
    return this.voice ? `${this.voice.name} (${this.voice.lang})` : 'Không có giọng tiếng Việt: chỉ hiện phụ đề';
  }

  get speaking() {
    return this.state.speaking;
  }

  stop() {
    this.token++;
    if (this.synth) this.synth.cancel();
    if (this.current) {
      clearTimeout(this.current.timer);
      this.current.resolve?.();
    }
    this.current = null;
    if (this.audio) {
      this.audio.el.pause();
      this.audio.resolve?.();
      this.audio = null;
    }
  }

  // Nói một đoạn văn; trả về Promise khi nói xong (hoặc bị ngắt).
  async say(text) {
    this.stop();
    const token = this.token;
    if (this.speaker && !this.muted) {
      try {
        const src = await this.speaker(text);
        if (token !== this.token) return;
        await this.sayAudio(src, text);
        return;
      } catch (err) {
        console.warn('TTS máy chủ lỗi, chuyển sang giọng trình duyệt', err);
      }
    }
    for (const chunk of splitSentences(text)) {
      if (token !== this.token) return;
      await this.sayChunk(chunk, token);
    }
  }

  sayChunk(text, token) {
    return new Promise((resolve) => {
      const tl = buildTimeline(text, { syllable: 0.21 / this.rate });
      const cur = { text, tl, clock: 0, elapsed: 0, pace: 1, cap: -1, started: false, silent: false, done: false, resolve, timer: 0 };
      const finish = () => {
        if (cur.done) return;
        cur.done = true;
        clearTimeout(cur.timer);
        if (this.current === cur) this.current = null;
        resolve();
      };
      cur.finish = finish;
      this.current = cur;
      this.onCaption?.(text, -1, tl);
      const canSpeak = this.synth && this.voice && !this.muted;
      if (!canSpeak) {
        cur.started = true;
        cur.silent = true;
        return;
      }
      const u = new SpeechSynthesisUtterance(text);
      u.voice = this.voice;
      u.lang = this.voice.lang;
      u.rate = this.rate;
      u.pitch = 1.05;
      u.onstart = () => {
        cur.started = true;
        cur.clock = 0;
        cur.elapsed = 0;
        cur.pace = this.pace;
      };
      // Giọng báo đang đọc tới từ nào: đặt miệng về đúng âm tiết và chỉnh nhịp dự đoán cho các câu sau.
      u.onboundary = (e) => {
        if (e.name && e.name !== 'word') return;
        const i = itemForChar(tl, e.charIndex);
        if (i < 0) return;
        const start = tl.items[i].start;
        if (cur.elapsed > 0.25 && start > 0.2) {
          this.pace = clamp(this.pace + (start / cur.elapsed - this.pace) * 0.35, 0.55, 1.6);
          cur.pace = this.pace;
        }
        cur.clock = start;
      };
      u.onend = finish;
      u.onerror = () => {
        // Bị chặn tự phát hoặc lỗi giọng: diễn tiếp ở chế độ phụ đề thay vì im lặng đứng hình.
        if (token !== this.token || cur.done) return finish();
        cur.started = true;
        cur.silent = true;
      };
      this.synth.speak(u);
      // Một số trình duyệt không bao giờ gọi onstart (chưa có thao tác người dùng): sau 1,5 giây chuyển sang phụ đề.
      cur.timer = setTimeout(() => {
        if (!cur.started) {
          this.synth.cancel();
          cur.started = true;
          cur.silent = true;
          cur.clock = 0;
        }
      }, 1500);
    });
  }

  // Phát âm thanh (URL, Blob hoặc File) và lấy khẩu hình từ phân tích âm theo thời gian thực.
  async sayAudio(src, text = '') {
    this.stop();
    const token = this.token;
    const url = typeof src === 'string' ? src : URL.createObjectURL(src);
    this.ctx ??= new (globalThis.AudioContext || globalThis.webkitAudioContext)();
    if (this.ctx.state === 'suspended') await this.ctx.resume();
    const el = new Audio();
    el.src = url;
    el.crossOrigin = 'anonymous';
    const node = this.ctx.createMediaElementSource(el);
    const an = this.ctx.createAnalyser();
    an.fftSize = 1024;
    an.smoothingTimeConstant = 0.5;
    node.connect(an);
    an.connect(this.ctx.destination);
    const tl = text ? buildTimeline(text) : null;
    this.onCaption?.(text, -1, tl);
    await new Promise((resolve) => {
      this.audio = { el, an, tl, text, resolve, time: new Float32Array(an.fftSize), freq: new Uint8Array(an.frequencyBinCount) };
      this.audio.peak = 0.05;
      el.onended = el.onerror = () => resolve();
      el.play().catch(() => resolve());
    });
    if (typeof src !== 'string') URL.revokeObjectURL(url);
    if (token === this.token) this.audio = null;
  }

  update(dt) {
    let jaw = 0;
    let wide = 0;
    let speaking = false;
    let vis = null; // trọng số khẩu hình Oculus cho nhân vật 3D
    const a = this.audio;
    const cur = this.current;
    if (a) {
      a.an.getFloatTimeDomainData(a.time);
      let sum = 0;
      for (const v of a.time) sum += v * v;
      const rms = Math.sqrt(sum / a.time.length);
      a.an.getByteFrequencyData(a.freq);
      const hz = this.ctx.sampleRate / a.an.fftSize;
      const band = (lo, hi) => {
        let s = 0;
        let n = 0;
        for (let i = Math.floor(lo / hz); i <= Math.ceil(hi / hz) && i < a.freq.length; i++, n++) s += a.freq[i];
        return n ? s / n / 255 : 0;
      };
      const low = band(250, 900);
      const high = band(1800, 4200);
      // Tự cân mức: so với đỉnh gần đây (giảm dần) để miệng khép giữa các âm tiết thay vì há suốt.
      a.peak = Math.max(rms, a.peak * Math.exp(-dt / 2));
      const level = clamp((rms - 0.008) / Math.max(a.peak - 0.008, 0.02), 0, 1);
      jaw = level ** 1.4;
      wide = clamp((high - low * 0.6) * 3, -1, 1);
      // Không có chữ: suy khẩu hình từ độ mở và dáng môi.
      vis = { aa: jaw * (1 - Math.abs(wide)) * 0.9, E: jaw * Math.max(0, wide) * 0.8, I: jaw * Math.max(0, wide - 0.4) * 0.6, O: jaw * Math.max(0, -wide) * 0.8, U: jaw * Math.max(0, -wide - 0.4) * 0.6 };
      speaking = !a.el.paused;
      if (a.tl && a.el.duration) {
        const k = a.el.currentTime / a.el.duration;
        this.onCaption?.(a.text, Math.floor(k * a.tl.items.length), a.tl);
      }
    } else if (cur && cur.started && !cur.done) {
      cur.elapsed += dt;
      cur.clock += dt * (cur.silent ? 1 : cur.pace);
      speaking = true;
      if (cur.clock <= cur.tl.total) {
        const m = mouthAt(cur.tl, cur.clock);
        jaw = m.jaw;
        wide = m.wide;
        vis = visemesAt(cur.tl, cur.clock).weights;
        cur.cap = Math.max(cur.cap, m.index); // phụ đề chỉ đi tới, không nhảy lùi khi miệng được căn lại
        this.onCaption?.(cur.text, cur.cap, cur.tl);
      } else if (cur.silent) {
        cur.finish();
      } else {
        // Giọng nói chậm hơn dự đoán: miệng vẫn mấp máy nhẹ cho tới khi onend.
        jaw = 0.35 + 0.3 * Math.sin(cur.clock * 13) * Math.sin(cur.clock * 5.3);
        vis = { aa: Math.max(0, jaw) * 0.7, E: 0.2 };
        this.onCaption?.(cur.text, cur.tl.items.length - 1, cur.tl);
        if (cur.clock > cur.tl.total + 6) cur.finish();
      }
    }
    const s = this.state;
    s.jaw = damp(s.jaw, jaw, jaw > s.jaw ? 30 : 20, dt);
    s.wide = damp(s.wide, wide, 14, dt);
    s.energy = damp(s.energy, Math.max(0, jaw), 4, dt);
    s.speaking = speaking;
    for (const k of VISEMES) {
      const target = vis?.[k] ?? (k === 'sil' ? 1 : 0);
      s.visemes[k] = damp(s.visemes[k], target, target > s.visemes[k] ? 28 : 18, dt);
    }
    return s;
  }
}
