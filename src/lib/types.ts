export type ThemeMode = 'dark' | 'light';

export type PaletteId = 'midnight' | 'silver' | 'carbon' | 'warm-sand' | 'sage' | 'arctic';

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
