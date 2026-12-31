import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  cameraZoom,
  clampZoom,
  pinchRatio,
  positionForRatio,
  ratioForPosition,
  ratioLabel,
  zoomLimit,
} from '../src/core/zoom';

test('El primer toque acerca a 1,25× en Android sin pasar por la zona plana de CameraX', () => {
  for (const max of [1.1, 2, 3.5, 4, 8, 10, 30]) {
    const state = { max, ratio: 1 };
    const zoom = cameraZoom(1.25, state);
    assert.equal(cameraZoom(1, state), 0);
    assert.equal(Math.max(1, zoom * max), Math.min(1.25, max));
    assert.equal(cameraZoom(100, state), 1);
  }
});

test('Barra continua y reversible, con extremos de 1× y aumento máximo', () => {
  for (const max of [2, 3.6, 4, 8, 20, 100]) {
    let previous = 0;
    for (let i = 0; i <= 100; i++) {
      const ratio = ratioForPosition(i / 100, max);
      assert.ok(ratio > previous);
      assert.ok(Math.abs(positionForRatio(ratio, max) - i / 100) < 1e-6);
      previous = ratio;
    }
    assert.equal(ratioForPosition(-3, max), 1);
    assert.equal(ratioForPosition(2, max), max);
  }
});

test('El pellizco parte del nivel actual, aproxima y aleja sin desbordar', () => {
  assert.equal(pinchRatio(1.5, 80, 160, 4), 3);
  assert.equal(pinchRatio(3, 200, 100, 4), 1.5);
  assert.equal(pinchRatio(2, 10, 90, 4), 4);
  assert.equal(pinchRatio(1.5, 100, 10, 4), 1);
  assert.equal(pinchRatio(2, 0, 10, 4), 2);
  assert.equal(ratioLabel(1.25), '1,25×');
  assert.equal(ratioLabel(1), '1×');
});

test('Sin zoom se conserva el encuadre de la cámara y no se inventan aumentos', () => {
  for (const max of [1, 0, NaN, Infinity]) {
    const state = { max, ratio: 1 };
    assert.equal(zoomLimit(state), 1);
    assert.equal(cameraZoom(4, state), 0);
    assert.equal(clampZoom(NaN, max), 1);
  }
});
