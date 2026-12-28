// Trang sức theo concept: dây vàng trên trán có trăng khuyết và giọt thạch anh tím, vòng cổ có mặt thạch anh.
// Vị trí lấy bằng tia chiếu vào bề mặt da ở tư thế gốc rồi gắn vào xương đầu/cổ, nên đi theo khi cô ấy cử động.

import * as THREE from 'three';

export const GOLD = new THREE.MeshStandardMaterial({ color: 0xe2bc72, metalness: 1, roughness: 0.24, envMapIntensity: 1.4 });
export const AMETHYST = new THREE.MeshPhysicalMaterial({
  color: 0x8f5cf2, roughness: 0.06, metalness: 0, clearcoat: 1, clearcoatRoughness: 0.05,
  iridescence: 0.35, emissive: 0x2c0f66, emissiveIntensity: 0.7, envMapIntensity: 2,
});

// Trăng lưỡi liềm đùn khối: đường tròn ngoài trừ đường tròn lệch sang phải.
export function crescentGeometry(r, off, depth) {
  const s = new THREE.Shape();
  const h = Math.sqrt(Math.max(0, r * r - (off / 2) ** 2));
  const a1 = Math.atan2(h, off / 2);
  const a2 = Math.atan2(-h, off / 2) + Math.PI * 2;
  const b1 = Math.atan2(-h, -off / 2);
  const b2 = Math.atan2(h, -off / 2);
  s.absarc(0, 0, r, a1, a2, false);
  s.absarc(off, 0, r, b1, b2, true);
  const g = new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: true, bevelSize: depth * 0.35, bevelThickness: depth * 0.35, bevelSegments: 3, curveSegments: 32 });
  g.center();
  return g;
}

function gem(size) {
  const g = new THREE.OctahedronGeometry(size, 0);
  g.scale(0.7, 1.25, 0.5);
  return new THREE.Mesh(g, AMETHYST);
}

// Gắn obj (dựng theo mét, toạ độ thế giới) vào xương mà vẫn giữ nguyên vị trí thế giới lúc gắn.
function attach(bone, obj) {
  bone.updateMatrixWorld(true);
  obj.updateMatrix();
  const local = bone.matrixWorld.clone().invert().multiply(obj.matrix);
  local.decompose(obj.position, obj.quaternion, obj.scale);
  bone.add(obj);
}

function surface(meshes, origin, dir) {
  const rc = new THREE.Raycaster(origin, dir.clone().normalize(), 0, 2);
  const hits = rc.intersectObjects(meshes, false);
  return hits[0] ?? null;
}

export function addJewelry(avatar) {
  const b = avatar.bones;
  if (!b.head || !b.leftEye || !b.rightEye) return null;
  avatar.root.updateMatrixWorld(true);
  const meshes = avatar.meshes;
  const eye = b.leftEye.getWorldPosition(new THREE.Vector3()).add(b.rightEye.getWorldPosition(new THREE.Vector3())).multiplyScalar(0.5);
  const fwd = new THREE.Vector3(0, 0, 1);
  const back = new THREE.Vector3(0, 0, -1);
  const group = new THREE.Group();

  // Dây trán: các điểm trên trán từ thái dương này sang thái dương kia, cong theo da.
  const pts = [];
  for (const x of [-0.058, -0.045, -0.03, -0.015, 0, 0.015, 0.03, 0.045, 0.058]) {
    const y = eye.y + 0.058 - Math.abs(x) * 0.25;
    const hit = surface(meshes, new THREE.Vector3(eye.x + x, y, eye.z + 0.4), back);
    if (hit) pts.push(hit.point.clone().addScaledVector(fwd, 0.0015));
  }
  if (pts.length >= 5) {
    const chain = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 64, 0.0011, 8), GOLD);
    const front = surface(meshes, new THREE.Vector3(eye.x, eye.y + 0.03, eye.z + 0.4), back);
    const pendant = new THREE.Group();
    const moon = new THREE.Mesh(crescentGeometry(0.0075, 0.0045, 0.0012), GOLD);
    moon.rotation.z = Math.PI / 2;
    moon.position.y = 0.006;
    const drop = gem(0.0055);
    drop.position.y = -0.006;
    const link = new THREE.Mesh(new THREE.CylinderGeometry(0.0006, 0.0006, 0.028 - 0.003, 6), GOLD);
    link.position.y = 0.024;
    pendant.add(moon, drop, link);
    if (front) {
      pendant.position.copy(front.point).addScaledVector(fwd, 0.003);
      const head = new THREE.Group();
      head.add(chain);
      attach(b.head, head);
      attach(b.head, pendant);
      group.userData.forehead = true;
    }
  }

  // Vòng cổ: vòng tròn quanh cổ theo bề mặt da, mặt thạch anh ở phía trước.
  const neck = b.neck ?? b.head;
  const np = neck.getWorldPosition(new THREE.Vector3());
  const ring = [];
  const y = np.y + 0.012;
  for (let i = 0; i < 24; i++) {
    const a = (i / 24) * Math.PI * 2;
    const dir = new THREE.Vector3(Math.sin(a), 0, Math.cos(a));
    const hit = surface(meshes, new THREE.Vector3(np.x, y, np.z).addScaledVector(dir, 0.3), dir.clone().negate());
    if (hit) ring.push(hit.point.clone().addScaledVector(dir, 0.002));
  }
  if (ring.length >= 16) {
    const choker = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(ring, true), 96, 0.0022, 8, true), GOLD);
    const charm = new THREE.Group();
    const bezel = new THREE.Mesh(new THREE.TorusGeometry(0.0085, 0.0013, 8, 24), GOLD);
    const stone = gem(0.009);
    stone.position.y = -0.002;
    charm.add(bezel, stone);
    const frontPt = ring[0];
    charm.position.copy(frontPt).add(new THREE.Vector3(0, -0.016, 0.006));
    const holder = new THREE.Group();
    holder.add(choker);
    attach(neck, holder);
    attach(neck, charm);
  }
  return group;
}
