import test from 'node:test';
import assert from 'node:assert/strict';
import { canonicalMorph, findBones } from '../src/3d/names.js';

test('tên biểu cảm Rocketbox đổi về tên chuẩn ARKit và khẩu hình Oculus', () => {
  assert.equal(canonicalMorph('blendShape1.AK_25_JawOpen'), 'jawOpen');
  assert.equal(canonicalMorph('blendShape1.AK_09_EyeBlinkLeft'), 'eyeBlinkLeft');
  assert.equal(canonicalMorph('blendShape1.AA_VI_10_aa'), 'viseme_aa');
  assert.equal(canonicalMorph('blendShape1.AA_VI_05_KK'), 'viseme_kk');
  assert.equal(canonicalMorph('blendShape1.AA_VI_00_Sil'), 'viseme_sil');
  assert.equal(canonicalMorph('viseme_O'), 'viseme_O', 'tên đã chuẩn giữ nguyên');
  assert.equal(canonicalMorph('mouthSmileLeft'), 'mouthSmileLeft');
});

const rocketbox = ['Bip01', 'Bip01_Pelvis', 'Bip01_Spine', 'Bip01_Spine1', 'Bip01_Spine2', 'Bip01_Neck', 'Bip01_Head', 'Bip01_LEye', 'Bip01_REye', 'Bip01_MJaw',
  'Bip01_L_Clavicle', 'Bip01_L_UpperArm', 'Bip01_L_Forearm', 'Bip01_L_Hand', 'Bip01_L_Finger0', 'Bip01_L_Finger01', 'Bip01_L_Finger02', 'Bip01_L_Finger1', 'Bip01_L_Finger11', 'Bip01_L_Finger12', 'Bip01_L_Finger4', 'Bip01_L_Finger41', 'Bip01_L_Finger42',
  'Bip01_R_Clavicle', 'Bip01_R_UpperArm', 'Bip01_R_Forearm', 'Bip01_R_Hand', 'Bip01_R_Finger2', 'Bip01_L_Thigh', 'Bip01_L_Calf'];

test('nhận rig Rocketbox (Bip01)', () => {
  const b = findBones(rocketbox);
  assert.equal(b.hips, 'Bip01_Pelvis');
  assert.equal(b.chest, 'Bip01_Spine1');
  assert.equal(b.head, 'Bip01_Head');
  assert.equal(b.leftEye, 'Bip01_LEye');
  assert.equal(b.leftUpperArm, 'Bip01_L_UpperArm');
  assert.equal(b.leftLowerArm, 'Bip01_L_Forearm');
  assert.equal(b.leftThumb1, 'Bip01_L_Finger0');
  assert.equal(b.leftThumb3, 'Bip01_L_Finger02');
  assert.equal(b.leftIndex2, 'Bip01_L_Finger11');
  assert.equal(b.leftLittle3, 'Bip01_L_Finger42');
  assert.equal(b.rightMiddle1, 'Bip01_R_Finger2');
  assert.equal(b.leftUpperLeg, 'Bip01_L_Thigh');
});

test('nhận rig Mixamo / Ready Player Me / Avaturn', () => {
  const names = ['Hips', 'Spine', 'Spine1', 'Spine2', 'Neck', 'Head', 'LeftEye', 'RightEye', 'LeftShoulder', 'LeftArm', 'LeftForeArm', 'LeftHand', 'LeftHandThumb1', 'LeftHandIndex2', 'LeftHandPinky3', 'RightArm', 'RightForeArm', 'RightHand', 'LeftUpLeg', 'LeftLeg'].map((n) => `mixamorig${n}`);
  const b = findBones(names);
  assert.equal(b.hips, 'mixamorigHips');
  assert.equal(b.upperChest, 'mixamorigSpine2');
  assert.equal(b.leftUpperArm, 'mixamorigLeftArm');
  assert.equal(b.leftLowerArm, 'mixamorigLeftForeArm');
  assert.equal(b.leftHand, 'mixamorigLeftHand');
  assert.equal(b.leftThumb1, 'mixamorigLeftHandThumb1');
  assert.equal(b.leftLittle3, 'mixamorigLeftHandPinky3');
  assert.equal(b.leftUpperLeg, 'mixamorigLeftUpLeg');
  assert.equal(b.leftLowerLeg, 'mixamorigLeftLeg');
  assert.equal(b.leftEye, 'mixamorigLeftEye');
});

test('nhận rig Character Creator (CC_Base)', () => {
  const names = ['CC_Base_Hip', 'CC_Base_Spine01', 'CC_Base_Spine02', 'CC_Base_Head', 'CC_Base_L_Eye', 'CC_Base_L_Upperarm', 'CC_Base_L_Forearm', 'CC_Base_L_Hand', 'CC_Base_L_Mid1', 'CC_Base_L_Pinky3', 'CC_Base_JawRoot'];
  const b = findBones(names);
  assert.equal(b.hips, 'CC_Base_Hip');
  assert.equal(b.head, 'CC_Base_Head');
  assert.equal(b.leftUpperArm, 'CC_Base_L_Upperarm');
  assert.equal(b.leftMiddle1, 'CC_Base_L_Mid1');
  assert.equal(b.leftLittle3, 'CC_Base_L_Pinky3');
  assert.equal(b.jaw, 'CC_Base_JawRoot');
});
