import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { SAMPLE_FILES } from './assetManifest';
import { SoundEngine } from './soundEngine';
import { MAX_ROUNDS, PLAYER_POWERS } from '../game/rules';
import { DEFAULT_SETTINGS, loadStoredData } from '../types/settings';

const REQUIRED_AUDIO_FILES = Object.values(SAMPLE_FILES);

test('All normalized CC0/PD AAA audio assets exist in public/audio and are non-empty', () => {
  const audioDir = path.resolve(process.cwd(), 'public', 'audio');
  for (const filename of REQUIRED_AUDIO_FILES) {
    const fullPath = path.join(audioDir, filename);
    assert.ok(fs.existsSync(fullPath), `Missing audio asset: ${filename}`);
    const stat = fs.statSync(fullPath);
    assert.ok(stat.size > 1000, `Audio asset unexpectedly small (${stat.size} bytes): ${filename}`);
  }
});

test('SoundEngine operates safely in headless Node without Web Audio and handles all combat cues', () => {
  const engine = new SoundEngine();

  assert.doesNotThrow(() => {
    engine.setPack('tactical');
    engine.setMuted(false);
    engine.setMusicEnabled(true);
    engine.unlockAndStart();

    for (let wave = 1; wave <= MAX_ROUNDS; wave++) {
      const power = PLAYER_POWERS[wave];
      engine.setMusicContext('playing', wave, wave === 5, false);
      engine.playShot(false, power.id, 0.25);
      engine.playShot(true, power.id, 0.85);
      engine.playHit(false, 0.4, 2);
      engine.playHit(true, 0.6, 5);
    }

    engine.playDryClick();
    engine.playShardBreak(0.5);
    engine.playBossAbility('HULK SMASH!', 0.4);
    engine.playBossAbility('LOKI DUPLICATION!', 0.6);
    engine.playBossAbility('DOOM ARCANE BOLT!', 0.5);
    engine.playTelegraphWarning();
    engine.playBossDefeat(false);
    engine.playBossDefeat(true);
    engine.playEraserStamp(false, 0.5);
    engine.playEraserStamp(true, 0.5);
    engine.playReload();
    engine.playPageTear();
    engine.playSchoolBell();
    engine.playGhostScratch();
    engine.playPlayerHurt();
    engine.playVictoryFanfare();
    engine.playUiLaunch();
    engine.setMusicContext('paused', 1, false, false);
    engine.setMusicContext('gameover', 1, false, false);
    engine.setMusicContext('title', 1, false, false);
    engine.destroy();
  });
});

test('Default user settings enable Citadel storm ambience & combat music cleanly', () => {
  assert.equal(DEFAULT_SETTINGS.musicEnabled, true);
  const loaded = loadStoredData();
  assert.equal(loaded.settings.musicEnabled, true);
});
