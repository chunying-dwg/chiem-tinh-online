// Sân khấu 3D: phòng bói tối màu tím, bàn tròn phủ nhung, quả cầu pha lê, nến, vòng hoàng đạo,
// rèm, ghế tựa cao, bụi sáng; ánh sáng nến ấm + viền tím lạnh; bloom nhẹ.
// Đơn vị mét. Nhân vật ngồi sau bàn, nhìn về +z (phía máy quay).

import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { crescentGeometry } from './jewelry.js';

export const TABLE = { y: 0.74, r: 0.52 };
export const SEAT = { z: -0.74 };
export const BALL = { x: 0.3, z: 0.06, r: 0.085 };

const GOLD = new THREE.MeshStandardMaterial({ color: 0xd8b46a, metalness: 1, roughness: 0.32 });

function canvasTexture(w, h, draw, color = true) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  if (color) t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

function rng(seed) {
  let s = seed >>> 0 || 1;
  return () => {
    s ^= s << 13;
    s ^= s >>> 17;
    s ^= s << 5;
    return (s >>> 0) / 4294967296;
  };
}

function star(ctx, x, y, r1, r2, n = 4) {
  ctx.beginPath();
  for (let i = 0; i < n * 2; i++) {
    const r = i % 2 ? r2 : r1;
    const a = -Math.PI / 2 + (i * Math.PI) / n;
    ctx.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r);
  }
  ctx.closePath();
}

// Tên 12 cung và chòm sao (toạ độ chấm trong ô đơn vị) để vẽ lên vòng hoàng đạo.
const SIGNS = [
  ['Bạch Dương', [[0.2, 0.7], [0.5, 0.45], [0.75, 0.4], [0.85, 0.55]]],
  ['Kim Ngưu', [[0.15, 0.3], [0.4, 0.5], [0.55, 0.55], [0.7, 0.4], [0.85, 0.2], [0.55, 0.8]]],
  ['Song Tử', [[0.25, 0.2], [0.3, 0.5], [0.3, 0.85], [0.65, 0.2], [0.7, 0.5], [0.7, 0.85]]],
  ['Cự Giải', [[0.5, 0.2], [0.5, 0.5], [0.25, 0.8], [0.75, 0.75]]],
  ['Sư Tử', [[0.2, 0.35], [0.35, 0.2], [0.5, 0.3], [0.45, 0.55], [0.7, 0.6], [0.85, 0.8]]],
  ['Xử Nữ', [[0.15, 0.3], [0.35, 0.4], [0.5, 0.35], [0.6, 0.6], [0.8, 0.7], [0.45, 0.8]]],
  ['Thiên Bình', [[0.2, 0.7], [0.5, 0.25], [0.8, 0.7], [0.35, 0.75], [0.65, 0.75]]],
  ['Bọ Cạp', [[0.15, 0.25], [0.3, 0.35], [0.45, 0.5], [0.55, 0.7], [0.75, 0.8], [0.85, 0.65]]],
  ['Nhân Mã', [[0.2, 0.8], [0.4, 0.55], [0.6, 0.4], [0.8, 0.2], [0.6, 0.7], [0.75, 0.5]]],
  ['Ma Kết', [[0.2, 0.3], [0.45, 0.65], [0.8, 0.35], [0.65, 0.75]]],
  ['Bảo Bình', [[0.15, 0.4], [0.3, 0.3], [0.45, 0.45], [0.6, 0.35], [0.75, 0.5], [0.5, 0.8]]],
  ['Song Ngư', [[0.15, 0.25], [0.3, 0.45], [0.5, 0.6], [0.7, 0.45], [0.85, 0.25], [0.5, 0.85]]],
];

function zodiacTexture() {
  return canvasTexture(1024, 1024, (ctx, w) => {
    const c = w / 2;
    ctx.clearRect(0, 0, w, w);
    ctx.strokeStyle = '#f2d189';
    ctx.fillStyle = '#f2d189';
    ctx.shadowColor = 'rgba(255, 210, 130, 0.8)';
    ctx.shadowBlur = 8;
    for (const [r, lw] of [[500, 4], [488, 1.5], [390, 2.5], [250, 2], [238, 1], [120, 1.5]]) {
      ctx.lineWidth = lw;
      ctx.beginPath();
      ctx.arc(c, c, r, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.lineWidth = 1.5;
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      ctx.beginPath();
      ctx.moveTo(c + Math.cos(a) * 250, c + Math.sin(a) * 250);
      ctx.lineTo(c + Math.cos(a) * 488, c + Math.sin(a) * 488);
      ctx.stroke();
    }
    for (let i = 0; i < 72; i++) {
      const a = (i / 72) * Math.PI * 2;
      ctx.beginPath();
      ctx.moveTo(c + Math.cos(a) * 488, c + Math.sin(a) * 488);
      ctx.lineTo(c + Math.cos(a) * (i % 6 ? 476 : 466), c + Math.sin(a) * (i % 6 ? 476 : 466));
      ctx.stroke();
    }
    SIGNS.forEach(([name, pts], i) => {
      const a = ((i + 0.5) / 12) * Math.PI * 2;
      ctx.save();
      ctx.translate(c + Math.cos(a) * 320, c + Math.sin(a) * 320);
      ctx.rotate(a + Math.PI / 2);
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      pts.forEach(([x, y], k) => (k ? ctx.lineTo((x - 0.5) * 110, (y - 0.5) * 110) : ctx.moveTo((x - 0.5) * 110, (y - 0.5) * 110)));
      ctx.stroke();
      for (const [x, y] of pts) {
        star(ctx, (x - 0.5) * 110, (y - 0.5) * 110, 6, 2);
        ctx.fill();
      }
      ctx.font = '600 24px "Cormorant Garamond", Georgia, serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(name, 0, -118);
      ctx.restore();
    });
    star(ctx, c, c, 60, 14, 8);
    ctx.fill();
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2 + Math.PI / 12;
      star(ctx, c + Math.cos(a) * 185, c + Math.sin(a) * 185, 9, 3);
      ctx.fill();
    }
  });
}

function velvetTexture() {
  return canvasTexture(1024, 1024, (ctx, w) => {
    ctx.fillStyle = '#2b1858';
    ctx.fillRect(0, 0, w, w);
    const r = rng(5);
    for (let i = 0; i < 3000; i++) {
      ctx.fillStyle = `rgba(${20 + r() * 40}, ${10 + r() * 20}, ${60 + r() * 60}, 0.08)`;
      ctx.fillRect(r() * w, r() * w, 2 + r() * 10, 2 + r() * 10);
    }
    // Sao vàng thêu thưa trên mặt khăn.
    ctx.fillStyle = 'rgba(232, 196, 120, 0.55)';
    for (let i = 0; i < 70; i++) {
      star(ctx, r() * w, r() * w, 3 + r() * 6, 1 + r() * 1.5, r() < 0.3 ? 8 : 4);
      ctx.fill();
    }
  });
}

function wallTexture() {
  return canvasTexture(1024, 512, (ctx, w, h) => {
    const g = ctx.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, '#120b2a');
    g.addColorStop(1, '#1d1240');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
    const r = rng(9);
    for (let i = 0; i < 900; i++) {
      ctx.fillStyle = `rgba(${200 + r() * 55}, ${190 + r() * 50}, 255, ${0.2 + r() * 0.6})`;
      const s = r() < 0.95 ? 0.6 + r() * 0.8 : 1.5 + r() * 1.5;
      ctx.beginPath();
      ctx.arc(r() * w, r() * h, s, 0, Math.PI * 2);
      ctx.fill();
    }
  });
}

// Ngọn lửa: hình giọt nước sáng ở lõi, rung theo thời gian.
const FLAME_VERT = `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;
const FLAME_FRAG = `uniform float uTime; uniform float uSeed; varying vec2 vUv;
void main(){
  vec2 p = vUv - vec2(0.5, 0.18);
  float sway = sin(uTime * 7.0 + uSeed) * 0.04 * vUv.y + sin(uTime * 13.0 + uSeed * 2.0) * 0.015 * vUv.y;
  p.x -= sway;
  float w = mix(0.22, 0.02, smoothstep(0.0, 0.85, p.y + 0.18));
  float d = length(vec2(p.x / max(w, 0.01), (p.y < 0.0 ? p.y * 3.2 : p.y * 1.15)));
  float a = smoothstep(1.0, 0.0, d);
  vec3 col = mix(vec3(1.0, 0.45, 0.12), vec3(1.0, 0.92, 0.7), smoothstep(0.2, 0.9, a));
  col = mix(col, vec3(0.35, 0.45, 1.0), smoothstep(0.08, -0.12, p.y) * 0.6);
  gl_FragColor = vec4(col * a * 2.6, a);
}`;

// Lõi quả cầu: tinh vân xoáy chậm và các đốm sao (cộng sáng).
const NEBULA_VERT = `varying vec3 vPos; varying vec3 vN; void main(){ vPos = position; vN = normalize(normalMatrix * normal); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;
const NEBULA_FRAG = `uniform float uTime; uniform float uBoost; varying vec3 vPos; varying vec3 vN;
float h(vec3 p){ return fract(sin(dot(p, vec3(12.9898, 78.233, 37.719))) * 43758.5453); }
float n3(vec3 p){ vec3 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f);
  return mix(mix(mix(h(i), h(i+vec3(1,0,0)), f.x), mix(h(i+vec3(0,1,0)), h(i+vec3(1,1,0)), f.x), f.y),
             mix(mix(h(i+vec3(0,0,1)), h(i+vec3(1,0,1)), f.x), mix(h(i+vec3(0,1,1)), h(i+vec3(1,1,1)), f.x), f.y), f.z); }
void main(){
  vec3 p = normalize(vPos);
  float a = uTime * 0.15;
  p.xz = mat2(cos(a), -sin(a), sin(a), cos(a)) * p.xz;
  float n = n3(p * 3.0 + uTime * 0.05) * 0.6 + n3(p * 7.0 - uTime * 0.08) * 0.4;
  float stars = step(0.985, h(floor(p * 60.0))) * (0.6 + 0.4 * sin(uTime * 3.0 + h(floor(p * 60.0)) * 30.0));
  float rim = pow(1.0 - abs(vN.z), 1.5);
  vec3 col = mix(vec3(0.25, 0.12, 0.6), vec3(0.75, 0.55, 1.0), n) * (0.35 + 0.65 * n) * (0.6 + rim);
  col += vec3(1.0, 0.95, 1.0) * stars * 1.5;
  gl_FragColor = vec4(col * (0.55 + 1.2 * uBoost), 1.0);
}`;

export class Stage3D {
  constructor(canvas) {
    const r = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    // Giới hạn tổng số điểm ảnh; tự hạ thêm nếu máy không giữ nổi nhịp khung hình (xem adapt()).
    this.maxPixels = 1_800_000;
    this.slow = 0;
    if ('transmissionResolutionScale' in r) r.transmissionResolutionScale = 0.5;
    r.outputColorSpace = THREE.SRGBColorSpace;
    r.toneMapping = THREE.ACESFilmicToneMapping;
    r.toneMappingExposure = 0.95;
    r.shadowMap.enabled = true;
    r.shadowMap.type = THREE.PCFShadowMap;
    this.renderer = r;
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x0a0720);
    this.scene.fog = new THREE.FogExp2(0x140d30, 0.12);
    const pmrem = new THREE.PMREMGenerator(r);
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    this.scene.environmentIntensity = 0.22;
    this.camera = new THREE.PerspectiveCamera(30, 1, 0.05, 30);
    // Góc máy: cận người đọc bài, và nhìn xuống bàn khi lật bài. Máy quay trượt mượt giữa các góc.
    this.shots = {
      portrait: { target: new THREE.Vector3(0, 1.0, -0.42), dir: new THREE.Vector3(0, 0.15, 1), dist: 1.95 },
      table: { target: new THREE.Vector3(0, 0.9, -0.3), dir: new THREE.Vector3(0, 0.62, 1), dist: 1.55 },
    };
    this.shot = 'portrait';
    this.camPos = new THREE.Vector3();
    this.camTarget = new THREE.Vector3();
    this.snap = true;
    this.flames = [];
    this.magic = 0;
    this.build();
    // Khử răng cưa 4 mẫu ngay trong bộ hậu kỳ (mép tóc, mi và lá bài dùng alpha-to-coverage).
    this.composer = new EffectComposer(r, new THREE.WebGLRenderTarget(1, 1, { samples: 4, type: THREE.HalfFloatType }));
    this.composer.addPass(new RenderPass(this.scene, this.camera));
    this.bloom = new UnrealBloomPass(new THREE.Vector2(256, 256), 0.32, 0.5, 0.92);
    this.composer.addPass(this.bloom);
    this.composer.addPass(new OutputPass());
  }

  build() {
    const s = this.scene;
    // Ánh sáng.
    s.add(new THREE.HemisphereLight(0x6e5bb0, 0x120a22, 0.38));
    const key = new THREE.SpotLight(0xffc89a, 7, 6, 0.5, 0.75, 1.6);
    key.position.set(-1.1, 2.0, 1.0);
    key.target.position.set(0, 0.95, -0.4);
    key.castShadow = true;
    key.shadow.mapSize.set(1024, 1024);
    key.shadow.bias = -0.0002;
    key.shadow.normalBias = 0.02;
    key.shadow.radius = 4;
    s.add(key, key.target);
    this.key = key;
    const rim = new THREE.DirectionalLight(0xb7a2ff, 1.6);
    rim.position.set(1.6, 2.4, -2.6);
    s.add(rim);
    const fill = new THREE.DirectionalLight(0xffe2d6, 0.35);
    fill.position.set(0.4, 1.4, 2.5);
    s.add(fill);

    // Tường, sàn, rèm.
    const wall = new THREE.Mesh(new THREE.PlaneGeometry(9, 4.5), new THREE.MeshStandardMaterial({ map: wallTexture(), roughness: 1 }));
    wall.position.set(0, 2.1, -2.4);
    s.add(wall);
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(10, 10), new THREE.MeshStandardMaterial({ color: 0x150c24, roughness: 0.9 }));
    floor.rotation.x = -Math.PI / 2;
    floor.receiveShadow = true;
    s.add(floor);
    const curtainMat = new THREE.MeshPhysicalMaterial({ color: 0x3b2672, roughness: 0.75, sheen: 1, sheenRoughness: 0.4, sheenColor: new THREE.Color(0xb59cff), side: THREE.DoubleSide });
    for (const side of [-1, 1]) {
      const g = new THREE.PlaneGeometry(1.5, 4, 90, 1);
      const pos = g.attributes.position;
      for (let i = 0; i < pos.count; i++) {
        const x = pos.getX(i);
        pos.setZ(i, Math.sin(x * 14) * 0.06 + Math.sin(x * 31) * 0.015);
      }
      g.computeVertexNormals();
      const c = new THREE.Mesh(g, curtainMat);
      c.position.set(side * 2.05, 2.0, -2.2);
      s.add(c);
    }

    // Vòng hoàng đạo phát sáng sau lưng.
    this.wheel = new THREE.Mesh(
      new THREE.CircleGeometry(0.95, 96),
      new THREE.MeshBasicMaterial({ map: zodiacTexture(), transparent: true, color: new THREE.Color(1.6, 1.35, 1.0), depthWrite: false, fog: false }),
    );
    this.wheel.position.set(0.95, 1.75, -2.3);
    s.add(this.wheel);

    // Ghế tựa cao chạm hoa văn.
    const back = new THREE.Shape();
    back.moveTo(-0.32, 0);
    back.lineTo(-0.32, 0.75);
    back.quadraticCurveTo(-0.3, 1.02, 0, 1.12);
    back.quadraticCurveTo(0.3, 1.02, 0.32, 0.75);
    back.lineTo(0.32, 0);
    back.closePath();
    const chair = new THREE.Mesh(new THREE.ExtrudeGeometry(back, { depth: 0.06, bevelEnabled: true, bevelSize: 0.015, bevelThickness: 0.015, bevelSegments: 3 }), new THREE.MeshPhysicalMaterial({ color: 0x2a1446, roughness: 0.6, sheen: 0.6, sheenColor: new THREE.Color(0x9a7cff) }));
    chair.position.set(0, 0.48, SEAT.z - 0.3);
    chair.castShadow = true;
    s.add(chair);
    // Trăng khuyết vàng trên đỉnh ghế.
    const moon = new THREE.Mesh(crescentGeometry(0.085, 0.05, 0.012), GOLD);
    moon.rotation.z = Math.PI * 0.15;
    moon.position.set(0, 1.5, SEAT.z - 0.2);
    moon.castShadow = true;
    s.add(moon);

    // Bàn tròn phủ khăn nhung có viền vàng.
    const prof = [];
    for (let i = 0; i <= 10; i++) prof.push(new THREE.Vector2((i / 10) * TABLE.r, TABLE.y));
    for (let i = 1; i <= 6; i++) {
      const a = (i / 6) * Math.PI * 0.5;
      prof.push(new THREE.Vector2(TABLE.r + Math.sin(a) * 0.03, TABLE.y - (1 - Math.cos(a)) * 0.03 - i * 0.004));
    }
    prof.push(new THREE.Vector2(TABLE.r + 0.06, 0.0));
    // Đi từ mép dưới lên tâm để mặt lưới quay ra ngoài (nhìn từ trên thấy mặt khăn).
    const clothGeo = new THREE.LatheGeometry(prof.reverse(), 160);
    const cp = clothGeo.attributes.position;
    for (let i = 0; i < cp.count; i++) {
      const x = cp.getX(i);
      const y = cp.getY(i);
      const z = cp.getZ(i);
      const depth = THREE.MathUtils.clamp((TABLE.y - 0.05 - y) / TABLE.y, 0, 1);
      if (depth > 0) {
        const a = Math.atan2(z, x);
        const k = 1 + (Math.sin(a * 11) * 0.035 + Math.sin(a * 23 + 1) * 0.012) * depth;
        cp.setX(i, x * k);
        cp.setZ(i, z * k);
      }
    }
    clothGeo.computeVertexNormals();
    const velvet = velvetTexture();
    velvet.wrapS = velvet.wrapT = THREE.RepeatWrapping;
    velvet.repeat.set(2, 2);
    const cloth = new THREE.Mesh(clothGeo, new THREE.MeshPhysicalMaterial({ map: velvet, roughness: 0.9, sheen: 0.55, sheenRoughness: 0.45, sheenColor: new THREE.Color(0x9c7fe0) }));
    cloth.receiveShadow = true;
    cloth.castShadow = true;
    s.add(cloth);
    this.cloth = cloth;
    const fringe = new THREE.Mesh(new THREE.TorusGeometry(TABLE.r + 0.012, 0.006, 10, 160), GOLD);
    fringe.rotation.x = Math.PI / 2;
    fringe.position.y = TABLE.y - 0.012;
    s.add(fringe);

    // Quả cầu pha lê trên đế vàng, lõi tinh vân và đèn tím bên trong.
    const ball = new THREE.Group();
    ball.position.set(BALL.x, TABLE.y, BALL.z);
    const stand = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.065, 0.03, 48), GOLD);
    stand.position.y = 0.015;
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.052, 0.008, 12, 48), GOLD);
    ring.rotation.x = Math.PI / 2;
    ring.position.y = 0.035;
    stand.castShadow = ring.castShadow = true;
    const glass = new THREE.Mesh(
      new THREE.SphereGeometry(BALL.r, 64, 48),
      new THREE.MeshPhysicalMaterial({ transmission: 1, thickness: 0.12, roughness: 0.02, ior: 1.45, color: 0xefe8ff, attenuationColor: new THREE.Color(0xb8a2ff), attenuationDistance: 0.5, iridescence: 0.25, envMapIntensity: 1.2 }),
    );
    glass.position.y = 0.035 + BALL.r;
    this.nebula = new THREE.Mesh(
      new THREE.SphereGeometry(BALL.r * 0.78, 48, 32),
      new THREE.ShaderMaterial({ vertexShader: NEBULA_VERT, fragmentShader: NEBULA_FRAG, uniforms: { uTime: { value: 0 }, uBoost: { value: 0 } }, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }),
    );
    this.nebula.position.copy(glass.position);
    this.ballLight = new THREE.PointLight(0x8f74ff, 0.25, 1.2, 2);
    this.ballLight.position.copy(glass.position);
    ball.add(stand, ring, this.nebula, glass, this.ballLight);
    s.add(ball);

    // Ba ngọn nến bên trái.
    const wax = new THREE.MeshStandardMaterial({ color: 0xb9aa90, roughness: 0.65, emissive: 0x2a1204, emissiveIntensity: 0.15 });
    const candles = [[-0.34, -0.02, 0.13], [-0.28, 0.05, 0.09], [-0.39, 0.09, 0.16]];
    const plate = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.1, 0.012, 48), GOLD);
    plate.position.set(-0.34, TABLE.y + 0.006, 0.04);
    plate.receiveShadow = true;
    s.add(plate);
    candles.forEach(([x, z, h], i) => {
      const c = new THREE.Mesh(new THREE.CylinderGeometry(0.019, 0.021, h, 24), wax);
      c.position.set(x, TABLE.y + 0.012 + h / 2, z);
      c.castShadow = true;
      s.add(c);
      const flame = new THREE.Mesh(
        new THREE.PlaneGeometry(0.034, 0.075),
        new THREE.ShaderMaterial({ vertexShader: FLAME_VERT, fragmentShader: FLAME_FRAG, uniforms: { uTime: { value: 0 }, uSeed: { value: i * 3.1 } }, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }),
      );
      flame.position.set(x, TABLE.y + 0.012 + h + 0.03, z);
      s.add(flame);
      this.flames.push(flame);
    });
    this.candleLight = new THREE.PointLight(0xffa35c, 0.9, 3, 2);
    this.candleLight.position.set(-0.34, TABLE.y + 0.24, 0.04);
    s.add(this.candleLight);

    // Bụi sáng lơ lửng.
    const n = 260;
    const pos = new Float32Array(n * 3);
    const r = rng(3);
    for (let i = 0; i < n; i++) {
      pos[i * 3] = (r() - 0.5) * 3.2;
      pos[i * 3 + 1] = 0.6 + r() * 1.9;
      pos[i * 3 + 2] = -2 + r() * 2.6;
    }
    const dustGeo = new THREE.BufferGeometry();
    dustGeo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    const dustTex = canvasTexture(64, 64, (ctx) => {
      const g = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
      g.addColorStop(0, 'rgba(255,240,220,1)');
      g.addColorStop(0.3, 'rgba(255,220,180,0.35)');
      g.addColorStop(1, 'rgba(255,220,180,0)');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, 64, 64);
    });
    this.dust = new THREE.Points(dustGeo, new THREE.PointsMaterial({ map: dustTex, size: 0.018, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, color: 0xffd9b0, opacity: 0.7 }));
    s.add(this.dust);
  }

  // Vị trí máy quay cho một góc máy, tính theo tỉ lệ màn hình: màn dọc lùi xa và mở rộng góc nhìn để vẫn thấy đủ bàn.
  shotPose(name) {
    const s = this.shots[name] ?? this.shots.portrait;
    const aspect = this.camera.aspect || 1;
    const portrait = aspect < 1;
    const dist = s.dist * (portrait ? 1.05 + (1 - aspect) * 0.65 : aspect < 1.4 ? 1.12 : 1);
    return { target: s.target.clone(), pos: s.target.clone().addScaledVector(s.dir.clone().normalize(), dist), fov: portrait ? 44 : 30 };
  }

  setShot(name) {
    this.shot = name;
  }

  resize(w, h) {
    this.size = [w, h];
    const dpr = Math.min(globalThis.devicePixelRatio || 1, 2, Math.sqrt(this.maxPixels / Math.max(1, w * h)));
    this.renderer.setPixelRatio(dpr);
    this.composer.setPixelRatio(dpr);
    this.renderer.setSize(w, h, false);
    this.composer.setSize(w, h);
    this.bloom.resolution.set(w / 2, h / 2);
    this.camera.aspect = w / h;
    const p = this.shotPose(this.shot);
    this.camera.fov = p.fov;
    this.camera.updateProjectionMatrix();
    if (this.snap) {
      this.camPos.copy(p.pos);
      this.camTarget.copy(p.target);
      this.snap = false;
    }
    this.applyCamera();
  }

  applyCamera() {
    this.camera.position.copy(this.camPos);
    this.camera.lookAt(this.camTarget);
  }

  update(t, dt) {
    const p = this.shotPose(this.shot);
    const k = 1 - Math.exp(-dt * 2.2);
    this.camPos.lerp(p.pos, k);
    this.camTarget.lerp(p.target, k);
    this.applyCamera();
    for (const f of this.flames) {
      f.material.uniforms.uTime.value = t;
      f.lookAt(this.camera.position.x, f.position.y, this.camera.position.z);
    }
    const flick = 1 + 0.12 * Math.sin(t * 9.1) * Math.sin(t * 4.3 + 1) + 0.05 * Math.sin(t * 23.7);
    this.candleLight.intensity = 0.9 * flick;
    this.key.intensity = 7 * (0.96 + 0.04 * flick);
    this.nebula.material.uniforms.uTime.value = t;
    this.nebula.material.uniforms.uBoost.value = this.magic;
    this.ballLight.intensity = 0.25 + 1.4 * this.magic;
    this.wheel.rotation.z = t * 0.03;
    const dust = this.dust.geometry.attributes.position;
    for (let i = 0; i < dust.count; i++) {
      let y = dust.getY(i) + dt * 0.012 * (1 + (i % 5) * 0.3);
      if (y > 2.6) y = 0.6;
      dust.setY(i, y);
      dust.setX(i, dust.getX(i) + Math.sin(t * 0.3 + i) * dt * 0.004);
    }
    dust.needsUpdate = true;
  }

  render() {
    this.composer.render();
  }

  // Khung hình chậm hơn ~40 khung/giây kéo dài 1,5 giây thì hạ độ phân giải 20% (tối thiểu 0,5 triệu điểm ảnh).
  adapt(dt) {
    if (dt <= 0 || !this.size) return;
    this.slow = dt > 0.025 ? this.slow + dt : Math.max(0, this.slow - dt * 0.5);
    if (this.slow > 1.5 && this.maxPixels > 500_000) {
      this.maxPixels = Math.max(500_000, this.maxPixels * 0.8);
      this.slow = 0;
      this.resize(...this.size);
    }
  }
}
