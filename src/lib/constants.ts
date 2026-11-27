import { SoundDefinition, DesignStyle } from './types';

export const SOUND_DEFINITIONS: SoundDefinition[] = [
  { id: 'custom_alarm_1', name: 'Alarm 1 (Melody)', description: 'Uploaded melodious wake-up alarm', file: 'sounds/custom_alarm_1.mp3' },
  { id: 'custom_alarm_2', name: 'Alarm 2 (Pulse)', description: 'Uploaded rhythmic pulsing alert', file: 'sounds/custom_alarm_2.mp3' },
  { id: 'custom_alarm_3', name: 'Alarm 3 (Crystal Bell)', description: 'Uploaded crystal bell chime', file: 'sounds/custom_alarm_3.wav' },
  { id: 'custom_alarm_4', name: 'Alarm 4 (Deep Chime)', description: 'Uploaded deep harmonic resonance chime', file: 'sounds/custom_alarm_4.wav' },
  { id: 'custom_alarm_5', name: 'Alarm 5 (Serene Wave)', description: 'Uploaded serene ambient sound wave', file: 'sounds/custom_alarm_5.wav' },
  { id: 'oxygen', name: 'Oxygen', description: 'Warm Android marimba & dual chime', file: 'sounds/oxygen.wav' },
  { id: 'argon', name: 'Argon', description: 'Upbeat rhythmic electro-chime alarm', file: 'sounds/argon.wav' },
  { id: 'cesium', name: 'Cesium', description: 'Cascading harp bells with rich harmonics', file: 'sounds/cesium.wav' },
  { id: 'digital_beep', name: 'Digital Beep', description: 'Classic dual-frequency crisp beeper', file: 'sounds/digital_beep.wav' },
  { id: 'zen_bowl', name: 'Zen Bowl', description: 'Tibetan singing bowl with deep resonance', file: 'sounds/zen_bowl.wav' },
  { id: 'gentle_chime', name: 'Gentle Chimes', description: 'Crystalline wind chimes & bell pan', file: 'sounds/gentle_chime.wav' },
  { id: 'morning_breeze', name: 'Morning Breeze', description: 'Pentatonic morning flute harmony', file: 'sounds/morning_breeze.wav' },
];

export const DESIGN_STYLES: { id: DesignStyle; name: string; tag: string }[] = [
  { id: 'zen', name: 'Zen Minimal', tag: 'Breathing silver ring & specular glass' },
  { id: 'studio', name: 'Studio Modern', tag: 'Bauhaus segmented tick dial & graphite accent' },
  { id: 'cyber', name: 'Cyber HUD', tag: 'Technical titanium HUD framing & starlight glow' },
  { id: 'spatial', name: 'Spatial 3D', tag: 'Gyroscopic 3D orbital particle halo' },
];

export const QUICK_PRESETS = [
  { label: '+1m', sec: 60 },
  { label: '+5m', sec: 300 },
  { label: '+10m', sec: 600 },
  { label: '+15m', sec: 900 },
  { label: '+25m', sec: 1500 },
  { label: '+45m', sec: 2700 },
  { label: '+60m', sec: 3600 },
];
