import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import * as THREE from 'three';
import { GlbClipController, syncBossClipState, type ClipSyncState } from './clipController';

const MODELS_DIR = path.resolve(process.cwd(), 'public', 'models');

function parseGlbJson(filePath: string) {
  const buf = fs.readFileSync(filePath);
  assert.equal(buf.readUInt32LE(0), 0x46546c67, `${path.basename(filePath)} must be valid glTF binary`);
  const jsonLen = buf.readUInt32LE(12);
  return JSON.parse(buf.slice(20, 20 + jsonLen).toString('utf8')) as {
    animations?: Array<{ name: string; channels: unknown[]; samplers?: Array<{ input: number }> }>;
    accessors?: Array<{ max?: number[] }>;
    skins?: Array<{ joints: number[] }>;
    images?: unknown[];
  };
}

test('all 5 boss GLB assets carry skeletal skin, PBR textures, and all 6 unique clips', () => {
  // Original character names mapped to actual GLTF filenames on disk
  const bosses: [string, string][] = [
    ['hulk', 'hulk'],
    ['loki', 'loki'],
    ['strange', 'strange'],
    ['scarlet_witch', 'scarlet_witch'],
    ['doctor_doom', 'doctor_doom'],
  ];
  const expected = ['Idle', 'Move', 'Attack', 'Throw', 'Hit', 'KO'];
  const idleDurations = new Set<number>();
  for (const [charName, fileName] of bosses) {
    const g = parseGlbJson(path.join(MODELS_DIR, `${fileName}.glb`));
    assert.ok((g.skins?.length ?? 0) >= 1, `${charName} (${fileName}) missing skeleton skin`);
    assert.ok((g.images?.length ?? 0) >= 2, `${charName} (${fileName}) missing baked PBR images`);
    const names = new Set((g.animations ?? []).map((a) => a.name));
    for (const clip of expected) {
      assert.ok(names.has(clip), `${charName} missing animation clip "${clip}"`);
    }
    const idle = (g.animations ?? []).find((a) => a.name === 'Idle');
    const idleAcc = idle?.samplers?.[0] ? g.accessors?.[idle.samplers[0].input] : undefined;
    const dur = Math.round((idleAcc?.max?.[0] ?? 0) * 100);
    assert.ok(dur > 0, `${charName} Idle duration must be > 0`);
    idleDurations.add(dur);
  }
  assert.equal(idleDurations.size, 5, 'Each of the 5 boss GLBs must have its own unique Idle timing');
});

test('all 5 hero power and 4 projectile GLB assets carry animations and textures', () => {
  const weapons: [string, string][] = [
    ['thor_odin', 'power_thor'],
    ['tony_stark', 'power_ironman'],
    ['captain_marvel', 'power_marvel'],
    ['thanos', 'power_thanos'],
    ['sovereign_all', 'power_thanos'],
  ];
  for (const [charName, fileName] of weapons) {
    const g = parseGlbJson(path.join(MODELS_DIR, `${fileName}.glb`));
    assert.ok((g.skins?.length ?? 0) >= 1, `${charName} (${fileName}) missing skeleton skin`);
    assert.ok((g.images?.length ?? 0) >= 1, `${charName} (${fileName}) missing PBR texture`);
    const names = new Set((g.animations ?? []).map((a) => a.name));
    assert.ok(names.has('Idle') && names.has('Fire'), `${charName} must export Idle and Fire clips`);
  }

  const projs: [string, string][] = [
    ['stone', 'proj_stone'],
    ['chakra', 'proj_chakra'],
    ['chaos_orb', 'proj_chaos_orb'],
    ['doom_orb', 'proj_doom_orb'],
  ];
  for (const [charName, fileName] of projs) {
    const g = parseGlbJson(path.join(MODELS_DIR, `${fileName}.glb`));
    assert.ok((g.images?.length ?? 0) >= 1, `${charName} (${fileName}) missing PBR texture`);
    const names = new Set((g.animations ?? []).map((a) => a.name));
    assert.ok(names.has('Spin'), `${charName} must export Spin clip`);
  }
});

test('GlbClipController and syncBossClipState drive Idle/Move/Attack/Throw/Hit/KO transitions', () => {
  const root = new THREE.Group();
  const bone = new THREE.Object3D();
  bone.name = 'Root';
  root.add(bone);

  const mkClip = (name: string) =>
    new THREE.AnimationClip(name, 0.4, [
      new THREE.VectorKeyframeTrack('Root.position', [0, 0.4], [0, 0, 0, 0, 1, 0]),
    ]);

  const ctrl = new GlbClipController(
    root,
    ['Idle', 'Move', 'Attack', 'Throw', 'Hit', 'KO'].map(mkClip),
    'Idle'
  );
  const sync: ClipSyncState = { prevState: 'active', prevHitFlash: 0, prevAbilityTag: undefined, seeded: false };

  assert.equal(ctrl.activeClip, 'Idle');

  syncBossClipState(ctrl, sync, 'active', 0, undefined, 0.2, 0, 0.5, 0.016);
  assert.equal(ctrl.activeClip, 'Move');

  syncBossClipState(ctrl, sync, 'telegraph', 0, undefined, 0, 0, 0.5, 0.016);
  assert.equal(ctrl.activeClip, 'Attack');

  syncBossClipState(ctrl, sync, 'active', 0, undefined, 0, 0, 0.5, 0.016);
  assert.equal(ctrl.activeClip, 'Throw');

  // Allow one-shot Throw to finish before Hit test
  for (let i = 0; i < 30; i++) ctrl.update(0.02);
  syncBossClipState(ctrl, sync, 'active', 0.14, undefined, 0, 0, 0.5, 0.016);
  assert.equal(ctrl.activeClip, 'Hit');

  syncBossClipState(ctrl, sync, 'ko', 0, undefined, 0, 0, 0.5, 0.016);
  assert.equal(ctrl.activeClip, 'KO');

  // KO lock stays terminal even if state attempts Move
  syncBossClipState(ctrl, sync, 'active', 0, undefined, 0.5, 0, 0.5, 0.016);
  assert.equal(ctrl.activeClip, 'KO');
  ctrl.dispose();
});
