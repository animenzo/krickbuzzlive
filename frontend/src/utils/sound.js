let audioCtx = null;

function getCtx() {
  if (typeof window === 'undefined') return null;
  const Ctx = window.AudioContext || window.webkitAudioContext;
  if (!Ctx) return null;
  if (!audioCtx) audioCtx = new Ctx();
  if (audioCtx.state === 'suspended') audioCtx.resume().catch(() => {});
  return audioCtx;
}

function playTone(freq, durationMs, type = 'triangle', gainPeak = 0.06, delayMs = 0) {
  const ctx = getCtx();
  if (!ctx) return;
  const start = ctx.currentTime + delayMs / 1000;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, start);
  gain.gain.setValueAtTime(0.0001, start);
  gain.gain.exponentialRampToValueAtTime(gainPeak, start + 0.015);
  gain.gain.exponentialRampToValueAtTime(0.0001, start + durationMs / 1000);
  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(start);
  osc.stop(start + durationMs / 1000 + 0.02);
}

/**
 * Lightweight synthesized stadium audio cues + haptics (no external mp3 files).
 */
export function playMatchSound(kind) {
  if (kind === 'four') {
    playTone(523.25, 110, 'triangle', 0.055, 0);
    playTone(659.25, 160, 'triangle', 0.055, 80);
    if (navigator.vibrate) navigator.vibrate(25);
  } else if (kind === 'six') {
    playTone(523.25, 120, 'sine', 0.06, 0);
    playTone(659.25, 140, 'sine', 0.06, 90);
    playTone(783.99, 260, 'sine', 0.07, 175);
    if (navigator.vibrate) navigator.vibrate([35, 30, 50]);
  } else if (kind === 'wicket') {
    playTone(220, 140, 'sawtooth', 0.05, 0);
    playTone(146.83, 280, 'sawtooth', 0.05, 95);
    if (navigator.vibrate) navigator.vibrate([80, 45, 90]);
  }
}
