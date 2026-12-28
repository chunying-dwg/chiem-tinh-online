// Nạp nhân vật 3D (FBX hoặc GLB) và chuẩn hoá về một giao diện chung:
// - xương theo tên chuẩn (hips, spine, head, leftUpperArm, leftIndex1…), nhận được rig Rocketbox (Bip01),
//   Mixamo/Ready Player Me/Avaturn (mixamorig…, LeftArm…) và Character Creator (CC_Base_…);
// - biểu cảm theo tên ARKit (jawOpen, eyeBlinkLeft…) và khẩu hình Oculus (viseme_aa…);
// - đơn vị mét, mặt quay về +z.

import * as THREE from 'three';
import { FBXLoader } from 'three/addons/loaders/FBXLoader.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

import { bonePatterns, canonicalMorph, findBones } from './names.js';

export { canonicalMorph };

export class Avatar {
  constructor(root) {
    this.root = root;
    this.bones = {};
    this.rest = new Map();
    this.morphs = new Map(); // tên chuẩn → [{ influences, index }]
    this.meshes = [];
    this.height = 1.7;
  }

  // url: đường dẫn tệp; hoặc truyền buffer (ArrayBuffer) kèm ext.
  static async load(url, { onProgress, textureBase, ext: given, buffer } = {}) {
    const ext = (given || url.split('?')[0].split('.').pop()).toLowerCase();
    const manager = new THREE.LoadingManager();
    let root;
    if (ext === 'fbx') {
      // Đường dẫn kết cấu trong FBX là đường dẫn máy của tác giả: bỏ, vật liệu được gán lại bên dưới.
      manager.setURLModifier((u) => (/\.(tga|png|jpe?g|dds|tif)$/i.test(u) && !u.startsWith('blob:') && !u.startsWith('data:') ? 'data:image/gif;base64,R0lGODlhAQABAAAAACw=' : u));
      const loader = new FBXLoader(manager);
      root = buffer ? loader.parse(buffer, '') : await loader.loadAsync(url, onProgress);
    } else {
      const loader = new GLTFLoader(manager);
      const gltf = buffer ? await loader.parseAsync(buffer, '') : await loader.loadAsync(url, onProgress);
      root = gltf.scene;
    }
    const av = new Avatar(new THREE.Group());
    av.root.add(root);
    av.model = root;
    await av.setup({ isFbx: ext === 'fbx', textureBase });
    return av;
  }

  async setup({ isFbx, textureBase }) {
    const all = [];
    this.model.traverse((o) => {
      if (o.isBone) all.push(o);
      if (o.isMesh) {
        this.meshes.push(o);
        o.castShadow = true;
        o.receiveShadow = true;
        o.frustumCulled = false;
        if (o.morphTargetDictionary) {
          for (const [raw, index] of Object.entries(o.morphTargetDictionary)) {
            const key = canonicalMorph(raw);
            if (!this.morphs.has(key)) this.morphs.set(key, []);
            this.morphs.get(key).push({ mesh: o, index });
          }
        }
      }
    });
    const found = findBones(all.map((x) => x.name), bonePatterns());
    for (const [key, name] of Object.entries(found)) this.bones[key] = all.find((x) => x.name === name);
    // Đơn vị: FBX của 3ds Max thường là centimet.
    this.model.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(this.model);
    const h = box.max.y - box.min.y;
    const unit = h > 10 ? 0.01 : 1;
    this.model.scale.multiplyScalar(unit);
    this.model.position.y -= box.min.y * unit;
    this.height = h * unit;
    // Quay cho mặt nhìn về +z: trục từ vai phải sang vai trái phải trùng +x.
    this.model.updateMatrixWorld(true);
    const l = this.bones.leftUpperArm;
    const r = this.bones.rightUpperArm;
    if (l && r) {
      const lp = l.getWorldPosition(new THREE.Vector3());
      const rp = r.getWorldPosition(new THREE.Vector3());
      const across = lp.sub(rp).setY(0).normalize();
      const yaw = Math.atan2(-across.z, across.x);
      this.model.rotation.y += yaw;
      this.model.updateMatrixWorld(true);
    }
    for (const b of all) this.rest.set(b, { q: b.quaternion.clone(), p: b.position.clone() });
    if (isFbx) await this.rocketboxMaterials(textureBase);
    else this.meshes.forEach((m) => [m.material].flat().forEach((mat) => (mat.envMapIntensity = 0.6)));
  }

  // Vật liệu PBR thay cho Phong của 3ds Max: da có ánh sheen ấm, tóc dùng alpha-to-coverage cho mép mềm.
  async rocketboxMaterials(base) {
    const tl = new THREE.TextureLoader();
    const load = (name, color = false) =>
      new Promise((res) =>
        tl.load(
          `${base}/${name}`,
          (t) => {
            t.colorSpace = color ? THREE.SRGBColorSpace : THREE.NoColorSpace;
            t.anisotropy = 8;
            t.flipY = true;
            res(t);
          },
          undefined,
          () => res(null),
        ),
      );
    const [hc, hn, hr, bc, bn, br, hairC, hairA] = await Promise.all([
      load('head_color.jpg', true), load('head_normal.jpg'), load('head_rough.jpg'),
      load('body_color.jpg', true), load('body_normal.jpg'), load('body_rough.jpg'),
      load('hair_color.jpg', true), load('hair_alpha.png'),
    ]);
    // Kết cấu màu dùng luôn làm mặt nạ ánh da: vùng da sáng có ánh ấm, vùng tóc tối gần như không.
    const skin = (map, normalMap, roughnessMap) =>
      new THREE.MeshPhysicalMaterial({
        map, normalMap, roughnessMap, roughness: 1, metalness: 0,
        normalScale: new THREE.Vector2(0.8, 0.8),
        sheen: 0.6, sheenRoughness: 0.5, sheenColor: new THREE.Color(0xffb09c), sheenColorMap: map,
        envMapIntensity: 0.5,
      });
    for (const mesh of this.meshes) {
      const mats = [mesh.material].flat().map((m) => {
        const n = (m.name || '').toLowerCase();
        if (n.includes('head')) return skin(hc, hn, hr);
        if (n.includes('body')) {
          const mat = skin(bc, bn, br);
          mat.sheen = 0.2;
          return mat;
        }
        if (n.includes('opacity') || n.includes('hair')) {
          return new THREE.MeshStandardMaterial({
            map: hairC, alphaMap: hairA, alphaTest: 0.35, alphaToCoverage: true, transparent: false,
            side: THREE.DoubleSide, roughness: 0.55, metalness: 0, envMapIntensity: 0.4,
          });
        }
        return m;
      });
      mesh.material = Array.isArray(mesh.material) ? mats : mats[0];
    }
  }

  hasMorph(name) {
    return this.morphs.has(name);
  }

  // Đặt giá trị biểu cảm (0..1) cho mọi lưới có biểu cảm đó.
  setMorph(name, v) {
    const list = this.morphs.get(name);
    if (!list) return false;
    for (const { mesh, index } of list) mesh.morphTargetInfluences[index] = v;
    return true;
  }

  clearMorphs() {
    for (const list of this.morphs.values()) for (const { mesh, index } of list) mesh.morphTargetInfluences[index] = 0;
  }

  // Trả mọi xương về tư thế gốc (bind pose) trước khi bộ điều khiển tính tư thế mới cho khung hình.
  resetPose() {
    for (const [b, r] of this.rest) {
      b.quaternion.copy(r.q);
      b.position.copy(r.p);
    }
  }
}
