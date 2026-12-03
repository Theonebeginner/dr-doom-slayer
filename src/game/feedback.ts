import { PEN_COLORS, type UserSettings } from '../types/settings';
import type { GameAudio } from './audio';
import type { EffectsController } from './effects';
import type { InputController } from './input';
import type { ParticlePool } from './particles';
import {
  getPowerForSlot,
  getRoundConfig,
  MAX_ROUNDS,
  resolveShot,
  stepSimulation,
  triggerQuickDrawSlowMo,
  triggerReload,
  type ShotResolution,
  type SimulationEvents,
  type SimulationState,
} from './rules';
import { ImpactCoordinator } from './vfx/impactCoordinator';

export function stepEngineSimulationFrame(
  dt: number,
  sim: SimulationState,
  input: InputController,
  frameInput: { eraserActive: boolean; eraserX: number; eraserY: number; handHolstered: boolean },
  audio: GameAudio,
  effects: EffectsController,
  particles: ParticlePool,
  impact?: ImpactCoordinator
): 'victory' | 'defeat' | 'continue' {
  const stepDt = effects.hitStopTimer > 0 ? dt * 0.14 : dt;
  const events = stepSimulation(sim, stepDt, {
    aimPoints: input.aimPoints.map((a) => ({ x: a.x, y: a.y })),
    eraserActive: frameInput.eraserActive,
    eraserX: frameInput.eraserX,
    eraserY: frameInput.eraserY,
    handHolstered: frameInput.handHolstered,
  });

  applyStepEventFeedback(events, sim, frameInput.eraserX, frameInput.eraserY, audio, effects, particles);

  if (sim.pendingVictory) return 'victory';
  if (sim.pendingDefeat && sim.defeatDelayTimer <= 0) return 'defeat';
  return 'continue';
}

export function spawnRoundStartCallouts(_round: number, _effects: EffectsController): void {
  // Round title and active hero power are displayed cleanly in GameHud roundBanner.
}

export function getFinishReason(sim: SimulationState, victory: boolean): string {
  if (victory) {
    return sim.mode === 'showdown'
      ? 'You conquered all 5 Marvel rivals in Quick-Draw Duel!'
      : 'You defeated Hulk, Loki, Doctor Strange, Scarlet Witch, and Doctor Doom!';
  }
  if (sim.mode === 'endless') {
    return `Fell to ${getRoundConfig(sim.wave).bossName} in Endless Wave ${sim.wave}.`;
  }
  return `${getRoundConfig(sim.wave).bossName} overwhelmed you in Round ${sim.wave}.`;
}

export function performQuickDraw(
  source: 'key' | 'webcam',
  sim: SimulationState,
  audio: GameAudio,
  effects: EffectsController
): void {
  triggerQuickDrawSlowMo(sim);
  if (source === 'key') {
    effects.spawnCallout(0.5, 0.25, 'QUICK-DRAW CRITICAL!', '#4ade80', 1.35);
    audio.playThunderBell();
  } else {
    effects.spawnCallout(0.5, 0.28, 'QUICK-DRAW!', '#4ade80', 1.3);
  }
}

export function performReloadAction(
  sim: SimulationState,
  input: InputController,
  audio: GameAudio,
  effects: EffectsController
): void {
  const power = getPowerForSlot(sim.activePowerSlot);
  triggerReload(sim);
  audio.playReload();
  effects.spawnCallout(
    input.activeHandSide === 'Left' ? 0.18 : 0.82,
    0.72,
    'POWER RECHARGED!',
    power.primaryColor,
    1.0
  );
}

export function executeShotAction(
  handIndex: number,
  x: number,
  y: number,
  sim: SimulationState,
  settings: UserSettings,
  input: InputController,
  audio: GameAudio,
  effects: EffectsController,
  particles: ParticlePool,
  impact?: ImpactCoordinator
): ShotResolution | null {
  const power = getPowerForSlot(sim.activePowerSlot);
  const core = PEN_COLORS[settings.penColor];
  const primary = settings.penColor === 'blue' ? power.primaryColor : core.primary;
  const secondary = settings.penColor === 'blue' ? power.secondaryColor : core.secondary;

  if (sim.ammo <= 0) {
    audio.playDryClick();
    effects.spawnCallout(x, Math.max(0.14, y - 0.06), 'RECHARGE! FIST / [R]', '#ef4444', 1.0);
    return null;
  }

  const res = resolveShot(sim, x, y);
  if (input.aimPoints[handIndex]) {
    input.aimPoints[handIndex].recoil = 1.0;
  }
  const isLeft =
    sim.mode === 'dual' ? handIndex === 0 : input.activeHandSide === 'Left';
  const originX = (isLeft ? 0.3 : 0.7) + (x - 0.5) * 0.08;
  const originY = 0.57 + (0.5 - y) * 0.06;
  effects.spawnBeam(originX, originY, x, y, primary, secondary, power.id);
  applyShotFeedback(res, sim, x, y, primary, secondary, power.id, audio, effects, particles, impact);
  return res;
}

export function applyShotFeedback(
  res: ShotResolution,
  sim: SimulationState,
  aimX: number,
  aimY: number,
  primary: string,
  secondary: string,
  powerId: ReturnType<typeof getRoundConfig>['power']['id'],
  audio: GameAudio,
  effects: EffectsController,
  particles: ParticlePool,
  impact?: ImpactCoordinator
): void {
  audio.playShot(res.critical || res.headshot, powerId, aimX);
  effects.addTrauma(res.headshot || res.critical ? 0.42 : 0.2);
  particles.spawnBurst(
    aimX,
    aimY,
    res.hit ? 24 : 10,
    res.hit ? primary : secondary,
    res.hit ? (res.critical || res.headshot ? 'hit-sparks' : 'spark') : 'ink'
  );

  // AAA impact coordinator: spatial sound + bloom + screen-space shockwave + hit stop
  if (impact) {
    impact.resolveShotImpact(res, aimX, aimY);
  }

  if (res.hit) {
    audio.playHit(res.headshot || res.critical, res.hitX, sim.combo);
    if (
      res.killed &&
      (res.enemyType === 'stone' ||
        res.enemyType === 'chakra' ||
        res.enemyType === 'loki_clone' ||
        res.enemyType === 'chaos_orb' ||
        res.enemyType === 'doom_orb')
    ) {
      audio.playShardBreak(res.hitX);
    }

    if (res.critical) {
      effects.spawnHitMarker(res.hitX, res.hitY, 'crit', '#facc15');
      effects.triggerHitStop(0.04);
      effects.triggerScreenFlash('#fef9c3', 0.24);
      effects.spawnCallout(res.hitX, res.hitY - 0.08, `-4 CRITICAL! +${res.scoreDelta}`, '#facc15', 1.38);
    } else if (res.headshot) {
      effects.spawnHitMarker(res.hitX, res.hitY, 'crit', '#fb923c');
      effects.triggerHitStop(0.025);
      effects.triggerScreenFlash('#fed7aa', 0.16);
      effects.spawnCallout(res.hitX, res.hitY - 0.08, '-2 HEADSHOT! +2x', primary, 1.22);
    } else if (res.killed) {
      effects.spawnHitMarker(res.hitX, res.hitY, 'crit', primary);
      particles.spawnBurst(res.hitX, res.hitY, 14, primary, 'smoke');
      const label =
        res.enemyType === 'loki_clone'
          ? 'CLONE SHATTERED!'
          : res.enemyType === 'stone'
            ? 'STONE SHATTERED!'
            : res.enemyType === 'chakra'
              ? 'CHAKRA RING BROKEN!'
              : `KO! +${res.scoreDelta}`;
      effects.spawnCallout(res.hitX, res.hitY - 0.06, label, primary, 1.12);
    } else {
      effects.spawnHitMarker(res.hitX, res.hitY, 'hit', '#ffffff');
      effects.spawnCallout(res.hitX + (Math.random() - 0.5) * 0.05, res.hitY - 0.05, '-1 HIT', '#f8fafc', 0.95);
    }
  } else if (res.inSmokeCloud) {
    particles.spawnBurst(aimX, aimY, 8, '#ef4444', 'smoke');
    effects.spawnCallout(aimX, aimY - 0.04, 'CHAOS SMOKE!', '#ef4444', 0.9);
  }
}

export function applyStepEventFeedback(
  events: SimulationEvents,
  sim: SimulationState,
  eraserX: number,
  eraserY: number,
  audio: GameAudio,
  effects: EffectsController,
  particles: ParticlePool,
  impact?: ImpactCoordinator
): void {
  audio.checkBossTelegraphs(sim.enemies);

  if (events.projectileDeflected) {
    audio.playEraserStamp(true, eraserX);
    effects.spawnHitMarker(eraserX, eraserY, 'deflect', '#38bdf8');
    effects.addTrauma(0.3);
    particles.spawnBurst(eraserX, eraserY, 16, '#4ade80', 'spark');
    effects.spawnCallout(eraserX, eraserY - 0.06, 'DEFLECTED!', '#4ade80', 1.25);
  } else if (events.shieldBlocked) {
    audio.playEraserStamp(false, eraserX);
    effects.spawnCallout(0.5, 0.56, 'SHIELD BLOCKED!', '#38bdf8', 1.15);
  }
  if (events.abilityTriggered) {
    const bossEntity = sim.enemies.find((e) => e.isBoss && e.state !== 'ko');
    audio.playBossAbility(events.abilityTriggered, bossEntity?.x ?? 0.5);
    effects.spawnCallout(0.5, 0.2, events.abilityTriggered, '#facc15', 1.05);
    if (impact) {
      impact.playBossAbilityCinematic(events.abilityTriggered, bossEntity?.x ?? 0.5, bossEntity?.y ?? 0.5, 0.7);
    }
  }
  if (events.bossDefeated) {
    effects.triggerHitStop(0.055);
    effects.addTrauma(0.48);
    effects.triggerScreenFlash('#4ade80', 0.25);
    audio.playBossDefeat(sim.mode !== 'endless' && sim.wave >= MAX_ROUNDS);
  }
  if (events.smokeCloak) audio.playSmokeCloak();
  if (events.thunderBell) {
    audio.playThunderBell();
    effects.spawnCallout(0.5, 0.22, 'CITADEL BELL! QUICK-DRAW!', '#4ade80', 1.3);
    if (impact) impact.playShowdownBell();
  }
  if (events.roundAdvanced) {
    audio.playPageTear();
    effects.startRoundBanner(2.8);
    audio.clearTelegraphCache();
    const nextCfg = getRoundConfig(sim.wave);
    particles.spawnBurst(0.5, 0.45, 24, nextCfg.power.primaryColor, 'spark');
  }
  if (events.playerHurt) {
    audio.playPlayerHurt();
    effects.triggerHurt();
    if (impact) impact.triggerImpact({ kind: 'enemy-hit-player', x: 0.5, y: 0.5, distance: 0.2 });
  }
}
