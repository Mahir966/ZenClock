/**
 * ZenClock Audio Engine
 * Supports local audio files, procedural Web Audio synthesis fallback,
 * real-time master volume modulation, mute management, and optional aquarium ambient audio.
 */

import { SOUND_DEFINITIONS } from './constants';

let currentAudio: HTMLAudioElement | null = null;
let previewAudio: HTMLAudioElement | null = null;
let synthInterval: number | null = null;
let previewEndTimeout: number | null = null;
let audioCtx: AudioContext | null = null;
let masterGainNode: GainNode | null = null;

// Optional Aquarium Ambient Sound Engine state
let aquariumAmbientEnabled = false;
let ambientNoiseSource: AudioBufferSourceNode | null = null;
let ambientFilterNode: BiquadFilterNode | null = null;
let ambientGainNode: GainNode | null = null;
let ambientBubbleTimer: number | null = null;

let masterVolume = 0.85;
let masterMuted = false;
let activeSoundId = 'custom_alarm_1';

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  if (!audioCtx) {
    const Ctx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (Ctx) audioCtx = new Ctx();
  }
  if (audioCtx && audioCtx.state === 'suspended') {
    audioCtx.resume().catch(() => {});
  }
  return audioCtx;
}

function getMasterGain(ctx: AudioContext): GainNode {
  if (!masterGainNode) {
    masterGainNode = ctx.createGain();
    const effective = masterMuted ? 0 : Math.max(0, Math.min(1, masterVolume));
    masterGainNode.gain.setValueAtTime(effective, ctx.currentTime);
    masterGainNode.connect(ctx.destination);
  }
  return masterGainNode;
}

export function unlockAudio(): boolean {
  try {
    const ctx = getAudioContext();
    if (ctx && ctx.state === 'suspended') {
      ctx.resume().catch(() => {});
    }
    if (ctx) {
      const buf = ctx.createBuffer(1, 1, 22050);
      const src = ctx.createBufferSource();
      src.buffer = buf;
      src.connect(ctx.destination);
      src.start(0);
    }
    return true;
  } catch {
    return false;
  }
}

function resolveAssetUrl(filePath: string): string {
  if (typeof window === 'undefined') return filePath;
  const base = (process.env.NEXT_PUBLIC_BASE_PATH || '').replace(/\/$/, '');
  const clean = filePath.startsWith('/') ? filePath.slice(1) : filePath;
  return base ? `${base}/${clean}` : `./${clean}`;
}

export function playAlarm(soundId: string, volume: number, isMuted: boolean) {
  masterVolume = Math.max(0, Math.min(1, isNaN(volume) ? 0.85 : volume));
  masterMuted = isMuted;
  activeSoundId = soundId;

  stopAlarm();
  if (isMuted) return; // Visual alert triggers regardless of mute

  const sound = SOUND_DEFINITIONS.find((s) => s.id === soundId) || SOUND_DEFINITIONS[0];
  const url = resolveAssetUrl(sound.file);

  try {
    const audio = new Audio(url);
    audio.loop = true;
    audio.volume = masterVolume;
    const promise = audio.play();
    if (promise !== undefined) {
      promise.catch(() => {
        playSynthAlarm(soundId);
      });
    }
    currentAudio = audio;
  } catch {
    playSynthAlarm(soundId);
  }
}

export function stopAlarm() {
  if (currentAudio) {
    try {
      currentAudio.pause();
      currentAudio.currentTime = 0;
    } catch {}
    currentAudio = null;
  }
  if (synthInterval !== null) {
    window.clearInterval(synthInterval);
    synthInterval = null;
  }
}

export function previewSound(soundId: string, volume: number, onEnded?: () => void) {
  stopPreview();

  masterVolume = Math.max(0, Math.min(1, isNaN(volume) ? 0.85 : volume));
  activeSoundId = soundId;
  const effective = masterMuted ? 0 : masterVolume;

  const sound = SOUND_DEFINITIONS.find((s) => s.id === soundId) || SOUND_DEFINITIONS[0];
  const url = resolveAssetUrl(sound.file);

  try {
    const audio = new Audio(url);
    audio.loop = false;
    audio.volume = effective;
    const promise = audio.play();
    if (promise !== undefined) {
      promise.catch(() => {
        playSynthTone(soundId);
        previewEndTimeout = window.setTimeout(() => {
          onEnded?.();
        }, soundId === 'zen_bowl' ? 1900 : 900);
      });
    }
    previewAudio = audio;
    audio.onended = () => {
      if (previewAudio === audio) previewAudio = null;
      onEnded?.();
    };
  } catch {
    playSynthTone(soundId);
    previewEndTimeout = window.setTimeout(() => {
      onEnded?.();
    }, 900);
  }
}

export function stopPreview() {
  if (previewEndTimeout !== null) {
    window.clearTimeout(previewEndTimeout);
    previewEndTimeout = null;
  }
  if (previewAudio) {
    try {
      previewAudio.onended = null;
      previewAudio.pause();
      previewAudio.currentTime = 0;
    } catch {}
    previewAudio = null;
  }
}

/**
 * Real-time master volume updater.
 * Immediately modulates active HTMLAudioElements and Web Audio Master GainNode.
 */
export function updateVolume(volume: number, isMuted: boolean) {
  masterVolume = Math.max(0, Math.min(1, isNaN(volume) ? 0.85 : volume));
  masterMuted = isMuted;
  const effective = isMuted ? 0 : masterVolume;

  if (currentAudio) {
    try {
      currentAudio.volume = effective;
    } catch {}
  }

  if (previewAudio) {
    try {
      previewAudio.volume = effective;
    } catch {}
  }

  if (audioCtx) {
    try {
      const master = getMasterGain(audioCtx);
      master.gain.setValueAtTime(effective, audioCtx.currentTime);
    } catch {}
  }
}

let lastChirpTime = 0;
export function playVolumeFeedbackChirp() {
  if (masterMuted) return;
  const nowMs = Date.now();
  if (nowMs - lastChirpTime < 90) return;
  lastChirpTime = nowMs;

  if (currentAudio && !currentAudio.paused) return;
  if (previewAudio && !previewAudio.paused) return;

  try {
    const ctx = getAudioContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    const master = getMasterGain(ctx);

    osc.type = 'sine';
    osc.frequency.setValueAtTime(880, now);
    osc.frequency.exponentialRampToValueAtTime(1320, now + 0.05);

    gain.gain.setValueAtTime(0.18, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.06);

    osc.connect(gain);
    gain.connect(master);

    osc.start(now);
    osc.stop(now + 0.07);
  } catch {}
}

/**
 * Optional User-Controlled Aquarium Ambient Sound Engine
 */
function triggerSoftBubblePop() {
  if (!aquariumAmbientEnabled || masterMuted) return;
  try {
    const ctx = getAudioContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    const master = getMasterGain(ctx);

    const baseFreq = 320 + Math.random() * 440;
    osc.type = 'sine';
    osc.frequency.setValueAtTime(baseFreq, now);
    osc.frequency.exponentialRampToValueAtTime(baseFreq * 1.9, now + 0.09);

    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.04, now + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0005, now + 0.11);

    osc.connect(gain);
    gain.connect(master);
    osc.start(now);
    osc.stop(now + 0.12);
  } catch {}
}

export function playAquariumFeedPlop() {
  if (!aquariumAmbientEnabled || masterMuted) return;
  try {
    const ctx = getAudioContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    const master = getMasterGain(ctx);

    osc.type = 'sine';
    osc.frequency.setValueAtTime(480, now);
    osc.frequency.exponentialRampToValueAtTime(220, now + 0.04);
    osc.frequency.exponentialRampToValueAtTime(720, now + 0.11);

    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.08, now + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0005, now + 0.13);

    osc.connect(gain);
    gain.connect(master);
    osc.start(now);
    osc.stop(now + 0.14);
  } catch {}
}

export function setAquariumAmbientAudio(enabled: boolean): boolean {
  aquariumAmbientEnabled = enabled;
  stopAquariumAmbientAudio(false);

  if (!enabled) return false;

  try {
    unlockAudio();
    const ctx = getAudioContext();
    if (!ctx) return false;

    const bufferSize = ctx.sampleRate * 3;
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    let lastOut = 0;
    for (let i = 0; i < bufferSize; i++) {
      const white = Math.random() * 2 - 1;
      // Soft brownian water murmur
      data[i] = (lastOut + 0.025 * white) / 1.025;
      lastOut = data[i];
      data[i] *= 2.2;
    }

    const src = ctx.createBufferSource();
    src.buffer = buffer;
    src.loop = true;

    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(340, ctx.currentTime);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.06, ctx.currentTime);

    const master = getMasterGain(ctx);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(master);
    src.start(0);

    ambientNoiseSource = src;
    ambientFilterNode = filter;
    ambientGainNode = gain;

    const scheduleBubble = () => {
      if (!aquariumAmbientEnabled) return;
      triggerSoftBubblePop();
      ambientBubbleTimer = window.setTimeout(scheduleBubble, 900 + Math.random() * 2400);
    };
    ambientBubbleTimer = window.setTimeout(scheduleBubble, 600);
    return true;
  } catch {
    aquariumAmbientEnabled = false;
    return false;
  }
}

export function stopAquariumAmbientAudio(resetFlag: boolean = true) {
  if (resetFlag) aquariumAmbientEnabled = false;
  if (ambientBubbleTimer !== null) {
    window.clearTimeout(ambientBubbleTimer);
    ambientBubbleTimer = null;
  }
  if (ambientNoiseSource) {
    try {
      ambientNoiseSource.stop();
      ambientNoiseSource.disconnect();
    } catch {}
    ambientNoiseSource = null;
  }
  if (ambientFilterNode) {
    try {
      ambientFilterNode.disconnect();
    } catch {}
    ambientFilterNode = null;
  }
  if (ambientGainNode) {
    try {
      ambientGainNode.disconnect();
    } catch {}
    ambientGainNode = null;
  }
}

/**
 * Procedural Web Audio Synthesis for instant zero-dependency fallback.
 */
function playSynthTone(soundId: string) {
  if (masterMuted) return;
  const ctx = getAudioContext();
  if (!ctx) return;
  if (ctx.state === 'suspended') ctx.resume().catch(() => {});

  const now = ctx.currentTime;
  const osc = ctx.createOscillator();
  const toneGain = ctx.createGain();
  const master = getMasterGain(ctx);

  let f1 = 523.25;
  let f2 = 1046.5;
  if (soundId === 'argon') {
    f1 = 739.99;
    f2 = 1479.98;
  } else if (soundId === 'cesium') {
    f1 = 587.33;
    f2 = 1174.66;
  } else if (soundId === 'digital_beep') {
    f1 = 880;
    f2 = 1760;
  } else if (soundId === 'zen_bowl') {
    f1 = 261.63;
    f2 = 523.25;
  } else if (soundId === 'gentle_chime') {
    f1 = 1174.66;
    f2 = 2349.32;
  }

  osc.type = soundId === 'digital_beep' ? 'square' : soundId === 'zen_bowl' ? 'sine' : 'triangle';
  osc.frequency.setValueAtTime(f1, now);
  osc.frequency.exponentialRampToValueAtTime(f2, now + 0.3);

  toneGain.gain.setValueAtTime(0.35, now);
  toneGain.gain.exponentialRampToValueAtTime(0.0001, now + (soundId === 'zen_bowl' ? 1.8 : 0.8));

  osc.connect(toneGain);
  toneGain.connect(master);

  osc.start(now);
  osc.stop(now + (soundId === 'zen_bowl' ? 1.9 : 0.85));
}

function playSynthAlarm(soundId: string) {
  if (synthInterval !== null) return;
  playSynthTone(soundId);
  synthInterval = window.setInterval(() => {
    playSynthTone(activeSoundId || soundId);
  }, 900);
}
