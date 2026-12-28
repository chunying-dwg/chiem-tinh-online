// Tạo dáng nhân vật mỗi khung hình (không dùng hoạt cảnh dựng sẵn):
// ngồi, nghiêng người tới bàn, thở, quay đầu và mắt nhìn theo mục tiêu,
// IK hai xương cho cánh tay (trục khuỷu khớp với mặt phẳng IK), hướng lòng bàn tay, co ngón theo dáng tay,
// và biểu cảm khuôn mặt (chớp mắt, cười, khẩu hình).
// Mọi phép đo hướng xương lấy từ hình học lúc nạp nên dùng được cho rig khác (Mixamo, CC4…).

import * as THREE from 'three';

const UP = new THREE.Vector3(0, 1, 0);
const _v1 = new THREE.Vector3();
const _v2 = new THREE.Vector3();
const _v3 = new THREE.Vector3();
const _q1 = new THREE.Quaternion();
const _q2 = new THREE.Quaternion();
const _m1 = new THREE.Matrix4();
const _m2 = new THREE.Matrix4();

const FINGERS = ['Thumb', 'Index', 'Middle', 'Ring', 'Little'];

// Dáng ngón: [đốt 1, đốt 2, đốt 3] (radian, dương là co vào lòng bàn tay) và độ xoè đốt 1.
export const HAND_POSES = {
  relaxed: { Thumb: [0.15, 0.2, 0.15], Index: [0.22, 0.32, 0.22], Middle: [0.28, 0.38, 0.26], Ring: [0.34, 0.44, 0.3], Little: [0.4, 0.5, 0.34], spread: 0.04 },
  flat: { Thumb: [0.02, 0.06, 0.06], Index: [0.04, 0.08, 0.06], Middle: [0.05, 0.08, 0.06], Ring: [0.06, 0.1, 0.08], Little: [0.08, 0.12, 0.1], spread: 0.1 },
  hold: { Thumb: [0.35, 0.3, 0.25], Index: [0.4, 0.55, 0.35], Middle: [0.42, 0.58, 0.36], Ring: [0.45, 0.6, 0.38], Little: [0.5, 0.62, 0.4], spread: 0.02 },
  pinch: { Thumb: [0.45, 0.35, 0.3], Index: [0.55, 0.55, 0.35], Middle: [0.7, 0.9, 0.6], Ring: [0.8, 1.0, 0.7], Little: [0.85, 1.0, 0.7], spread: -0.02 },
  present: { Thumb: [-0.1, 0.05, 0.05], Index: [0.06, 0.08, 0.05], Middle: [0.08, 0.1, 0.06], Ring: [0.1, 0.12, 0.08], Little: [0.12, 0.14, 0.1], spread: 0.16 },
  point: { Thumb: [0.4, 0.35, 0.3], Index: [0.02, 0.04, 0.02], Middle: [1.1, 1.3, 0.9], Ring: [1.15, 1.35, 0.9], Little: [1.2, 1.35, 0.9], spread: 0 },
};

function basis(dir, axis, out) {
  const a = _v1.copy(dir).normalize();
  const b = _v2.copy(axis).addScaledVector(a, -a.dot(axis)).normalize();
  const c = _v3.crossVectors(a, b);
  return out.makeBasis(a, b, c);
}

// Phép quay đưa cặp (dir1, axis1) về (dir2, axis2).
function rotationBetween(dir1, axis1, dir2, axis2, out) {
  basis(dir1, axis1, _m1);
  basis(dir2, axis2, _m2);
  _m1.transpose();
  _m2.multiply(_m1);
  return out.setFromRotationMatrix(_m2);
}

function worldQuat(o, out) {
  return o.getWorldQuaternion(out);
}

// Đặt hướng thế giới cho xương, quy đổi về hệ cục bộ của xương cha.
function setWorldQuat(bone, qWorld) {
  const parentQ = bone.parent ? worldQuat(bone.parent, _q2).invert() : _q2.identity();
  bone.quaternion.copy(parentQ.multiply(qWorld));
  bone.updateMatrixWorld(true);
}

function rotateWorld(bone, axis, angle) {
  const qw = worldQuat(bone, new THREE.Quaternion());
  const r = new THREE.Quaternion().setFromAxisAngle(axis, angle);
  setWorldQuat(bone, r.multiply(qw));
}

export class Body {
  constructor(avatar) {
    this.av = avatar;
    this.b = avatar.bones;
    this.root = avatar.root;
    this.measure();
    this.hands = {
      left: { pos: new THREE.Vector3(), dir: new THREE.Vector3(0, 0, 1), normal: new THREE.Vector3(0, -1, 0), pose: { relaxed: 1 }, pole: new THREE.Vector3(1, -0.6, -0.5) },
      right: { pos: new THREE.Vector3(), dir: new THREE.Vector3(0, 0, 1), normal: new THREE.Vector3(0, -1, 0), pose: { relaxed: 1 }, pole: new THREE.Vector3(-1, -0.6, -0.5) },
    };
    this.look = { yaw: 0, pitch: 0, target: new THREE.Vector3(0, 1.2, 2) };
    this.lean = 0.36; // radian tổng của cột sống khi nghiêng tới bàn
    this.autoLean = 0; // nghiêng thêm khi tay phải với tới chỗ xa
    this.seatY = 0.5;
    this.face = {};
    this.debug = false;
  }

  // Đo hướng xương, trục khuỷu, pháp tuyến lòng bàn tay, trục co ngón ở tư thế gốc, lưu trong hệ cục bộ của từng xương.
  measure() {
    const b = this.b;
    this.root.updateMatrixWorld(true);
    const wp = (bone) => bone.getWorldPosition(new THREE.Vector3());
    const toLocal = (bone, v) => v.clone().applyQuaternion(worldQuat(bone, new THREE.Quaternion()).invert()).normalize();
    this.arms = {};
    for (const side of ['left', 'right']) {
      const ua = b[`${side}UpperArm`];
      const fa = b[`${side}LowerArm`];
      const hand = b[`${side}Hand`];
      const S = wp(ua);
      const E = wp(fa);
      const W = wp(hand);
      const d1 = E.clone().sub(S);
      const d2 = W.clone().sub(E);
      let hinge = new THREE.Vector3().crossVectors(d1, d2);
      // Tay duỗi thẳng ở tư thế gốc: lấy trục khuỷu vuông góc với cánh tay và hướng lên.
      if (hinge.length() < 1e-4 * d1.length() * d2.length()) hinge = new THREE.Vector3().crossVectors(d1, UP);
      hinge.normalize();
      const mid = wp(b[`${side}Middle1`]);
      const idx = wp(b[`${side}Index1`]);
      const lit = wp(b[`${side}Little1`]);
      const fDir = mid.clone().sub(W).normalize();
      const across = idx.clone().sub(lit).normalize();
      const normal = side === 'right' ? new THREE.Vector3().crossVectors(across, fDir) : new THREE.Vector3().crossVectors(fDir, across);
      normal.normalize();
      const fingers = {};
      for (const f of FINGERS) {
        const chain = [1, 2, 3].map((j) => b[`${side}${f}${j}`]).filter(Boolean);
        fingers[f] = chain.map((bone, j) => {
          const next = chain[j + 1];
          const p0 = wp(bone);
          const dir = next ? wp(next).sub(p0) : p0.clone().sub(wp(chain[j - 1] ?? hand));
          const bend = new THREE.Vector3().crossVectors(dir, normal).normalize();
          return { bone, bend: toLocal(bone, bend), spread: toLocal(bone, normal) };
        });
      }
      this.arms[side] = {
        L1: d1.length(),
        L2: d2.length(),
        uaDir: toLocal(ua, d1),
        uaHinge: toLocal(ua, hinge),
        faDir: toLocal(fa, d2),
        faHinge: toLocal(fa, hinge),
        handDir: toLocal(hand, fDir),
        handNormal: toLocal(hand, normal),
        fingers,
      };
    }
    const head = b.head;
    this.headFwd = toLocal(head, new THREE.Vector3(0, 0, 1));
    this.headUp = toLocal(head, UP);
    this.eyeFwd = {};
    for (const e of ['leftEye', 'rightEye']) if (b[e]) this.eyeFwd[e] = toLocal(b[e], new THREE.Vector3(0, 0, 1));
    this.hipY = wp(b.hips).y - this.root.position.y;
    this.baseY = this.av.model.position.y;
    this.legs = {};
    for (const side of ['left', 'right']) {
      const th = b[`${side}UpperLeg`];
      const ca = b[`${side}LowerLeg`];
      if (!th || !ca) continue;
      const knee = wp(ca);
      const foot = ca.children[0] ? wp(ca.children[0]) : knee.clone().add(new THREE.Vector3(0, -0.4, 0));
      this.legs[side] = { thDir: toLocal(th, knee.clone().sub(wp(th))), caDir: toLocal(ca, foot.sub(knee)) };
    }
  }

  aim(bone, dirLocal, hingeLocal, dirWorld, hingeWorld) {
    const qw = worldQuat(bone, new THREE.Quaternion());
    const curDir = dirLocal.clone().applyQuaternion(qw);
    const curHinge = hingeLocal.clone().applyQuaternion(qw);
    const r = rotationBetween(curDir, curHinge, dirWorld, hingeWorld, new THREE.Quaternion());
    setWorldQuat(bone, r.multiply(qw));
  }

  aimSimple(bone, dirLocal, dirWorld) {
    const qw = worldQuat(bone, new THREE.Quaternion());
    const cur = dirLocal.clone().applyQuaternion(qw).normalize();
    const r = new THREE.Quaternion().setFromUnitVectors(cur, dirWorld.clone().normalize());
    setWorldQuat(bone, r.multiply(qw));
  }

  // Ngồi: hạ hông xuống ghế, đùi hướng ra trước, cẳng chân thả xuống.
  seat() {
    this.av.model.position.y = this.baseY + this.seatY - this.hipY;
    this.root.updateMatrixWorld(true);
    for (const side of ['left', 'right']) {
      const L = this.legs[side];
      if (!L) continue;
      const sx = side === 'left' ? 0.08 : -0.08;
      this.aimSimple(this.b[`${side}UpperLeg`], L.thDir, new THREE.Vector3(sx, -0.12, 1));
      this.aimSimple(this.b[`${side}LowerLeg`], L.caDir, new THREE.Vector3(sx * 0.5, -1, 0.15));
    }
  }

  spine(t, breath, sway) {
    const b = this.b;
    const right = new THREE.Vector3(1, 0, 0).applyQuaternion(this.root.quaternion);
    const parts = [[b.spine, 0.36], [b.chest, 0.36], [b.upperChest, 0.28]];
    for (const [bone, w] of parts) {
      if (!bone) continue;
      rotateWorld(bone, right, (this.lean + this.autoLean) * w + breath * 0.012 * w);
      rotateWorld(bone, UP, sway.yaw * w);
      rotateWorld(bone, new THREE.Vector3(0, 0, 1), sway.roll * w);
    }
    for (const side of ['left', 'right']) {
      const cl = b[`${side}Shoulder`];
      if (cl) rotateWorld(cl, new THREE.Vector3(0, 0, 1), (side === 'left' ? 1 : -1) * breath * 0.01);
    }
  }

  // Đầu nhìn mục tiêu: cổ gánh 35%, đầu 65%; giới hạn biên độ; cộng gật/nghiêng.
  head(dt, extra) {
    const b = this.b;
    const eye = this.eyeCenter(_v3.set(0, 0, 0)).clone();
    const d = this.look.target.clone().sub(eye).normalize();
    const fwd = this.headFwd.clone().applyQuaternion(worldQuat(b.head, _q1)).normalize();
    let yaw = Math.atan2(d.x, d.z) - Math.atan2(fwd.x, fwd.z);
    yaw = Math.atan2(Math.sin(yaw), Math.cos(yaw));
    let pitch = Math.asin(THREE.MathUtils.clamp(d.y, -1, 1)) - Math.asin(THREE.MathUtils.clamp(fwd.y, -1, 1));
    yaw = THREE.MathUtils.clamp(yaw, -1.0, 1.0);
    pitch = THREE.MathUtils.clamp(pitch, -0.55, 0.45);
    const k = 1 - Math.exp(-dt * 4);
    this.look.yaw += (yaw - this.look.yaw) * k;
    this.look.pitch += (pitch - this.look.pitch) * k;
    const right = new THREE.Vector3(1, 0, 0).applyQuaternion(this.root.quaternion);
    for (const [bone, w] of [[b.neck, 0.35], [b.head, 0.65]]) {
      if (!bone) continue;
      rotateWorld(bone, UP, this.look.yaw * w);
      // nod > 0 là cúi xuống, pitch > 0 là ngẩng lên.
      rotateWorld(bone, right, -(this.look.pitch - extra.nod) * w);
      const fwdNow = this.headFwd.clone().applyQuaternion(worldQuat(b.head, _q1));
      rotateWorld(bone, fwdNow, extra.roll * w);
    }
  }

  eyeCenter(out) {
    const b = this.b;
    if (b.leftEye && b.rightEye) return out.addVectors(b.leftEye.getWorldPosition(_v1), b.rightEye.getWorldPosition(_v2)).multiplyScalar(0.5);
    return b.head.getWorldPosition(out).add(new THREE.Vector3(0, 0.08, 0.08));
  }

  eyes(target, micro) {
    for (const e of ['leftEye', 'rightEye']) {
      const bone = this.b[e];
      if (!bone) continue;
      const p = bone.getWorldPosition(new THREE.Vector3());
      const d = target.clone().sub(p).normalize();
      const qw = worldQuat(bone, new THREE.Quaternion());
      const cur = this.eyeFwd[e].clone().applyQuaternion(qw).normalize();
      const r = new THREE.Quaternion().setFromUnitVectors(cur, d);
      const ang = 2 * Math.acos(THREE.MathUtils.clamp(r.w, -1, 1));
      const max = 0.42;
      if (ang > max) r.slerp(_q1.identity(), 1 - max / ang);
      const m = new THREE.Quaternion().setFromEuler(new THREE.Euler(micro.y, micro.x, 0));
      setWorldQuat(bone, m.multiply(r).multiply(qw));
    }
  }

  // IK hai xương: tính khuỷu theo cực (pole), đặt trục khuỷu vuông góc mặt phẳng vai-khuỷu-cổ tay.
  arm(side) {
    const A = this.arms[side];
    const H = this.hands[side];
    const b = this.b;
    const ua = b[`${side}UpperArm`];
    const fa = b[`${side}LowerArm`];
    const hand = b[`${side}Hand`];
    const S = ua.getWorldPosition(new THREE.Vector3());
    const T = H.pos.clone();
    const D = T.clone().sub(S);
    const maxLen = (A.L1 + A.L2) * 0.999;
    const minLen = Math.abs(A.L1 - A.L2) + 0.01;
    let d = D.length();
    if (d > maxLen) {
      D.setLength(maxLen);
      d = maxLen;
      T.copy(S).add(D);
    } else if (d < minLen) {
      D.setLength(minLen);
      d = minLen;
      T.copy(S).add(D);
    }
    const dir = D.clone().normalize();
    const cosA = THREE.MathUtils.clamp((A.L1 * A.L1 + d * d - A.L2 * A.L2) / (2 * A.L1 * d), -1, 1);
    const sinA = Math.sqrt(1 - cosA * cosA);
    const pole = H.pole.clone().applyQuaternion(this.root.quaternion);
    const pd = pole.addScaledVector(dir, -pole.dot(dir)).normalize();
    const E = S.clone().addScaledVector(dir, A.L1 * cosA).addScaledVector(pd, A.L1 * sinA);
    const upper = E.clone().sub(S);
    const lower = T.clone().sub(E);
    const hinge = new THREE.Vector3().crossVectors(upper, lower).normalize();
    this.aim(ua, A.uaDir, A.uaHinge, upper, hinge);
    this.aim(fa, A.faDir, A.faHinge, lower, hinge);
    this.aim(hand, A.handDir, A.handNormal, H.dir, H.normal);
    this.fingers(side);
  }

  fingers(side) {
    const A = this.arms[side];
    const pose = this.hands[side].pose;
    let total = 0;
    for (const w of Object.values(pose)) total += w;
    for (const f of FINGERS) {
      const joints = A.fingers[f];
      for (let j = 0; j < joints.length; j++) {
        let curl = 0;
        let spread = 0;
        for (const [name, w] of Object.entries(pose)) {
          const P = HAND_POSES[name];
          if (!P || !w) continue;
          curl += (P[f][j] ?? 0) * (w / total);
          if (j === 0) spread += (f === 'Thumb' ? -P.spread * 2 : P.spread * (FINGERS.indexOf(f) - 2) * 0.5) * (w / total);
        }
        const { bone, bend, spread: sAxis } = joints[j];
        const q = new THREE.Quaternion().setFromAxisAngle(bend, curl);
        if (spread) q.multiply(new THREE.Quaternion().setFromAxisAngle(sAxis, spread));
        bone.quaternion.multiply(q);
      }
    }
  }

  // Tay không với tới mục tiêu thì nghiêng người thêm (áp dụng mượt ở các khung sau); thừa tầm thì ngả về.
  reach(dt) {
    let need = -1;
    for (const side of ['left', 'right']) {
      const A = this.arms[side];
      const S = this.b[`${side}UpperArm`].getWorldPosition(_v1);
      const d = S.distanceTo(this.hands[side].pos);
      need = Math.max(need, (d - (A.L1 + A.L2) * 0.96) / 0.42);
    }
    const want = THREE.MathUtils.clamp(this.autoLean + (need > 0 ? need : need * 0.5), 0, 0.42);
    this.autoLean += (want - this.autoLean) * (1 - Math.exp(-dt * 5));
  }

  // Một khung hình: tư thế gốc → ngồi → cột sống → đầu/mắt → tay → ngón → khuôn mặt.
  update(dt, t, s) {
    this.av.resetPose();
    this.seat();
    this.spine(t, s.breath, s.sway);
    this.head(dt, s);
    this.eyes(s.eyeTarget ?? this.look.target, s.micro ?? { x: 0, y: 0 });
    this.reach(dt);
    this.arm('left');
    this.arm('right');
    this.av.root.updateMatrixWorld(true);
    for (const [k, v] of Object.entries(s.morphs ?? {})) this.av.setMorph(k, v);
  }
}
