// Zero-latency Web Audio API synthesized soft chimes (no external audio files)

let audioCtx: AudioContext | null = null;

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctx) return null;
  if (!audioCtx) {
    audioCtx = new Ctx();
  }
  if (audioCtx.state === 'suspended') {
    void audioCtx.resume();
  }
  return audioCtx;
}

function playTone(freq: number, startOffset: number, duration: number, peakGain = 0.08): void {
  const ctx = getAudioContext();
  if (!ctx) return;

  const now = ctx.currentTime + startOffset;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();

  osc.type = 'sine';
  osc.frequency.setValueAtTime(freq, now);

  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.exponentialRampToValueAtTime(peakGain, now + 0.03);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

  osc.connect(gain);
  gain.connect(ctx.destination);

  osc.start(now);
  osc.stop(now + duration + 0.02);
}

export function playFocusCompleteChime(): void {
  // Warm pentatonic ascending triad (C5 -> E5 -> G5 -> C6)
  playTone(523.25, 0, 0.45, 0.07);
  playTone(659.25, 0.14, 0.5, 0.07);
  playTone(783.99, 0.28, 0.55, 0.07);
  playTone(1046.5, 0.42, 0.85, 0.06);
}

export function playBreakCompleteChime(): void {
  // Gentle two-note chime (G4 -> D5)
  playTone(392.0, 0, 0.45, 0.06);
  playTone(587.33, 0.18, 0.65, 0.06);
}

export function playWitherChime(): void {
  // Soft descending muted tone (E4 -> C4)
  playTone(329.63, 0, 0.35, 0.05);
  playTone(261.63, 0.18, 0.5, 0.04);
}
