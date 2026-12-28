// 22 lá bài 3D: hộp mỏng 7×12 cm, mặt trên là mặt lưng, mặt dưới là mặt bài (lấy từ atlas vẽ bằng canvas).
// Úp: chỉ xoay quanh trục đứng. Ngửa: lật quanh trục dọc của lá (trục z cục bộ) rồi mới xoay.
// Khi ngửa, đầu tranh hướng về phía người đọc bài (−z) để người xem (+z) đọc xuôi.

import * as THREE from 'three';
import { cellUV, CELL_BACK } from '../card-art.js';

export const CARD3D = { w: 0.07, d: 0.12, t: 0.0005 };

// Gán UV cho mặt trên (lưng) và mặt dưới (mặt bài) theo ô trong atlas.
function applyUV(geo, backCell, faceCell) {
  const pos = geo.attributes.position;
  const nor = geo.attributes.normal;
  const uv = geo.attributes.uv;
  const set = (i, cell, u, v) => {
    const [u0, v0, u1, v1] = cellUV(cell);
    uv.setXY(i, u0 + u * (u1 - u0), 1 - (v0 + (1 - v) * (v1 - v0)));
  };
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i) / CARD3D.w;
    const z = pos.getZ(i) / CARD3D.d;
    const ny = nor.getY(i);
    if (ny > 0.5) set(i, backCell, 0.5 + x, 0.5 - z);
    else if (ny < -0.5) set(i, faceCell, 0.5 - x, 0.5 - z);
  }
  uv.needsUpdate = true;
}

export class Cards3D {
  constructor(scene, atlasCanvas) {
    this.scene = scene;
    const tex = new THREE.CanvasTexture(atlasCanvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 8;
    this.tex = tex;
    this.edge = new THREE.MeshStandardMaterial({ color: 0xcdb27a, roughness: 0.5, metalness: 0.4 });
    this.cards = [];
    this.group = new THREE.Group();
    scene.add(this.group);
    for (let i = 0; i < 22; i++) {
      const geo = new THREE.BoxGeometry(CARD3D.w, CARD3D.t, CARD3D.d);
      // BoxGeometry: nhóm 2 là mặt +y, nhóm 3 là mặt −y; còn lại là cạnh.
      geo.groups.forEach((g, k) => (g.materialIndex = k === 2 || k === 3 ? 0 : 1));
      const mat = new THREE.MeshPhysicalMaterial({ map: tex, roughness: 0.42, clearcoat: 0.35, clearcoatRoughness: 0.35, emissive: 0xffc870, emissiveIntensity: 0 });
      const mesh = new THREE.Mesh(geo, [mat, this.edge]);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      mesh.visible = false;
      const card = { i, cid: i, mesh, mat, layer: i, glow: 0 };
      mesh.userData.card = card;
      this.group.add(mesh);
      this.cards.push(card);
    }
  }

  // Gán lá bài (số 0–21) cho từng mesh theo thứ tự mới.
  assign(ids) {
    ids.forEach((cid, k) => {
      const c = this.cards[k];
      c.cid = cid;
      applyUV(c.mesh.geometry, CELL_BACK, cid + 1);
    });
  }

  setVisible(v) {
    for (const c of this.cards) c.mesh.visible = v;
  }

  setGlow(card, v) {
    card.glow = v;
    card.mat.emissiveIntensity = v * 0.35;
  }

  // Lá trên cùng dưới tia chiếu (lá cao hơn được ưu tiên).
  pick(raycaster, filter) {
    const list = this.cards.filter((c) => c.mesh.visible && (!filter || filter(c))).map((c) => c.mesh);
    const hits = raycaster.intersectObjects(list, false);
    if (!hits.length) return null;
    hits.sort((a, b) => b.object.position.y - a.object.position.y || a.distance - b.distance);
    return hits[0].object.userData.card;
  }
}

// Hướng lá bài: úp hoặc ngửa, xoay yaw quanh trục đứng.
export function cardQuat(yaw, faceUp = 0, out = new THREE.Quaternion()) {
  const qy = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), yaw);
  const qf = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), faceUp * Math.PI);
  return out.copy(qy).multiply(qf);
}
