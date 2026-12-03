import type { GestureState } from './gestureTypes';

export class GestureStateMachine {
  private committed: GestureState = 'None';
  private candidate: GestureState = 'None';
  private count = 0;

  reset(): void {
    this.committed = 'None';
    this.candidate = 'None';
    this.count = 0;
  }

  get state(): GestureState {
    return this.committed;
  }

  step(raw: GestureState, threshold: number): GestureState {
    if (raw === this.committed) {
      this.candidate = raw;
      this.count = 0;
      return this.committed;
    }
    if (this.committed === 'None') {
      this.committed = raw;
      return raw;
    }
    if (this.candidate === raw) {
      this.count += 1;
    } else {
      this.candidate = raw;
      this.count = 1;
    }
    if (this.count >= Math.max(1, threshold)) {
      this.committed = raw;
      this.count = 0;
    }
    return this.committed;
  }
}
