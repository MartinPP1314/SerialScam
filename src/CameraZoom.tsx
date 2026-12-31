import React, { useCallback, useEffect, useRef, useState } from 'react';
import { StyleSheet, View, type GestureResponderEvent } from 'react-native';
import { requireOptionalNativeModule } from 'expo';
import { Minus, Plus } from 'lucide-react-native';
import { T, Tap } from './ui';
import {
  cameraZoom,
  clampZoom,
  pinchRatio,
  positionForRatio,
  ratioForPosition,
  ratioLabel,
  zoomLimit,
  type ZoomState,
} from './core/zoom';

const native = requireOptionalNativeModule<{ read: () => Promise<ZoomState> }>('SerialScanZoom');

function touchDistance(event: GestureResponderEvent) {
  const [a, b] = event.nativeEvent.touches;
  return a && b ? Math.hypot(a.pageX - b.pageX, a.pageY - b.pageY) : 0;
}

export function useCameraZoom(ready: boolean) {
  const [range, setRange] = useState<ZoomState | null>(null);
  const [ratio, setRatio] = useState(1);
  const max = range ? zoomLimit(range) : 1;
  const current = useRef(1);
  const pinching = useRef<{ span: number; ratio: number } | null>(null);
  const sliding = useRef(false);
  const ignoreUntil = useRef(0);

  useEffect(() => {
    if (!ready) {
      sliding.current = false;
      pinching.current = null;
      return;
    }
    let cancelled = false;
    let timeout: ReturnType<typeof setTimeout>;
    async function load(attempt = 0) {
      const info = await native?.read().catch(() => null);
      if (cancelled) return;
      if (info && Number.isFinite(info.max) && info.max >= 1) {
        current.current = clampZoom(current.current, zoomLimit(info));
        setRatio(current.current);
        setRange(info);
      } else if (attempt < 3) {
        timeout = setTimeout(() => void load(attempt + 1), 300);
      } else {
        setRange({ max: 1, ratio: 1 });
      }
    }
    void load();
    return () => {
      cancelled = true;
      clearTimeout(timeout);
    };
  }, [ready]);

  const set = useCallback(
    (next: number) => {
      current.current = clampZoom(next, max);
      setRatio(current.current);
      // Ignore frames from before the lens/crop has settled.
      ignoreUntil.current = Date.now() + 250;
    },
    [max],
  );

  // Reconcile the indicator with the hardware after the last gesture. An old
  // response must never undo a newer movement or an in-progress pinch.
  useEffect(() => {
    if (!ready || max <= 1 || !native) return;
    let cancelled = false;
    const timer = setTimeout(async () => {
      const info = await native.read().catch(() => null);
      if (
        cancelled ||
        !info ||
        !Number.isFinite(info.ratio) ||
        info.ratio < 1 ||
        sliding.current ||
        pinching.current ||
        current.current !== ratio
      )
        return;
      if (Math.abs(info.ratio - ratio) > 0.015) {
        current.current = clampZoom(info.ratio, max);
        setRatio(current.current);
      }
    }, 450);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [ready, max, ratio]);

  function stopPinch() {
    if (pinching.current) ignoreUntil.current = Date.now() + 250;
    pinching.current = null;
  }
  const pinchEvents = {
    onTouchStart(e: GestureResponderEvent) {
      if (!ready || max <= 1 || sliding.current || e.nativeEvent.touches.length !== 2) return;
      const span = touchDistance(e);
      if (span > 0) pinching.current = { span, ratio: current.current };
    },
    onTouchMove(e: GestureResponderEvent) {
      const start = pinching.current;
      if (!start || e.nativeEvent.touches.length !== 2) return;
      set(pinchRatio(start.ratio, start.span, touchDistance(e), max));
    },
    onTouchEnd: stopPinch,
    onTouchCancel: stopPinch,
  };
  return {
    torch: range?.torch === 1,
    value: range ? cameraZoom(ratio, range) : 0,
    isAdjusting: () => sliding.current || !!pinching.current || Date.now() < ignoreUntil.current,
    pinchEvents,
    controls: {
      ready: ready && !!range,
      ratio,
      max,
      set,
      step: (direction: number) => set(current.current + direction * 0.25),
      drag: (active: boolean) => {
        sliding.current = active;
        if (!active) ignoreUntil.current = Date.now() + 250;
      },
    },
  };
}

type Controls = ReturnType<typeof useCameraZoom>['controls'];
export function CameraZoom({ ready, ratio, max, set, step, drag }: Controls) {
  const [width, setWidth] = useState(0);
  if (!ready) return <View style={{ height: 54 }} />;
  if (max <= 1)
    return (
      <T color="white" size={13} style={styles.note}>
        Zoom no disponible en esta cámara
      </T>
    );
  const position = positionForRatio(ratio, max);
  function slide(e: GestureResponderEvent) {
    if (width > 0) set(ratioForPosition(e.nativeEvent.locationX / width, max));
  }
  return (
    <View style={styles.bar}>
      <Tap label="Alejar" disabled={ratio <= 1} style={styles.button} onPress={() => step(-1)}>
        <Minus color="white" size={21} />
      </Tap>
      <View
        accessible
        accessibilityLabel="Zoom de la cámara"
        accessibilityRole="adjustable"
        accessibilityValue={{ min: 1, max, now: ratio, text: ratioLabel(ratio) }}
        accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
        onAccessibilityAction={({ nativeEvent }) => step(nativeEvent.actionName === 'increment' ? 1 : -1)}
        onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
        onStartShouldSetResponder={() => true}
        onResponderGrant={(e) => {
          drag(true);
          slide(e);
        }}
        onResponderMove={slide}
        onResponderTerminationRequest={() => false}
        onResponderRelease={() => drag(false)}
        onResponderTerminate={() => drag(false)}
        style={styles.rail}
      >
        <View pointerEvents="none" style={styles.track}>
          <View style={[styles.fill, { width: position * width }]} />
          <View style={[styles.thumb, { left: position * width - 10 }]} />
        </View>
      </View>
      <Tap label="Acercar" disabled={ratio >= max} style={styles.button} onPress={() => step(1)}>
        <Plus color="white" size={21} />
      </Tap>
      <Tap label="Restablecer zoom a 1×" style={styles.reset} onPress={() => set(1)}>
        <T color="#88FFF5" size={15} bold style={{ fontVariant: ['tabular-nums'] }}>
          {ratioLabel(ratio)}
        </T>
      </Tap>
    </View>
  );
}

const styles = StyleSheet.create({
  bar: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 4,
    width: '100%',
    maxWidth: 380,
    backgroundColor: '#020617D9',
    borderRadius: 32,
    borderWidth: 1,
    borderColor: '#ffffff38',
  },
  note: { backgroundColor: '#020617D9', padding: 12, borderRadius: 18, textAlign: 'center' },
  button: { alignItems: 'center', justifyContent: 'center', width: 48, height: 48 },
  reset: {
    alignItems: 'center',
    justifyContent: 'center',
    minWidth: 64,
    paddingHorizontal: 7,
    height: 44,
    borderRadius: 24,
    backgroundColor: '#ffffff18',
  },
  rail: { height: 48, justifyContent: 'center', flex: 1 },
  track: { height: 5, backgroundColor: '#64748B', borderRadius: 8 },
  fill: { height: 5, backgroundColor: '#5CFFF2', borderRadius: 8 },
  thumb: {
    position: 'absolute',
    top: -8,
    height: 21,
    width: 21,
    borderRadius: 11,
    backgroundColor: '#fff',
    borderColor: '#5CFFF2',
    borderWidth: 2,
  },
});
