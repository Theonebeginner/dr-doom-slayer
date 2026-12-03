export type { CharacterBones } from './gltfAssets';
export type { ArticulatedBossRig } from './rigFactory';
export type { HeroGauntletRig } from './heroGauntlet3d';

export { animateBossSkeleton } from './bossPoseAnim';
export {
  buildHulk3D,
  buildLoki3D,
  buildStrange3D,
  buildScarletWitch3D,
  buildDoctorDoom3D,
} from './bossBuilders';
export { buildProjectile3D } from './projectiles3d';
export { createHeroGauntletRig, updateFirstPersonGauntlet } from './heroGauntlet3d';
