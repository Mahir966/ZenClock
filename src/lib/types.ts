export type ThemeMode = 'dark' | 'light';

export type PaletteId =
  | 'midnight'
  | 'silver'
  | 'carbon'
  | 'warm-sand'
  | 'sage'
  | 'arctic'
  | 'oled-black'
  | 'monochrome'
  | 'terminal-green'
  | 'amber-crt'
  | 'retro-arcade'
  | 'cyber-cyan'
  | 'ocean-teal'
  | 'sunset'
  | 'cherry'
  | 'forest'
  | 'lavender'
  | 'solarized';

export interface AquariumLedConfig {
  matrixBg: string;
  matrixBezelBorder: string;
  unlitCell: string;
  waterline: string;
  substrate: string;
  plantColors: [string, string];
  bubbleColor: string;
  foodColor: string;
  sharkTop: string;
  sharkBelly: string;
  sharkEye: string;
  angelBody: string;
  angelFin: string;
  clownPrimary: string;
  clownStripe: string;
  schoolColors: [string, string];
  glowBlur: number;
}

export type DesignStyle = 'zen' | 'studio' | 'cyber' | 'spatial';

export type TimerMode = 'countdown' | 'pomodoro' | 'deep_work' | 'short_break' | 'long_break';

export type FocusCategory = 'countdown' | 'pomodoro' | 'deep_work';

export interface LapItem {
  id: string;
  lapNumber: number;
  lapTimeMs: number;
  overallTimeMs: number;
  timestamp?: number;
}

export interface SoundDefinition {
  id: string;
  name: string;
  description: string;
  file: string;
}

export interface WisdomEntry {
  id: number;
  text: string;
  book: string;
  author: string;
  category: 'Productivity' | 'Philosophy' | 'Discipline' | 'Psychology' | 'Wealth & Judgment' | 'Leadership';
}

export interface FocusSessionRecord {
  id: string;
  mode: FocusCategory;
  plannedSeconds: number;
  actualSeconds: number;
  completedAt: number;
  dateKey: string;
  completionType: 'natural' | 'manual_finish';
}

export interface DailyFocusPoint {
  dateKey: string;
  label: string;
  shortDay: string;
  seconds: number;
  minutes: number;
  sessions: number;
}

export interface FocusAnalyticsSummary {
  totalSessions: number;
  totalSeconds: number;
  todaySessions: number;
  todaySeconds: number;
  yesterdaySeconds: number;
  weekSessions: number;
  weekSeconds: number;
  currentStreakDays: number;
  bestStreakDays: number;
  dailySeries: DailyFocusPoint[];
  recentSessions: FocusSessionRecord[];
  dailyDeltaPct: number | null; // null if no baseline from yesterday
}
