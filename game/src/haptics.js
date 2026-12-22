// Vibration. The iOS app exposes a "haptics" message handler; in a plain browser this does nothing.

const MIN_GAP = 70; // milliseconds between two vibrations
let lastSent = 0;

/** @param {'light' | 'medium' | 'heavy' | 'success' | 'failure'} kind */
export function vibrate(kind) {
  const handler = window.webkit?.messageHandlers?.haptics;
  const now = performance.now();
  if (!handler || now - lastSent < MIN_GAP) return;
  lastSent = now;
  handler.postMessage(kind);
}
