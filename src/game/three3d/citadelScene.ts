import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { PEN_COLORS } from '../../types/settings';
import { getPowerForSlot } from '../rules';
import type { RenderContextData } from '../renderer';
import { createCitadelPostProcess, type PostProcessPipeline } from './postProcess';
import {
  buildDoctorDoom3D,
  createHeroGauntletRig,
  updateFirstPersonGauntlet,
  type ArticulatedBossRig,
  type HeroGauntletRig,
} from './models';
import { preloadAndWarmAllMiniatures } from './gltfAssets';
import { createCitadelTextures, type CitadelTextureSet } from './textures';
import { buildGothicCathedralScene, type CathedralSceneState } from './cathedralBuilder';
import { updateCathedralAtmosphere } from './cathedralAtmosphere';
import {
  animateTitleDoomRig,
  clearActorPool,
  hideCombatActors,
  prewarmBossRig,
  syncCombatActors,
  type LiveActorEntry,
} from './actorSync';
import {
  createVfxPools,
  disposeVfxPools,
  hideAllVfxPools,
  syncVfxPools,
  type VfxPoolSet,
} from './vfxPools';
import {
  detectGpuProfile,
  disposeObject3D,
  stepAdaptiveResolution,
  type AdaptiveDrsState,
} from './mathScratch';

export class DoomCitadel3DRenderer {
  readonly isSoftwareGl: boolean;
  private readonly isLowPowerGpu: boolean;
  private readonly maxDprCap: number;
  private readonly mountEl: HTMLElement;
  private readonly renderer: THREE.WebGLRenderer;
  private readonly scene: THREE.Scene;
  private readonly camera: THREE.PerspectiveCamera;
  private readonly textures: CitadelTextureSet;
  private envRT: THREE.WebGLRenderTarget;
  private readonly postProcess: PostProcessPipeline;

  private readonly cathedral: CathedralSceneState;
  private readonly titleDoomRig: ArticulatedBossRig;
  private readonly gauntletRig: HeroGauntletRig;
  private readonly shieldGroup: THREE.Group;
  private readonly shieldOuterMat: THREE.MeshBasicMaterial;
  private readonly shieldRingMesh: THREE.Mesh;

  private readonly actors = new Map<number, LiveActorEntry>();
  private readonly vfxPools: VfxPoolSet;

  private camYaw = 0;
  private camPitch = 0;
  private width = 1280;
  private height = 720;
  private drs: AdaptiveDrsState = { scale: 1, emaMs: 16.6, lastTsMs: 0, lastSwitchMs: 0 };
  private afterDrawTimerId: number | null = null;
  private prewarmedWave = 0;
  private nextWaveTimerId: number | null = null;
  private disposed = false;

  constructor(mountEl: HTMLElement) {
    this.mountEl = mountEl;
    const gpu = detectGpuProfile();
    this.isSoftwareGl = gpu.isSoftwareGl;
    this.isLowPowerGpu = gpu.isLowPowerGpu;
    this.maxDprCap = this.isLowPowerGpu ? 0.88 : 1.0;

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isLowPowerGpu,
      powerPreference: 'high-performance',
      alpha: false,
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 0.94;
    this.drs.scale = this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, this.maxDprCap);
    this.renderer.setPixelRatio(this.drs.scale);
    this.renderer.shadowMap.enabled = false;

    const canvas = this.renderer.domElement;
    canvas.style.display = 'block';
    canvas.style.width = '100%';
    canvas.style.height = '100%';
    mountEl.innerHTML = '';
    mountEl.appendChild(canvas);

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x040d08);
    this.scene.fog = new THREE.FogExp2(0x040d08, 0.03);

    this.camera = new THREE.PerspectiveCamera(50, 16 / 9, 0.1, 90);
    this.camera.position.set(0, 3.1, 9.6);
    this.camera.lookAt(0, 2.2, -8);
    this.scene.add(this.camera);

    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.envRT = pmrem.fromScene(new RoomEnvironment(), 0.04);
    this.scene.environment = this.envRT.texture;
    this.scene.environmentIntensity = 0.35;
    pmrem.dispose();

    this.postProcess = createCitadelPostProcess(this.renderer, this.scene, this.camera, this.width, this.height, this.isSoftwareGl);

    this.textures = createCitadelTextures(this.renderer.capabilities.getMaxAnisotropy());
    this.cathedral = buildGothicCathedralScene(this.scene, this.textures, this.isSoftwareGl);

    preloadAndWarmAllMiniatures(
      this.isSoftwareGl ? null : this.renderer,
      this.isSoftwareGl ? null : this.scene,
      this.isSoftwareGl ? null : this.camera,
      () => this.disposed
    );

    this.titleDoomRig = buildDoctorDoom3D(this.textures.metalBump, this.textures.contactShadow, this.textures.vfx);
    this.titleDoomRig.root.position.set(-3.45, 0.02, -1.9);
    this.titleDoomRig.root.rotation.y = 0.28;
    this.titleDoomRig.root.scale.setScalar(1.06);
    this.scene.add(this.titleDoomRig.root);

    this.gauntletRig = createHeroGauntletRig(this.textures.vfx.flare);
    this.gauntletRig.root.position.set(0.44, -0.27, -1.05);
    this.gauntletRig.rebuildForPower('thor_odin', this.textures.metalBump, '#38bdf8');
    this.camera.add(this.gauntletRig.root);

    this.shieldGroup = new THREE.Group();
    this.shieldOuterMat = new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      transparent: true,
      opacity: 0.24,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const shieldHex = new THREE.Mesh(new THREE.CircleGeometry(1.05, 6), this.shieldOuterMat);
    this.shieldRingMesh = new THREE.Mesh(
      new THREE.TorusGeometry(1.05, 0.04, 8, 24),
      new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.85 })
    );
    this.shieldGroup.add(shieldHex, this.shieldRingMesh);
    this.shieldGroup.position.set(0, -0.05, -2.3);
    this.shieldGroup.visible = false;
    this.camera.add(this.shieldGroup);

    this.vfxPools = createVfxPools(this.scene, this.textures);

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }
  }

  resize(width: number, height: number): void {
    if (width <= 0 || height <= 0) return;
    this.width = width;
    this.height = height;
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(width, height, false);
    this.postProcess.resize(width, height);
  }

  render(data: RenderContextData, dt: number): void {
    if (this.disposed) return;

    const {
      gameState,
      sim,
      aimPoints,
      eraserActive,
      penColor,
      particles,
      beams,
      hitMarkers = [],
      shakeOffsetX,
      shakeOffsetY,
      timeSec,
    } = data;
    const power = getPowerForSlot(sim.activePowerSlot);
    const coreOverride = PEN_COLORS[penColor];
    const activePrimary = penColor === 'blue' ? power.primaryColor : coreOverride.primary;

    const stormActive = sim.slowMoTimer > 0 || sim.showdown?.phase === 'draw' || sim.wave >= 5;
    this.cathedral.titleKey.intensity = gameState === 'title' ? 1.05 : 0;
    updateCathedralAtmosphere(this.cathedral, this.textures, timeSec, sim.wave, stormActive);
    stepAdaptiveResolution(this.drs, this.renderer, this.isSoftwareGl, this.maxDprCap);

    if (gameState === 'title') {
      this.titleDoomRig.root.visible = true;
      this.gauntletRig.root.visible = false;
      this.shieldGroup.visible = false;
      hideCombatActors(this.actors);
      hideAllVfxPools(this.vfxPools);

      this.camera.position.set(Math.sin(timeSec * 0.35) * 0.55, 3.0 + Math.sin(timeSec * 0.5) * 0.12, 9.4);
      this.camera.lookAt(-0.4, 2.1, -6.5);
      animateTitleDoomRig(this.titleDoomRig, timeSec, dt);
      this.postProcess.render();
      return;
    }

    this.titleDoomRig.root.visible = false;
    this.gauntletRig.root.visible = aimPoints.length > 0;

    const aim0 = aimPoints[0];
    this.camYaw = THREE.MathUtils.damp(this.camYaw, aim0 ? (0.5 - aim0.x) * 0.1 : 0, 6, dt);
    this.camPitch = THREE.MathUtils.damp(this.camPitch, aim0 ? (0.5 - aim0.y) * 0.07 : 0, 6, dt);

    const shakeX = (shakeOffsetX / Math.max(1, this.width)) * 4.5;
    const shakeY = (-shakeOffsetY / Math.max(1, this.height)) * 4.5;
    this.camera.position.set(shakeX, 3.1 + shakeY, 9.6);
    this.camera.lookAt(0, 2.25, -8.0);
    this.camera.rotation.y += this.camYaw;
    this.camera.rotation.x += this.camPitch;
    this.camera.updateMatrixWorld();

    if (aim0) {
      updateFirstPersonGauntlet(this.gauntletRig, this.textures.metalBump, power.id, activePrimary, aim0.x, aim0.y, aim0.recoil, timeSec, dt);
    }

    this.shieldGroup.visible = eraserActive;
    if (eraserActive) {
      this.shieldOuterMat.color.set(activePrimary);
      this.shieldRingMesh.rotation.z = timeSec * 3.2;
      this.shieldGroup.scale.setScalar(0.96 + Math.sin(timeSec * 14) * 0.04);
    }

    syncCombatActors(this.scene, this.camera, this.textures, this.actors, sim.enemies, timeSec, dt);
    if (sim.wave !== this.prewarmedWave) {
      this.prewarmedWave = sim.wave;
      this.scheduleNextRoundPrewarm(sim.wave);
    }
    syncVfxPools(this.vfxPools, this.camera, this.gauntletRig, beams, hitMarkers, sim.smokeClouds, sim.arcaneMarks, particles, timeSec);

    this.postProcess.render();
  }

  scheduleAfterDraw(cb: () => void): void {
    if (this.disposed) return;
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    if (typeof gl.fenceSync !== 'function') {
      this.afterDrawTimerId = window.setTimeout(cb, 80);
      return;
    }
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      if (this.disposed) {
        if (sync) gl.deleteSync(sync);
        return;
      }
      const state = sync ? gl.getSyncParameter(sync, gl.SYNC_STATUS) : gl.SIGNALED;
      if (state === gl.UNSIGNALED) {
        this.afterDrawTimerId = window.setTimeout(poll, 5);
      } else {
        if (sync) gl.deleteSync(sync);
        this.afterDrawTimerId = window.setTimeout(cb, 80);
      }
    };
    this.afterDrawTimerId = window.setTimeout(poll, 5);
  }

  private scheduleNextRoundPrewarm(currentWave: number): void {
    if (this.nextWaveTimerId !== null) {
      clearTimeout(this.nextWaveTimerId);
      this.nextWaveTimerId = null;
    }
    const nextSlot = ((Math.max(1, currentWave) - 1) % 5) + 2;
    this.nextWaveTimerId = window.setTimeout(() => {
      this.nextWaveTimerId = null;
      if (this.disposed) return;
      if (nextSlot === 2) {
        prewarmBossRig('loki', this.textures);
        prewarmBossRig('loki_clone', this.textures);
        this.gauntletRig.prewarmPower('tony_stark', this.textures.metalBump);
      } else if (nextSlot === 3) {
        prewarmBossRig('strange', this.textures);
        prewarmBossRig('chakra', this.textures);
        this.gauntletRig.prewarmPower('captain_marvel', this.textures.metalBump);
      } else if (nextSlot === 4) {
        prewarmBossRig('scarlet_witch', this.textures);
        prewarmBossRig('chaos_orb', this.textures);
        this.gauntletRig.prewarmPower('thanos', this.textures.metalBump);
      } else if (nextSlot === 5) {
        prewarmBossRig('doctor_doom', this.textures);
        prewarmBossRig('doom_orb', this.textures);
        this.gauntletRig.prewarmPower('sovereign_all', this.textures.metalBump);
      } else {
        prewarmBossRig('hulk', this.textures);
        prewarmBossRig('stone', this.textures);
        this.gauntletRig.prewarmPower('thor_odin', this.textures.metalBump);
      }
    }, 900);
  }

  dispose(): void {
    this.disposed = true;
    if (this.nextWaveTimerId !== null) {
      clearTimeout(this.nextWaveTimerId);
      this.nextWaveTimerId = null;
    }
    if (this.afterDrawTimerId !== null) {
      clearTimeout(this.afterDrawTimerId);
      this.afterDrawTimerId = null;
    }
    for (const entry of this.actors.values()) {
      if (entry.rig) {
        entry.rig.disposed = true;
        entry.rig.clipController?.dispose();
        disposeObject3D(this.scene, entry.rig.root);
      }
      if (entry.projGroup) disposeObject3D(this.scene, entry.projGroup);
    }
    this.titleDoomRig.disposed = true;
    this.titleDoomRig.clipController?.dispose();
    this.gauntletRig.disposeAll();
    disposeObject3D(this.scene, this.titleDoomRig.root);
    disposeVfxPools(this.scene, this.vfxPools);
    for (const b of this.cathedral.skyLightningBolts) disposeObject3D(this.scene, b);
    for (const m of this.cathedral.mistPlanes) disposeObject3D(this.scene, m);
    disposeObject3D(this.scene, this.cathedral.emberMesh);
    clearActorPool(this.scene);
    this.actors.clear();
    this.textures.dispose();
    this.postProcess.dispose();
    this.envRT.dispose();
    this.renderer.dispose();
    this.mountEl.innerHTML = '';
  }
}
