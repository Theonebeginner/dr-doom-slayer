import { SoundEngine } from '../audio/soundEngine';
import type { UserSettings } from '../types/settings';
import type { EnemyEntity, GameState, PlayerPowerId } from './types';
import type { SampleId } from '../audio/assetManifest';

export class GameAudio {
  private readonly engine = new SoundEngine();
  private readonly telegraphWarnedIds = new Set<number>();

  applySettings(settings: UserSettings): void {
    this.engine.setPack(settings.audioPack);
    this.engine.setMuted(settings.muted);
    this.engine.setMusicEnabled(settings.musicEnabled);
  }

  unlockAndStart(): void {
    this.engine.unlockAndStart();
  }

  syncMusicContext(
    gameState: GameState,
    wave: number,
    slowMoActive = false,
    isShowdownWaiting = false
  ): void {
    this.engine.setMusicContext(gameState, wave, slowMoActive, isShowdownWaiting);
  }

  playLaunch(): void {
    this.engine.unlockAndStart();
    this.engine.playUiLaunch();
  }

  playShot(critical: boolean, powerId: PlayerPowerId, aimX: number): void {
    this.engine.playShot(critical, powerId, aimX);
  }

  playHit(headshotOrCrit: boolean, hitX: number, combo: number): void {
    this.engine.playHit(headshotOrCrit, hitX, combo);
  }

  playShardBreak(hitX: number): void {
    this.engine.playShardBreak(hitX);
  }

  playDryClick(): void {
    this.engine.playDryClick();
  }

  playReload(): void {
    this.engine.playReload();
  }

  playEraserStamp(deflected: boolean, x: number): void {
    this.engine.playEraserStamp(deflected, x);
  }

  playBossAbility(tag: string, x: number): void {
    this.engine.playBossAbility(tag, x);
  }

  playBossDefeat(isFinalBoss: boolean): void {
    this.engine.playBossDefeat(isFinalBoss);
  }

  playSmokeCloak(): void {
    this.engine.playGhostScratch();
  }

  playThunderBell(): void {
    this.engine.playSchoolBell();
  }

  playPageTear(): void {
    this.engine.playPageTear();
  }

  playPlayerHurt(): void {
    this.engine.playPlayerHurt();
  }

  playGameOver(): void {
    this.engine.playGameOverSting();
  }

  playVictoryFanfare(): void {
    this.engine.playVictoryFanfare();
  }

  getSpatialAudioContext(): AudioContext | null { return this.engine.getSpatialAudioContext(); }
  getSpatialAudioSamples(): Map<SampleId, AudioBuffer> { return this.engine.getSpatialAudioSamples(); }
  getSfxGain(): GainNode | null { return this.engine.getSfxGain(); }

  checkBossTelegraphs(enemies: ReadonlyArray<EnemyEntity>): void {
    const activeBossIds = new Set<number>();
    for (let i = 0; i < enemies.length; i++) {
      const enemy = enemies[i];
      if (!enemy.isBoss || enemy.state === 'ko') continue;
      activeBossIds.add(enemy.id);
      if (enemy.telegraphProgress >= 0.52) {
        if (!this.telegraphWarnedIds.has(enemy.id)) {
          this.telegraphWarnedIds.add(enemy.id);
          this.engine.playTelegraphWarning();
        }
      } else if (enemy.telegraphProgress < 0.2) {
        this.telegraphWarnedIds.delete(enemy.id);
      }
    }
    for (const id of this.telegraphWarnedIds) {
      if (!activeBossIds.has(id)) {
        this.telegraphWarnedIds.delete(id);
      }
    }
  }

  clearTelegraphCache(): void {
    this.telegraphWarnedIds.clear();
  }

  destroy(): void {
    this.telegraphWarnedIds.clear();
    this.engine.destroy();
  }
}
