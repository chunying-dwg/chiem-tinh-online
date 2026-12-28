// Ánh xạ tên xương và tên biểu cảm của các bộ rig phổ biến về tên chuẩn. Không phụ thuộc three.js để kiểm thử được.

const SIDE = { left: ['L', 'Left'], right: ['R', 'Right'] };

export function bonePatterns() {
  const p = {
    hips: [/^Bip01_Pelvis$/, /(^|[:_]|rig)Hips$/i, /CC_Base_Hip$/],
    spine: [/^Bip01_Spine$/, /(^|[:_]|rig)Spine$/i, /CC_Base_Spine01$/],
    chest: [/^Bip01_Spine1$/, /(^|[:_]|rig)Spine1$/i, /CC_Base_Spine02$/],
    upperChest: [/^Bip01_Spine2$/, /(^|[:_]|rig)Spine2$/i],
    neck: [/^Bip01_Neck$/, /(^|[:_]|rig)Neck$/i, /CC_Base_NeckTwist01$/],
    head: [/^Bip01_Head$/, /(^|[:_]|rig)Head$/i, /CC_Base_Head$/],
    jaw: [/^Bip01_MJaw$/, /Jaw$/i, /CC_Base_JawRoot$/],
  };
  for (const [side, [s, S]] of Object.entries(SIDE)) {
    p[`${side}Eye`] = [new RegExp(`^Bip01_${s}Eye$`), new RegExp(`${S}Eye$`, 'i'), new RegExp(`CC_Base_${s}_Eye$`)];
    p[`${side}Shoulder`] = [new RegExp(`^Bip01_${s}_Clavicle$`), new RegExp(`${S}Shoulder$`, 'i'), new RegExp(`CC_Base_${s}_Clavicle$`)];
    p[`${side}UpperArm`] = [new RegExp(`^Bip01_${s}_UpperArm$`), new RegExp(`${S}(Up)?Arm$`, 'i'), new RegExp(`CC_Base_${s}_Upperarm$`)];
    p[`${side}LowerArm`] = [new RegExp(`^Bip01_${s}_Forearm$`), new RegExp(`${S}(Fore|Lower)Arm$`, 'i'), new RegExp(`CC_Base_${s}_Forearm$`)];
    p[`${side}Hand`] = [new RegExp(`^Bip01_${s}_Hand$`), new RegExp(`${S}Hand$`, 'i'), new RegExp(`CC_Base_${s}_Hand$`)];
    p[`${side}UpperLeg`] = [new RegExp(`^Bip01_${s}_Thigh$`), new RegExp(`${S}UpLeg$`, 'i'), new RegExp(`CC_Base_${s}_Thigh$`)];
    p[`${side}LowerLeg`] = [new RegExp(`^Bip01_${s}_Calf$`), new RegExp(`${S}Leg$`, 'i'), new RegExp(`CC_Base_${s}_Calf$`)];
    const fingers = [['Thumb', '0', 'Thumb'], ['Index', '1', 'Index'], ['Middle', '2', 'Mid'], ['Ring', '3', 'Ring'], ['Little', '4', 'Pinky']];
    for (const [name, bip, cc] of fingers) {
      for (let j = 1; j <= 3; j++) {
        const bipName = j === 1 ? `Finger${bip}` : `Finger${bip}${j - 1}`;
        const mix = name === 'Little' ? 'Pinky' : name;
        p[`${side}${name}${j}`] = [new RegExp(`^Bip01_${s}_${bipName}$`), new RegExp(`${S}Hand${mix}${j}$`, 'i'), new RegExp(`CC_Base_${s}_${cc}${j}$`)];
      }
    }
  }
  return p;
}

const VISEME = { Sil: 'sil', PP: 'PP', FF: 'FF', TH: 'TH', DD: 'DD', KK: 'kk', CH: 'CH', SS: 'SS', nn: 'nn', RR: 'RR', aa: 'aa', E: 'E', I: 'I', O: 'O', U: 'U' };

// "blendShape1.AK_25_JawOpen" → "jawOpen"; "blendShape1.AA_VI_10_aa" → "viseme_aa"; tên chuẩn giữ nguyên.
export function canonicalMorph(raw) {
  const name = raw.split('.').pop();
  let m = name.match(/^AA_VI_\d+_(\w+)$/);
  if (m && VISEME[m[1]]) return `viseme_${VISEME[m[1]]}`;
  m = name.match(/^AK_\d+_(\w+)$/);
  if (m) return m[1].charAt(0).toLowerCase() + m[1].slice(1);
  return name;
}


// Tìm xương cho từng tên chuẩn: lấy mẫu đầu tiên khớp được (mẫu Rocketbox đứng trước, rồi Mixamo, rồi CC4).
export function findBones(names, patterns = bonePatterns()) {
  const out = {};
  for (const [key, list] of Object.entries(patterns)) {
    for (const re of list) {
      const hit = names.find((n) => re.test(n));
      if (hit) {
        out[key] = hit;
        break;
      }
    }
  }
  return out;
}
