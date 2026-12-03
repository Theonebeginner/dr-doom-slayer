import * as THREE from 'three';

export type BossClipName = 'Idle' | 'Move' | 'Attack' | 'Throw' | 'Hit' | 'KO';
export type WeaponClipName = 'Idle' | 'Fire';

export class GlbClipController {
  readonly mixer: THREE.AnimationMixer;
  private readonly actions = new Map<string, THREE.AnimationAction>();
  private readonly durations = new Map<string, number>();
  private currentName = '';
  private oneShotRemaining = 0;
  private lockedTerminal = false;

  constructor(root: THREE.Object3D, clips: readonly THREE.AnimationClip[], defaultClip = 'Idle') {
    this.mixer = new THREE.AnimationMixer(root);
    for (const clip of clips) {
      if (!clip || !clip.tracks.length) continue;
      const key = clip.name.trim();
      const action = this.mixer.clipAction(clip);
      this.actions.set(key, action);
      this.durations.set(key, Math.max(0.15, clip.duration));
    }

    if (this.actions.has(defaultClip)) {
      this.playImmediate(defaultClip, THREE.LoopRepeat);
    } else if (this.actions.size > 0) {
      const firstKey = this.actions.keys().next().value;
      if (firstKey) this.playImmediate(firstKey, THREE.LoopRepeat);
    }
  }

  has(name: string): boolean {
    return this.actions.has(name);
  }

  get activeClip(): string {
    return this.currentName;
  }

  private playImmediate(name: string, loopMode: THREE.AnimationActionLoopStyles): void {
    const action = this.actions.get(name);
    if (!action) return;
    action.reset();
    action.setLoop(loopMode, loopMode === THREE.LoopOnce ? 1 : Infinity);
    action.clampWhenFinished = loopMode === THREE.LoopOnce;
    action.setEffectiveWeight(1);
    action.play();
    this.currentName = name;
  }

  setLoop(name: string, timeScale = 1.0, fadeSec = 0.16): void {
    if (this.lockedTerminal || this.oneShotRemaining > 0) return;
    const next = this.actions.get(name);
    if (!next) return;

    next.setEffectiveTimeScale(timeScale);
    if (this.currentName === name && next.isRunning()) return;

    const prev = this.currentName ? this.actions.get(this.currentName) : undefined;
    next.reset();
    next.setLoop(THREE.LoopRepeat, Infinity);
    next.clampWhenFinished = false;
    next.setEffectiveWeight(1);
    next.play();
    if (prev && prev !== next) {
      prev.crossFadeTo(next, fadeSec, false);
    }
    this.currentName = name;
  }

  triggerOneShot(name: string, fadeSec = 0.08, timeScale = 1.0, terminal = false): boolean {
    const next = this.actions.get(name);
    if (!next) return false;
    if (this.lockedTerminal && !terminal) return false;

    const prev = this.currentName ? this.actions.get(this.currentName) : undefined;
    next.reset();
    next.setLoop(THREE.LoopOnce, 1);
    next.clampWhenFinished = true;
    next.setEffectiveTimeScale(timeScale);
    next.setEffectiveWeight(1);
    next.play();
    if (prev && prev !== next) {
      prev.crossFadeTo(next, fadeSec, false);
    }

    this.currentName = name;
    this.lockedTerminal = terminal;
    const dur = (this.durations.get(name) ?? 0.5) / Math.max(0.25, timeScale);
    this.oneShotRemaining = terminal ? Infinity : Math.max(0.18, dur * 0.88);
    return true;
  }

  advancePhase(seconds: number): void {
    this.mixer.update(seconds);
  }

  resetForPoolReuse(defaultClip = 'Idle'): void {
    this.lockedTerminal = false;
    this.oneShotRemaining = 0;
    this.mixer.stopAllAction();
    this.currentName = '';
    if (this.actions.has(defaultClip)) {
      this.playImmediate(defaultClip, THREE.LoopRepeat);
    } else if (this.actions.size > 0) {
      const firstKey = this.actions.keys().next().value;
      if (firstKey) this.playImmediate(firstKey, THREE.LoopRepeat);
    }
  }

  update(dt: number): void {
    if (dt <= 0) return;
    const clampedDt = Math.min(0.1, dt);
    if (this.oneShotRemaining > 0 && Number.isFinite(this.oneShotRemaining)) {
      this.oneShotRemaining = Math.max(0, this.oneShotRemaining - clampedDt);
    }
    this.mixer.update(clampedDt);
  }

  dispose(): void {
    this.mixer.stopAllAction();
    this.actions.clear();
    this.durations.clear();
  }
}

export interface ClipSyncState {
  prevState: string;
  prevHitFlash: number;
  prevAbilityTag: string | null | undefined;
  seeded: boolean;
}

export function syncBossClipState(
  ctrl: GlbClipController,
  sync: ClipSyncState,
  state: string,
  hitFlash: number,
  activeAbilityTag: string | null | undefined,
  vx: number,
  vy: number,
  phase: number,
  dt: number
): void {
  if (!sync.seeded) {
    sync.seeded = true;
    ctrl.advancePhase((Math.abs(phase) % 6.28) * 0.22);
  }
  if (state === 'ko') {
    ctrl.triggerOneShot('KO', 0.08, 1.0, true);
  } else if (state === 'telegraph') {
    if (sync.prevState !== 'telegraph') {
      ctrl.triggerOneShot('Attack', 0.06, 1.25);
    }
    ctrl.setLoop('Attack', 1.2, 0.1);
  } else {
    if (
      (activeAbilityTag && activeAbilityTag !== sync.prevAbilityTag) ||
      sync.prevState === 'telegraph'
    ) {
      ctrl.triggerOneShot('Throw', 0.08, 1.2);
    } else if (hitFlash > sync.prevHitFlash + 0.02) {
      ctrl.triggerOneShot('Hit', 0.06, 1.25);
    }
    if (state === 'entering' || Math.hypot(vx, vy) > 0.04) {
      ctrl.setLoop('Move', 1.1, 0.14);
    } else {
      ctrl.setLoop('Idle', 1.0, 0.18);
    }
  }
  sync.prevState = state;
  sync.prevHitFlash = hitFlash;
  sync.prevAbilityTag = activeAbilityTag;
  ctrl.update(dt);
}
