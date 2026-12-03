import type { EnemyType } from '../types';
import type { ArticulatedBossRig } from './rigFactory';

/**
 * Animates the 7-bone GPU skeleton + secondary posture for any character miniature
 * (idle combat locomotion, head tracking, torso twist, arm casting/slamming, stride).
 */
export function animateBossSkeleton(
  rig: ArticulatedBossRig,
  type: EnemyType,
  timeSec: number,
  phase: number,
  lunge: number,
  hitKick: number,
  velBank = 0
): void {
  const b = rig.bones;
  if (!b) return;
  const bank = Math.max(-0.45, Math.min(0.45, velBank));

  if (type === 'hulk') {
    const walk = timeSec * 6.4 + phase;
    b.pelvis.position.y = 0.34 + Math.abs(Math.cos(walk)) * 0.055 - (lunge > 0.04 && lunge < 0.4 ? 0.05 : 0);
    b.pelvis.rotation.set(0.06, Math.sin(walk) * 0.18 + bank * 0.25, Math.sin(walk) * 0.11 - bank * 0.22);

    b.leftLeg.rotation.set(Math.sin(walk) * 0.62, 0, -0.06);
    b.rightLeg.rotation.set(-Math.sin(walk) * 0.62, 0, 0.06);

    if (lunge > 0.04) {
      const slamCurve = lunge < 0.62 ? -(lunge / 0.62) * 1.72 : -1.72 + ((lunge - 0.62) / 0.38) * 2.55;
      b.chest.rotation.set(lunge < 0.62 ? -0.26 - hitKick * 0.35 : 0.48, Math.sin(timeSec * 10) * 0.12, -bank * 0.2);
      b.head.rotation.set(lunge < 0.62 ? -0.38 : 0.22, Math.sin(timeSec * 14) * 0.18, 0);
      b.leftArm.rotation.set(slamCurve, -0.18, -0.38);
      b.rightArm.rotation.set(slamCurve, 0.18, 0.38);
    } else {
      b.chest.rotation.set(0.18 + Math.sin(walk * 2) * 0.07 - hitKick * 0.45, Math.sin(walk) * 0.34 + bank * 0.2, -bank * 0.18);
      b.head.rotation.set(-0.12 + Math.sin(timeSec * 4.5) * 0.1 - hitKick * 0.3, Math.sin(timeSec * 2.8 + phase) * 0.3 - b.chest.rotation.y * 0.35, 0);
      b.leftArm.rotation.set(-0.38 - Math.sin(walk) * 0.76 + hitKick * 0.6, 0, -0.22);
      b.rightArm.rotation.set(-0.38 + Math.sin(walk) * 0.76 + hitKick * 0.6, 0, 0.22);
    }
    return;
  }

  if (type === 'loki' || type === 'loki_clone') {
    const isEcho = type === 'loki_clone';
    const walk = timeSec * (isEcho ? 7.6 : 6.8) + phase;
    b.pelvis.position.y = 0.34 + Math.abs(Math.cos(walk)) * 0.036;
    b.pelvis.rotation.set(0.05, Math.sin(walk) * 0.18 + bank * 0.3, Math.sin(walk) * 0.09 - bank * 0.28);

    b.leftLeg.rotation.set(Math.sin(walk) * 0.56, 0, -0.04);
    b.rightLeg.rotation.set(-Math.sin(walk) * 0.56, 0, 0.04);

    b.chest.rotation.set(0.1 + lunge * 0.32 - hitKick * 0.4, Math.sin(walk * 0.85) * 0.34, -bank * 0.25);
    b.head.rotation.set(Math.sin(timeSec * 3.4) * 0.08 - lunge * 0.18, Math.sin(timeSec * 2.8 + phase) * 0.32 - b.chest.rotation.y * 0.4, Math.sin(timeSec * 2.1) * 0.08);
    b.leftArm.rotation.set(0.28 + Math.sin(walk) * 0.54, -0.1, -0.22);
    b.rightArm.rotation.set(-0.56 - Math.sin(timeSec * 4.5 + phase) * 0.48 - lunge * 1.15, 0.15, 0.24);
    return;
  }

  if (type === 'strange') {
    const fT = timeSec * 3.9 + phase;
    b.pelvis.position.y = 0.34 + Math.sin(fT) * 0.032;
    b.pelvis.rotation.set(0.1, Math.sin(fT * 0.75) * 0.18 + bank * 0.3, -bank * 0.32);

    b.leftLeg.rotation.set(0.32 + Math.sin(fT) * 0.34, 0, -0.08);
    b.rightLeg.rotation.set(-0.08 + Math.cos(fT) * 0.34, 0, 0.08);

    b.chest.rotation.set(0.08 + Math.sin(fT) * 0.1 + lunge * 0.3 - hitKick * 0.38, Math.sin(timeSec * 2.4 + phase) * 0.32, -bank * 0.22);
    b.head.rotation.set(-0.06 + Math.sin(fT) * 0.08, Math.sin(timeSec * 2.0 + phase) * 0.24 - b.chest.rotation.y * 0.35, 0);
    b.leftArm.rotation.set(-0.62 - Math.sin(fT) * 0.54 - lunge * 0.95, Math.cos(fT) * 0.36, -0.34 - Math.cos(fT) * 0.28);
    b.rightArm.rotation.set(-0.62 - Math.cos(fT) * 0.54 - lunge * 0.95, -Math.cos(fT) * 0.36, 0.34 + Math.cos(fT) * 0.28);
    return;
  }

  if (type === 'scarlet_witch') {
    const hT = timeSec * 4.4 + phase;
    b.pelvis.position.y = 0.34 + Math.sin(hT) * 0.038;
    b.pelvis.rotation.set(0.08, Math.sin(hT * 0.7) * 0.2 + bank * 0.35, -bank * 0.36);

    b.leftLeg.rotation.set(0.34 + Math.sin(hT) * 0.32, 0, -0.06);
    b.rightLeg.rotation.set(0.12 - Math.sin(hT) * 0.32, 0, 0.06);

    b.chest.rotation.set(-0.06 + Math.sin(hT) * 0.14 + lunge * 0.32 - hitKick * 0.42, Math.sin(timeSec * 2.8 + phase) * 0.36, -bank * 0.25);
    b.head.rotation.set(-0.1 + lunge * 0.2, Math.sin(timeSec * 2.5 + phase) * 0.28 - b.chest.rotation.y * 0.35, Math.sin(hT * 0.7) * 0.14);
    b.leftArm.rotation.set(-0.78 - Math.sin(hT) * 0.58 - lunge * 1.05, Math.sin(hT) * 0.32, -0.34);
    b.rightArm.rotation.set(-0.78 - Math.cos(hT) * 0.58 - lunge * 1.05, -Math.sin(hT) * 0.32, 0.34);
    return;
  }

  // Doctor Doom (Combat & Title Showcase)
  const sT = timeSec * 3.1 + phase;
  b.pelvis.position.y = 0.34 + Math.sin(sT * 0.9) * 0.028;
  b.pelvis.rotation.set(0.04, Math.sin(sT * 0.65) * 0.15 + bank * 0.24, -bank * 0.22);

  b.leftLeg.rotation.set(Math.sin(sT) * 0.36, 0, 0);
  b.rightLeg.rotation.set(-Math.sin(sT) * 0.36, 0, 0);

  b.chest.rotation.set(0.08 + Math.sin(sT * 1.2) * 0.09 + lunge * 0.28 - hitKick * 0.36, Math.sin(sT * 0.85) * 0.32, -bank * 0.18);
  b.head.rotation.set(Math.sin(sT) * 0.08 - lunge * 0.14, Math.sin(timeSec * 1.6 + phase) * 0.28 - b.chest.rotation.y * 0.4, 0);
  b.leftArm.rotation.set(0.14 + Math.sin(sT) * 0.3, -0.1, -0.18);
  b.rightArm.rotation.set(-0.48 - Math.max(0, Math.sin(sT * 1.25)) * 0.65 - lunge * 1.1, 0.14, 0.24);
}
