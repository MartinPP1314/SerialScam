import { requireNativeModule } from 'expo';
import { Engine, type Native } from '../core/engine';
const native = requireNativeModule<Native & {
  buildInfo?: () => { id: string; version: string; code: number };
}>('SerialScanEngine');
export const engine = new Engine(native);
export const buildInfo = native.buildInfo?.();
export const isNext = buildInfo?.id === 'cl.serialscan.mobile.next';
