import * as THREE from 'three';
import type { AnimationState, FacialExpression } from '../shared/types.ts';
import type { CharacterRig } from './characterBuilder.ts';

interface PoseTargets {
  pelvisY: number;
  pelvisYaw: number;
  pelvisPitch: number;
  torsoPitch: number;
  torsoYaw: number;
  headPitch: number;
  headRoll: number;
  headYaw: number;
  lShX: number;
  lShZ: number;
  lElbX: number;
  rShX: number;
  rShZ: number;
  rElbX: number;
  lHipX: number;
  lKneeX: number;
  lFootX: number;
  rHipX: number;
  rKneeX: number;
  rFootX: number;
}

// Note: In Three.js right-handed coordinates on a downward (-Y) arm:
// - Left arm (-X): negative Z rotation swings arm OUTWARD (-X).
// - Right arm (+X): positive Z rotation swings arm OUTWARD (+X).
const TARGETS: PoseTargets = {
  pelvisY: 0.43,
  pelvisYaw: 0,
  pelvisPitch: 0,
  torsoPitch: 0,
  torsoYaw: 0,
  headPitch: 0,
  headRoll: 0,
  headYaw: 0,
  lShX: 0.04,
  lShZ: -0.26,
  lElbX: -0.18,
  rShX: 0.04,
  rShZ: 0.26,
  rElbX: -0.18,
  lHipX: 0,
  lKneeX: 0,
  lFootX: 0,
  rHipX: 0,
  rKneeX: 0,
  rFootX: 0,
};

export function updateCharacterAnimation(
  rig: CharacterRig,
  state: AnimationState,
  elapsed: number,
  dt: number
): void {
  rig.fishingRodGroup.visible = state === 'fish';
  rig.paintBrushGroup.visible = state === 'paint';

  // Automatic natural blinking (~every 3.4s) + reactive expressions ONLY for celebrate/fall
  // so neutral/curious/sad/angry/surprised stay clearly visible in idle & wave!
  const blinkCycle = elapsed % 3.4;
  const isBlinking = blinkCycle > 3.24;
  let desiredExpr: FacialExpression = rig.baseExpression;
  if (state === 'celebrate' || state === 'dance') {
    desiredExpr = 'happy';
  } else if (state === 'fall') {
    desiredExpr = 'surprised';
  }
  rig.setExpression(desiredExpr, isBlinking);

  // Neutral relaxed Bimble stance (arms flared naturally outward beside hoodie)
  TARGETS.pelvisY = 0.43;
  TARGETS.pelvisYaw = 0;
  TARGETS.pelvisPitch = 0;
  TARGETS.torsoPitch = 0;
  TARGETS.torsoYaw = 0;
  TARGETS.headPitch = 0;
  TARGETS.headRoll = 0;
  TARGETS.headYaw = 0;
  TARGETS.lShX = 0.04;
  TARGETS.lShZ = -0.26;
  TARGETS.lElbX = -0.18;
  TARGETS.rShX = 0.04;
  TARGETS.rShZ = 0.26;
  TARGETS.rElbX = -0.18;
  TARGETS.lHipX = 0;
  TARGETS.lKneeX = 0;
  TARGETS.lFootX = 0;
  TARGETS.rHipX = 0;
  TARGETS.rKneeX = 0;
  TARGETS.rFootX = 0;

  switch (state) {
    case 'idle': {
      const breathe = Math.sin(elapsed * 2.2);
      const sway = Math.sin(elapsed * 1.1);
      TARGETS.pelvisY = 0.43 + breathe * 0.012;
      TARGETS.torsoPitch = breathe * 0.025;
      TARGETS.headPitch = -breathe * 0.03;
      TARGETS.headRoll = sway * 0.035;
      TARGETS.lShZ = -0.26 - breathe * 0.025;
      TARGETS.rShZ = 0.26 + breathe * 0.025;
      TARGETS.lElbX = -0.18 - breathe * 0.03;
      TARGETS.rElbX = -0.18 - breathe * 0.03;
      break;
    }

    case 'walk': {
      const t = elapsed * 8.6;
      const swing = Math.sin(t);
      const liftL = Math.max(0, Math.cos(t));
      const liftR = Math.max(0, -Math.cos(t));

      TARGETS.pelvisY = 0.42 + Math.abs(Math.cos(t)) * 0.045;
      TARGETS.pelvisYaw = swing * 0.08;
      TARGETS.torsoPitch = 0.06;
      TARGETS.torsoYaw = -swing * 0.10;
      TARGETS.headPitch = -0.04;

      TARGETS.lHipX = -swing * 0.56;
      TARGETS.rHipX = swing * 0.56;
      TARGETS.lKneeX = liftL * 0.65 + 0.06;
      TARGETS.rKneeX = liftR * 0.65 + 0.06;
      TARGETS.lFootX = -liftL * 0.28;
      TARGETS.rFootX = -liftR * 0.28;

      TARGETS.lShX = swing * 0.50;
      TARGETS.rShX = -swing * 0.50;
      TARGETS.lShZ = -0.28;
      TARGETS.rShZ = 0.28;
      TARGETS.lElbX = -0.28 - Math.max(0, -swing) * 0.35;
      TARGETS.rElbX = -0.28 - Math.max(0, swing) * 0.35;
      break;
    }

    case 'run': {
      const t = elapsed * 13.8;
      const swing = Math.sin(t);
      const liftL = Math.max(0, Math.cos(t));
      const liftR = Math.max(0, -Math.cos(t));

      TARGETS.pelvisY = 0.40 + Math.abs(Math.cos(t)) * 0.085;
      TARGETS.pelvisYaw = swing * 0.13;
      TARGETS.torsoPitch = 0.20;
      TARGETS.torsoYaw = -swing * 0.16;
      TARGETS.headPitch = -0.14;

      TARGETS.lHipX = -swing * 0.88;
      TARGETS.rHipX = swing * 0.88;
      TARGETS.lKneeX = liftL * 1.0 + 0.12;
      TARGETS.rKneeX = liftR * 1.0 + 0.12;
      TARGETS.lFootX = -liftL * 0.36;
      TARGETS.rFootX = -liftR * 0.36;

      TARGETS.lShX = swing * 0.82;
      TARGETS.rShX = -swing * 0.82;
      TARGETS.lElbX = -0.82;
      TARGETS.rElbX = -0.82;
      TARGETS.lShZ = -0.32;
      TARGETS.rShZ = 0.32;
      break;
    }

    case 'jump': {
      TARGETS.pelvisY = 0.46;
      TARGETS.torsoPitch = -0.08;
      TARGETS.headPitch = -0.08;
      TARGETS.lShX = -2.10;
      TARGETS.rShX = -2.10;
      TARGETS.lShZ = -0.62;
      TARGETS.rShZ = 0.62;
      TARGETS.lElbX = -0.30;
      TARGETS.rElbX = -0.30;
      TARGETS.lHipX = -0.60;
      TARGETS.lKneeX = 0.85;
      TARGETS.rHipX = 0.22;
      TARGETS.rKneeX = 0.32;
      break;
    }

    case 'fall': {
      const flail = Math.sin(elapsed * 15);
      TARGETS.torsoPitch = 0.12;
      TARGETS.headPitch = 0.12;
      TARGETS.lShX = -1.95 + flail * 0.22;
      TARGETS.rShX = -1.95 - flail * 0.22;
      TARGETS.lShZ = -0.68;
      TARGETS.rShZ = 0.68;
      TARGETS.lElbX = -0.40;
      TARGETS.rElbX = -0.40;
      TARGETS.lHipX = -0.35 + flail * 0.15;
      TARGETS.rHipX = -0.35 - flail * 0.15;
      TARGETS.lKneeX = 0.55;
      TARGETS.rKneeX = 0.55;
      break;
    }

    case 'wave': {
      // Friendly cheerful Bimble wave UP and OUTWARD beside the head (matching Leo #1!)
      const waveSwing = Math.sin(elapsed * 8.5);
      TARGETS.torsoYaw = -0.08;
      TARGETS.headRoll = -0.12;
      TARGETS.headYaw = 0.08;
      TARGETS.rShX = -2.35;
      TARGETS.rShZ = 0.65 + waveSwing * 0.22;
      TARGETS.rElbX = -0.30 + waveSwing * 0.22;
      TARGETS.lShZ = -0.28;
      TARGETS.lElbX = -0.22;
      break;
    }

    case 'dance': {
      const beat = elapsed * 7.8;
      const groove = Math.sin(beat);
      const bounce = Math.abs(Math.sin(beat));
      TARGETS.pelvisY = 0.38 + bounce * 0.10;
      TARGETS.pelvisYaw = Math.sin(beat * 0.5) * 0.24;
      TARGETS.torsoYaw = -Math.sin(beat * 0.5) * 0.20;
      TARGETS.headRoll = Math.sin(beat * 0.5) * 0.18;
      TARGETS.lShX = -1.25 + groove * 0.55;
      TARGETS.rShX = -1.25 - groove * 0.55;
      TARGETS.lShZ = -0.58;
      TARGETS.rShZ = 0.58;
      TARGETS.lElbX = -0.65;
      TARGETS.rElbX = -0.65;
      TARGETS.lHipX = -bounce * 0.30;
      TARGETS.rHipX = -bounce * 0.30;
      TARGETS.lKneeX = bounce * 0.56;
      TARGETS.rKneeX = bounce * 0.56;
      break;
    }

    case 'sit': {
      const breathe = Math.sin(elapsed * 2.0);
      TARGETS.pelvisY = 0.24;
      TARGETS.torsoPitch = 0.06 + breathe * 0.02;
      TARGETS.headPitch = 0.06;
      TARGETS.lHipX = -1.42;
      TARGETS.rHipX = -1.42;
      TARGETS.lKneeX = 1.48;
      TARGETS.rKneeX = 1.48;
      TARGETS.lShX = -0.42;
      TARGETS.rShX = -0.42;
      TARGETS.lShZ = -0.18;
      TARGETS.rShZ = 0.18;
      TARGETS.lElbX = -0.55;
      TARGETS.rElbX = -0.55;
      break;
    }

    case 'fish': {
      const bob = Math.sin(elapsed * 2.4) * 0.07;
      const headLook = Math.sin(elapsed * 1.1) * 0.06;
      TARGETS.torsoPitch = 0.08 + bob * 0.25;
      TARGETS.headPitch = 0.05 + bob * 0.3;
      TARGETS.headYaw = headLook;
      TARGETS.rShX = -0.78 + bob;
      TARGETS.rShZ = 0.22;
      TARGETS.rElbX = -0.58 - bob;
      TARGETS.lShX = -0.35;
      TARGETS.lShZ = -0.22;
      TARGETS.lElbX = -0.55;
      TARGETS.lKneeX = 0.14;
      TARGETS.rKneeX = 0.14;
      break;
    }

    case 'paint': {
      const strokeX = Math.sin(elapsed * 6.5);
      const strokeY = Math.cos(elapsed * 4.5);
      TARGETS.torsoYaw = -0.14 + strokeX * 0.04;
      TARGETS.headPitch = 0.08 + strokeY * 0.03;
      TARGETS.rShX = -1.15 + strokeX * 0.18;
      TARGETS.rShZ = 0.30 + strokeY * 0.20;
      TARGETS.rElbX = -0.60 + strokeX * 0.25;
      TARGETS.lShX = -0.40;
      TARGETS.lShZ = -0.25;
      TARGETS.lElbX = -0.75;
      break;
    }

    case 'celebrate': {
      const hop = Math.abs(Math.sin(elapsed * 8.5));
      const cheer = Math.sin(elapsed * 12);
      TARGETS.pelvisY = 0.43 + hop * 0.22;
      TARGETS.torsoPitch = -0.08;
      TARGETS.headPitch = -0.10;
      TARGETS.lShX = -2.35 + cheer * 0.15;
      TARGETS.rShX = -2.35 - cheer * 0.15;
      TARGETS.lShZ = -0.62;
      TARGETS.rShZ = 0.62;
      TARGETS.lElbX = -0.28;
      TARGETS.rElbX = -0.28;
      TARGETS.lHipX = -hop * 0.26;
      TARGETS.rHipX = -hop * 0.26;
      TARGETS.lKneeX = hop * 0.52;
      TARGETS.rKneeX = hop * 0.52;
      break;
    }
  }

  const lambda =
    state === 'run' || state === 'jump' || state === 'fall'
      ? 16
      : state === 'idle' || state === 'sit'
      ? 11
      : 14;

  rig.pelvisPivot.position.y = THREE.MathUtils.damp(rig.pelvisPivot.position.y, TARGETS.pelvisY, lambda, dt);
  rig.pelvisPivot.rotation.y = THREE.MathUtils.damp(rig.pelvisPivot.rotation.y, TARGETS.pelvisYaw, lambda, dt);
  rig.pelvisPivot.rotation.x = THREE.MathUtils.damp(rig.pelvisPivot.rotation.x, TARGETS.pelvisPitch, lambda, dt);

  rig.torsoPivot.rotation.x = THREE.MathUtils.damp(rig.torsoPivot.rotation.x, TARGETS.torsoPitch, lambda, dt);
  rig.torsoPivot.rotation.y = THREE.MathUtils.damp(rig.torsoPivot.rotation.y, TARGETS.torsoYaw, lambda, dt);

  rig.headGroup.rotation.x = THREE.MathUtils.damp(rig.headGroup.rotation.x, TARGETS.headPitch, lambda, dt);
  rig.headGroup.rotation.z = THREE.MathUtils.damp(rig.headGroup.rotation.z, TARGETS.headRoll, lambda, dt);
  rig.headGroup.rotation.y = THREE.MathUtils.damp(rig.headGroup.rotation.y, TARGETS.headYaw, lambda, dt);

  rig.leftShoulder.rotation.x = THREE.MathUtils.damp(rig.leftShoulder.rotation.x, TARGETS.lShX, lambda, dt);
  rig.leftShoulder.rotation.z = THREE.MathUtils.damp(rig.leftShoulder.rotation.z, TARGETS.lShZ, lambda, dt);
  rig.leftElbow.rotation.x = THREE.MathUtils.damp(rig.leftElbow.rotation.x, TARGETS.lElbX, lambda, dt);

  rig.rightShoulder.rotation.x = THREE.MathUtils.damp(rig.rightShoulder.rotation.x, TARGETS.rShX, lambda, dt);
  rig.rightShoulder.rotation.z = THREE.MathUtils.damp(rig.rightShoulder.rotation.z, TARGETS.rShZ, lambda, dt);
  rig.rightElbow.rotation.x = THREE.MathUtils.damp(rig.rightElbow.rotation.x, TARGETS.rElbX, lambda, dt);

  rig.leftHip.rotation.x = THREE.MathUtils.damp(rig.leftHip.rotation.x, TARGETS.lHipX, lambda, dt);
  rig.leftKnee.rotation.x = THREE.MathUtils.damp(rig.leftKnee.rotation.x, TARGETS.lKneeX, lambda, dt);
  rig.leftFoot.rotation.x = THREE.MathUtils.damp(rig.leftFoot.rotation.x, TARGETS.lFootX, lambda, dt);

  rig.rightHip.rotation.x = THREE.MathUtils.damp(rig.rightHip.rotation.x, TARGETS.rHipX, lambda, dt);
  rig.rightKnee.rotation.x = THREE.MathUtils.damp(rig.rightKnee.rotation.x, TARGETS.rKneeX, lambda, dt);
  rig.rightFoot.rotation.x = THREE.MathUtils.damp(rig.rightFoot.rotation.x, TARGETS.rFootX, lambda, dt);
}
