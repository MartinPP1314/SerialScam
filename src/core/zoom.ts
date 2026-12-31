export type ZoomState = { max: number; ratio: number; torch?: number };

export function clampZoom(ratio: number, max: number) {
  if (!Number.isFinite(max) || max <= 1 || !Number.isFinite(ratio)) return 1;
  return Math.max(1, Math.min(max, ratio));
}

export function zoomLimit(state: ZoomState) {
  return clampZoom(state.max, state.max);
}

// Exponential scale keeps fine control near 1× even with a long zoom range.
export function ratioForPosition(position: number, max: number) {
  return clampZoom(Math.pow(max, Math.min(1, Math.max(0, position))), max);
}

export function positionForRatio(ratio: number, max: number) {
  return max > 1 ? Math.log(clampZoom(ratio, max)) / Math.log(max) : 0;
}

// In expo-camera 55.0.23 CameraX uses max(1, zoom * maxZoomRatio).
export function cameraZoom(ratio: number, state: ZoomState) {
  const applied = clampZoom(ratio, zoomLimit(state));
  if (applied === 1) return 0;
  return applied / state.max;
}

export function pinchRatio(start: number, before: number, now: number, max: number) {
  return clampZoom(before > 0 && now > 0 ? (start * now) / before : start, max);
}

export function ratioLabel(value: number) {
  return Number(value.toFixed(2)).toString().replace('.', ',') + '×';
}
