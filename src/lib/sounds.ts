import type { SoundId } from '../types/app';

let audioCtx: AudioContext | null = null;

function getCtx(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
  if (!Ctx) return null;
  if (!audioCtx) audioCtx = new Ctx();
  if (audioCtx.state === 'suspended') {
    audioCtx.resume().catch(() => {});
  }
  return audioCtx;
}

export function playPaySound(soundId: SoundId) {
  if (soundId === 'silent') return;
  const ctx = getCtx();
  if (!ctx) return;
  const now = ctx.currentTime;

  const tone = (freq: number, start: number, dur: number, type: OscillatorType = 'sine', gainPeak = 0.12) => {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now + start);
    gain.gain.setValueAtTime(0.0001, now + start);
    gain.gain.exponentialRampToValueAtTime(gainPeak, now + start + 0.018);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + start + dur);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now + start);
    osc.stop(now + start + dur + 0.02);
  };

  if (soundId === 'royal-chime') {
    tone(587.33, 0.0, 0.34, 'triangle', 0.11);
    tone(880.0, 0.09, 0.38, 'sine', 0.12);
    tone(1174.66, 0.19, 0.52, 'sine', 0.11);
    tone(1760.0, 0.24, 0.48, 'sine', 0.05);
  } else if (soundId === 'classic-ping') {
    tone(987.77, 0.0, 0.2, 'sine', 0.12);
    tone(1318.51, 0.12, 0.42, 'sine', 0.14);
  } else if (soundId === 'vault-drop') {
    tone(196.0, 0.0, 0.22, 'triangle', 0.16);
    tone(392.0, 0.05, 0.35, 'sine', 0.12);
    tone(783.99, 0.12, 0.44, 'sine', 0.09);
  }
}

export function playTapHaptic() {
  if (typeof navigator !== 'undefined' && 'vibrate' in navigator) {
    try {
      navigator.vibrate(14);
    } catch {
      // ignore unsupported
    }
  }
}
