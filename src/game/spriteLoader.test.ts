import test from 'node:test';
import assert from 'node:assert/strict';
import { isBackdropPixel, isInteriorStudioHolePixel } from './spriteLoader';

test('Miniature 3D cutout classifier strips pure/off-white studio backdrop while keeping character armor & skin', () => {
  assert.equal(isBackdropPixel(255, 255, 255, 255, 255, 255), true);
  assert.equal(isBackdropPixel(242, 244, 246, 244, 245, 247), true);
  assert.equal(isInteriorStudioHolePixel(252, 252, 252, 255, 255, 255), true);
  assert.equal(isBackdropPixel(72, 148, 62, 255, 255, 255), false);
  assert.equal(isBackdropPixel(185, 32, 36, 255, 255, 255), false);
  assert.equal(isBackdropPixel(218, 178, 65, 255, 255, 255), false);
  assert.equal(isBackdropPixel(28, 34, 42, 244, 245, 247), false);
});
