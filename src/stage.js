// Lớp vẽ WebGL2: ảnh concept qua shader biến dạng, rồi bộ bài và hạt sáng đè lên.

import { FULLSCREEN_VERT, IMAGE, PHOTO_FRAG, RIG } from './rig.js';
import { FLOATS_PER_VERTEX, project } from './deck.js';
import { clamp } from './tween.js';

const CARD_VERT = `#version 300 es
in vec4 aPos;
in vec2 aUv;
in vec4 aTint;
in vec2 aFx;
out vec2 vUv;
out vec4 vTint;
out vec2 vFx;
void main() { gl_Position = aPos; vUv = aUv; vTint = aTint; vFx = aFx; }`;

const CARD_FRAG = `#version 300 es
precision mediump float;
uniform sampler2D uAtlas;
in vec2 vUv;
in vec4 vTint;
in vec2 vFx;
out vec4 outColor;
void main() {
  vec4 c = texture(uAtlas, vUv);
  vec3 rgb = c.rgb * vTint.rgb;
  float l = dot(c.rgb, vec3(0.3, 0.59, 0.11));
  rgb += vFx.x * smoothstep(0.35, 0.75, l) * vec3(1.0, 0.86, 0.6) * c.a;
  // vFx.y = 1: cộng sáng (alpha 0 trong chế độ trộn premultiplied).
  outColor = vec4(rgb, vFx.y > 0.5 ? 0.0 : c.a) * vTint.a;
}`;

const DOT_VERT = `#version 300 es
in vec2 aPos;
in float aSize;
in vec4 aCol;
out vec4 vCol;
void main() { gl_Position = vec4(aPos, 0.0, 1.0); gl_PointSize = aSize; vCol = aCol; }`;

const DOT_FRAG = `#version 300 es
precision mediump float;
in vec4 vCol;
out vec4 outColor;
void main() {
  vec2 d = gl_PointCoord - 0.5;
  float r = length(d) * 2.0;
  float a = exp(-r * r * 5.0) + 0.6 * exp(-r * r * 40.0);
  a *= 1.0 - smoothstep(0.9, 1.0, r);
  outColor = vec4(vCol.rgb * a * vCol.a, 0.0);
}`;

export const FOCUS = { x: 800, y: 430 };

export class Stage {
  constructor(canvas) {
    this.canvas = canvas;
    const gl = canvas.getContext('webgl2', { alpha: false, antialias: true, premultipliedAlpha: true, preserveDrawingBuffer: false });
    if (!gl) throw new Error('Trình duyệt không hỗ trợ WebGL2');
    this.gl = gl;
    this.view = { ox: 0, oy: 0, scale: 1, W: 1, H: 1 };
    this.maxPixels = 2_600_000;
  }

  async init(image, atlasCanvas) {
    const gl = this.gl;
    this.photo = this.program(FULLSCREEN_VERT, PHOTO_FRAG);
    this.cardsProg = this.program(CARD_VERT, CARD_FRAG);
    this.dots = this.program(DOT_VERT, DOT_FRAG);

    this.quadBuf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, this.quadBuf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    this.photoVao = gl.createVertexArray();
    gl.bindVertexArray(this.photoVao);
    this.attrib(this.photo, 'aPos', 2, 0, 0);

    this.cardBuf = gl.createBuffer();
    this.cardVao = gl.createVertexArray();
    gl.bindVertexArray(this.cardVao);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.cardBuf);
    const stride = FLOATS_PER_VERTEX * 4;
    this.attrib(this.cardsProg, 'aPos', 4, stride, 0);
    this.attrib(this.cardsProg, 'aUv', 2, stride, 16);
    this.attrib(this.cardsProg, 'aTint', 4, stride, 24);
    this.attrib(this.cardsProg, 'aFx', 2, stride, 40);

    this.dotBuf = gl.createBuffer();
    this.dotVao = gl.createVertexArray();
    gl.bindVertexArray(this.dotVao);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.dotBuf);
    this.attrib(this.dots, 'aPos', 2, 28, 0);
    this.attrib(this.dots, 'aSize', 1, 28, 8);
    this.attrib(this.dots, 'aCol', 4, 28, 12);
    gl.bindVertexArray(null);

    this.imgTex = this.texture(image, { mip: true });
    this.glowTex = this.dataTexture(makeGlow(image));
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
    this.atlasTex = this.texture(atlasCanvas, { mip: true });
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);

    this.uniforms = {};
    for (const name of ['uImg', 'uGlow', 'uCanvas', 'uViewOrigin', 'uViewScale', 'uTime', 'uLean', 'uRoll', 'uJaw', 'uWide', 'uBrow', 'uBreath', 'uTap', 'uEar', 'uFlicker', 'uMagic', 'uTurn', 'uBlink', 'uGaze']) {
      this.uniforms[name] = gl.getUniformLocation(this.photo, name);
    }
    this.atlasLoc = gl.getUniformLocation(this.cardsProg, 'uAtlas');
    this.resize();
  }

  program(vs, fs) {
    const gl = this.gl;
    const compile = (type, src) => {
      const s = gl.createShader(type);
      gl.shaderSource(s, src);
      gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s) || 'Lỗi biên dịch shader');
      return s;
    };
    const p = gl.createProgram();
    gl.attachShader(p, compile(gl.VERTEX_SHADER, vs));
    gl.attachShader(p, compile(gl.FRAGMENT_SHADER, fs));
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p) || 'Lỗi liên kết shader');
    return p;
  }

  attrib(prog, name, size, stride, offset) {
    const gl = this.gl;
    const loc = gl.getAttribLocation(prog, name);
    if (loc < 0) return;
    gl.enableVertexAttribArray(loc);
    gl.vertexAttribPointer(loc, size, gl.FLOAT, false, stride, offset);
  }

  texture(source, { mip }) {
    const gl = this.gl;
    const t = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, source);
    if (mip) gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, mip ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    return t;
  }

  dataTexture({ w, h, data }) {
    const gl = this.gl;
    const t = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, data);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    return t;
  }

  // Cỡ canvas theo CSS × devicePixelRatio, giới hạn tổng số điểm ảnh để máy yếu vẫn mượt.
  resize() {
    const c = this.canvas;
    const cw = Math.max(1, c.clientWidth);
    const ch = Math.max(1, c.clientHeight);
    let dpr = Math.min(globalThis.devicePixelRatio || 1, 2);
    if (cw * ch * dpr * dpr > this.maxPixels) dpr = Math.sqrt(this.maxPixels / (cw * ch));
    const W = Math.round(cw * dpr);
    const H = Math.round(ch * dpr);
    if (c.width !== W || c.height !== H) {
      c.width = W;
      c.height = H;
    }
    this.dpr = W / cw;
    // Lấp đầy khung (cover), giữ khuôn mặt trong khung.
    const A = W / H;
    const IA = IMAGE.w / IMAGE.h;
    let scale;
    let ox = 0;
    let oy = 0;
    if (A >= IA) {
      scale = IMAGE.w / W;
      const visH = H * scale;
      oy = clamp(FOCUS.y - visH * 0.45, 0, IMAGE.h - visH);
    } else {
      scale = IMAGE.h / H;
      const visW = W * scale;
      ox = clamp(FOCUS.x - visW / 2, 0, IMAGE.w - visW);
    }
    this.view = { ox, oy, scale, W, H };
  }

  // Vùng ảnh đang thấy, theo pixel ảnh.
  visibleRect() {
    const { ox, oy, scale, W, H } = this.view;
    return { x0: ox, y0: oy, x1: ox + W * scale, y1: oy + H * scale };
  }

  imageToCss(x, y) {
    const { ox, oy, scale } = this.view;
    return [(x - ox) / scale / this.dpr, (y - oy) / scale / this.dpr];
  }

  cssToImage(x, y) {
    const { ox, oy, scale } = this.view;
    return [ox + x * this.dpr * scale, oy + y * this.dpr * scale];
  }

  imageToClip = (x, y) => {
    const { ox, oy, scale, W, H } = this.view;
    return [((x - ox) / scale / W) * 2 - 1, 1 - ((y - oy) / scale / H) * 2];
  };

  projectToClip = (x, y, z) => {
    const [px, py, s] = project(x, y, z);
    const [cx, cy] = this.imageToClip(px, py);
    return [cx, cy, s];
  };

  render(time, p, cards, dots) {
    const gl = this.gl;
    const { W, H, ox, oy, scale } = this.view;
    gl.viewport(0, 0, W, H);
    gl.disable(gl.BLEND);
    gl.useProgram(this.photo);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, this.imgTex);
    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D, this.glowTex);
    const u = this.uniforms;
    gl.uniform1i(u.uImg, 0);
    gl.uniform1i(u.uGlow, 1);
    gl.uniform2f(u.uCanvas, W, H);
    gl.uniform2f(u.uViewOrigin, ox, oy);
    gl.uniform1f(u.uViewScale, scale);
    gl.uniform1f(u.uTime, time);
    gl.uniform1f(u.uLean, p.lean);
    gl.uniform1f(u.uRoll, p.roll);
    gl.uniform1f(u.uJaw, p.jaw);
    gl.uniform1f(u.uWide, p.wide);
    gl.uniform1f(u.uBrow, p.brow);
    gl.uniform1f(u.uBreath, p.breath);
    gl.uniform1f(u.uTap, p.tap);
    gl.uniform1f(u.uEar, p.ear);
    gl.uniform1f(u.uFlicker, p.flicker);
    gl.uniform1f(u.uMagic, p.magic);
    gl.uniform2f(u.uTurn, p.turnX, p.turnY);
    gl.uniform2f(u.uBlink, p.blinkL, p.blinkR);
    gl.uniform2f(u.uGaze, p.gazeX, p.gazeY);
    gl.bindVertexArray(this.photoVao);
    gl.drawArrays(gl.TRIANGLES, 0, 3);

    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    if (cards && cards.count) {
      gl.useProgram(this.cardsProg);
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, this.atlasTex);
      gl.uniform1i(this.atlasLoc, 0);
      gl.bindBuffer(gl.ARRAY_BUFFER, this.cardBuf);
      gl.bufferData(gl.ARRAY_BUFFER, cards.data.subarray(0, cards.count * FLOATS_PER_VERTEX), gl.DYNAMIC_DRAW);
      gl.bindVertexArray(this.cardVao);
      gl.drawArrays(gl.TRIANGLES, 0, cards.count);
    }
    if (dots && dots.count) {
      gl.useProgram(this.dots);
      gl.bindBuffer(gl.ARRAY_BUFFER, this.dotBuf);
      gl.bufferData(gl.ARRAY_BUFFER, dots.data.subarray(0, dots.count * 7), gl.DYNAMIC_DRAW);
      gl.bindVertexArray(this.dotVao);
      gl.drawArrays(gl.POINTS, 0, dots.count);
    }
    gl.bindVertexArray(null);
  }

  // Vẽ khung xương lên canvas 2D phủ trên, để hiệu chỉnh toạ độ khi đổi ảnh.
  drawRig(ctx2d) {
    const c = ctx2d.canvas;
    const w = c.clientWidth;
    const h = c.clientHeight;
    if (c.width !== w * 2 || c.height !== h * 2) {
      c.width = w * 2;
      c.height = h * 2;
    }
    ctx2d.setTransform(2, 0, 0, 2, 0, 0);
    ctx2d.clearRect(0, 0, w, h);
    const P = (x, y) => this.imageToCss(x, y);
    const k = 1 / this.view.scale / this.dpr;
    ctx2d.lineWidth = 1;
    const ellipse = (cxy, r, ang, color) => {
      const [x, y] = P(...cxy);
      ctx2d.strokeStyle = color;
      ctx2d.beginPath();
      ctx2d.ellipse(x, y, r[0] * k, r[1] * k, ang, 0, Math.PI * 2);
      ctx2d.stroke();
    };
    const capsule = (s, color) => {
      const [ax, ay] = P(...s.a);
      const [bx, by] = P(...s.b);
      ctx2d.strokeStyle = color;
      ctx2d.lineWidth = s.r * 2 * k;
      ctx2d.globalAlpha = 0.18;
      ctx2d.lineCap = 'round';
      ctx2d.beginPath();
      ctx2d.moveTo(ax, ay);
      ctx2d.lineTo(bx, by);
      ctx2d.stroke();
      ctx2d.globalAlpha = 1;
      ctx2d.lineWidth = 1;
    };
    const dot = (xy, color) => {
      const [x, y] = P(...xy);
      ctx2d.fillStyle = color;
      ctx2d.beginPath();
      ctx2d.arc(x, y, 3.5, 0, Math.PI * 2);
      ctx2d.fill();
    };
    ellipse(RIG.head.c, RIG.head.r, RIG.head.ang, '#7aa2ff');
    ellipse(RIG.face.c, RIG.face.r, RIG.face.ang, '#b48cff');
    ellipse(RIG.hand.c, RIG.hand.r, 0, '#7dffb0');
    capsule(RIG.forearm, '#7dffb0');
    for (const b of RIG.brows) ellipse(b.c, b.r, b.ang, '#ffd27a');
    ellipse(RIG.cat.c, RIG.cat.r, 0, '#ffffff');
    ellipse(RIG.ball.c, [RIG.ball.r, RIG.ball.r], 0, '#b9a4ff');
    ellipse(RIG.wheel.c, [RIG.wheel.r, RIG.wheel.r], 0, '#ffd27a');
    dot(RIG.head.pivot, '#ff6b9a');
    dot(RIG.elbow, '#ff6b9a');
    dot(RIG.fingers.c, '#7dffb0');
    // Mí mắt và khe môi.
    for (const e of RIG.eyes) {
      ctx2d.strokeStyle = '#ffe14d';
      for (const which of ['top', 'bot']) {
        ctx2d.beginPath();
        for (let i = 0; i <= 40; i++) {
          const uu = -1 + (i / 40) * 2;
          const prof = 1 - uu * uu;
          const v = which === 'top' ? -e.top * prof ** 0.65 * (1 + e.skew * uu) : e.bot * prof ** 0.75;
          const lx = uu * e.hw;
          const x = e.c[0] + Math.cos(e.ang) * lx - Math.sin(e.ang) * v;
          const y = e.c[1] + Math.sin(e.ang) * lx + Math.cos(e.ang) * v;
          const [sx, sy] = P(x, y);
          if (i) ctx2d.lineTo(sx, sy);
          else ctx2d.moveTo(sx, sy);
        }
        ctx2d.stroke();
      }
    }
    const m = RIG.mouth;
    ctx2d.strokeStyle = '#ff6b6b';
    for (const c of [m.hi, m.lo]) {
      ctx2d.beginPath();
      for (let i = 0; i <= 40; i++) {
        const t = -1 + (i / 40) * 2;
        const [sx, sy] = P(m.cx + t * m.hw, c[0] + t * (c[1] + t * (c[2] + t * c[3])));
        if (i) ctx2d.lineTo(sx, sy);
        else ctx2d.moveTo(sx, sy);
      }
      ctx2d.stroke();
    }
  }
}

// Kết cấu phụ (1/4 cỡ ảnh): RGB = vùng sáng đã làm mờ (quầng sáng), A = độ sáng trung bình quanh điểm
// (để tìm điểm lấp lánh). Tự làm mờ bằng hộp lặp vì ctx.filter không có trên mọi trình duyệt.
export function makeGlow(img) {
  const w = 420;
  const h = Math.round((w * (img.naturalHeight || img.height)) / (img.naturalWidth || img.width));
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d', { willReadFrequently: true });
  ctx.drawImage(img, 0, 0, w, h);
  const src = ctx.getImageData(0, 0, w, h).data;
  const n = w * h;
  const bright = new Float32Array(n * 3);
  const lumi = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const r = src[i * 4] / 255;
    const g = src[i * 4 + 1] / 255;
    const b = src[i * 4 + 2] / 255;
    const L = 0.299 * r + 0.587 * g + 0.114 * b;
    lumi[i] = L;
    const k = Math.max(0, L - 0.55) / 0.45;
    bright[i * 3] = r * k * k;
    bright[i * 3 + 1] = g * k * k;
    bright[i * 3 + 2] = b * k * k;
  }
  for (let pass = 0; pass < 3; pass++) boxBlur(bright, w, h, 3, 6);
  for (let pass = 0; pass < 2; pass++) boxBlur(lumi, w, h, 1, 2);
  const data = new Uint8Array(n * 4);
  for (let i = 0; i < n; i++) {
    data[i * 4] = Math.min(255, bright[i * 3] * 255 * 1.6);
    data[i * 4 + 1] = Math.min(255, bright[i * 3 + 1] * 255 * 1.6);
    data[i * 4 + 2] = Math.min(255, bright[i * 3 + 2] * 255 * 1.6);
    data[i * 4 + 3] = Math.min(255, lumi[i] * 255);
  }
  return { w, h, data };
}

function boxBlur(a, w, h, ch, r) {
  const tmp = new Float32Array(a.length);
  const pass = (src, dst, len, count, step, lineStep) => {
    for (let line = 0; line < count; line++) {
      for (let c = 0; c < ch; c++) {
        let acc = 0;
        const base = line * lineStep;
        for (let i = -r; i <= r; i++) acc += src[base + clamp(i, 0, len - 1) * step + c];
        for (let i = 0; i < len; i++) {
          dst[base + i * step + c] = acc / (2 * r + 1);
          acc += src[base + clamp(i + r + 1, 0, len - 1) * step + c] - src[base + clamp(i - r, 0, len - 1) * step + c];
        }
      }
    }
  };
  pass(a, tmp, w, h, ch, w * ch);
  pass(tmp, a, h, w, w * ch, ch);
}
