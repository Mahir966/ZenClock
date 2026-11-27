import { DailyFocusPoint, FocusAnalyticsSummary, FocusCategory, FocusSessionRecord } from './types';

export const ANALYTICS_STORAGE_KEY = 'zenclock_analytics_v1';
const MAX_STORED_SESSIONS = 1000;

export function toLocalDateKey(date: Date = new Date()): string {
  const y = date.getFullYear();
  const m = (date.getMonth() + 1).toString().padStart(2, '0');
  const d = date.getDate().toString().padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function parseDateKey(key: string): Date {
  const [y, m, d] = key.split('-').map(Number);
  return new Date(y, (m || 1) - 1, d || 1);
}

function shiftDateKey(key: string, deltaDays: number): string {
  const dt = parseDateKey(key);
  dt.setDate(dt.getDate() + deltaDays);
  return toLocalDateKey(dt);
}

export function isValidFocusCategory(mode: string): mode is FocusCategory {
  return mode === 'countdown' || mode === 'pomodoro' || mode === 'deep_work';
}

export function loadFocusSessions(): FocusSessionRecord[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(ANALYTICS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter(
        (item): item is FocusSessionRecord =>
          Boolean(item) &&
          typeof item.id === 'string' &&
          isValidFocusCategory(item.mode) &&
          typeof item.actualSeconds === 'number' &&
          item.actualSeconds > 0 &&
          typeof item.plannedSeconds === 'number' &&
          typeof item.completedAt === 'number' &&
          typeof item.dateKey === 'string'
      )
      .sort((a, b) => b.completedAt - a.completedAt)
      .slice(0, MAX_STORED_SESSIONS);
  } catch {
    return [];
  }
}

export function saveFocusSessions(sessions: FocusSessionRecord[]): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(
      ANALYTICS_STORAGE_KEY,
      JSON.stringify(sessions.slice(0, MAX_STORED_SESSIONS))
    );
  } catch {}
}

export function recordFocusSession(params: {
  mode: FocusCategory;
  plannedSeconds: number;
  actualSeconds: number;
  completionType: 'natural' | 'manual_finish';
  completedAt?: number;
}): FocusSessionRecord[] {
  const actual = Math.max(1, Math.round(params.actualSeconds));
  const planned = Math.max(1, Math.round(params.plannedSeconds));
  const ts = params.completedAt ?? Date.now();
  const entry: FocusSessionRecord = {
    id: `${ts}-${Math.random().toString(36).slice(2, 8)}`,
    mode: params.mode,
    plannedSeconds: planned,
    actualSeconds: actual,
    completedAt: ts,
    dateKey: toLocalDateKey(new Date(ts)),
    completionType: params.completionType,
  };
  const next = [entry, ...loadFocusSessions()].slice(0, MAX_STORED_SESSIONS);
  saveFocusSessions(next);
  return next;
}

export function clearAllFocusSessions(): FocusSessionRecord[] {
  saveFocusSessions([]);
  return [];
}

export function deleteFocusSessionById(id: string): FocusSessionRecord[] {
  const next = loadFocusSessions().filter((s) => s.id !== id);
  saveFocusSessions(next);
  return next;
}

export function computeAnalyticsSummary(
  sessions: FocusSessionRecord[],
  now: Date = new Date()
): FocusAnalyticsSummary {
  const todayKey = toLocalDateKey(now);
  const yesterdayKey = shiftDateKey(todayKey, -1);

  const byDaySeconds = new Map<string, number>();
  const byDaySessions = new Map<string, number>();

  let totalSeconds = 0;
  for (const s of sessions) {
    totalSeconds += s.actualSeconds;
    byDaySeconds.set(s.dateKey, (byDaySeconds.get(s.dateKey) || 0) + s.actualSeconds);
    byDaySessions.set(s.dateKey, (byDaySessions.get(s.dateKey) || 0) + 1);
  }

  const todaySeconds = byDaySeconds.get(todayKey) || 0;
  const todaySessions = byDaySessions.get(todayKey) || 0;
  const yesterdaySeconds = byDaySeconds.get(yesterdayKey) || 0;

  // Build rolling 7-day series ending today
  const dailySeries: DailyFocusPoint[] = [];
  let weekSeconds = 0;
  let weekSessions = 0;
  const weekdayNames = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  const shortLetters = ['S', 'M', 'T', 'W', 'T', 'F', 'S'];

  for (let offset = -6; offset <= 0; offset++) {
    const key = shiftDateKey(todayKey, offset);
    const dt = parseDateKey(key);
    const dayIdx = dt.getDay();
    const sec = byDaySeconds.get(key) || 0;
    const count = byDaySessions.get(key) || 0;
    weekSeconds += sec;
    weekSessions += count;
    dailySeries.push({
      dateKey: key,
      label: `${weekdayNames[dayIdx]} ${dt.getDate()}`,
      shortDay: shortLetters[dayIdx],
      seconds: sec,
      minutes: Math.round((sec / 60) * 10) / 10,
      sessions: count,
    });
  }

  // Compute current streak (consecutive local days with >= 1 completed focus session)
  // If today has sessions, count consecutive days back from today;
  // otherwise if yesterday has sessions, preserve active streak ending yesterday.
  let currentStreakDays = 0;
  if (sessions.length > 0) {
    let cursor = byDaySessions.has(todayKey)
      ? todayKey
      : byDaySessions.has(yesterdayKey)
      ? yesterdayKey
      : null;
    while (cursor && (byDaySessions.get(cursor) || 0) > 0) {
      currentStreakDays++;
      cursor = shiftDateKey(cursor, -1);
    }
  }

  // Compute best historical streak
  let bestStreakDays = 0;
  if (byDaySessions.size > 0) {
    const sortedDays = Array.from(byDaySessions.keys()).sort();
    let run = 0;
    let prev: string | null = null;
    for (const day of sortedDays) {
      if (prev && shiftDateKey(prev, 1) === day) {
        run++;
      } else {
        run = 1;
      }
      if (run > bestStreakDays) bestStreakDays = run;
      prev = day;
    }
  }

  const dailyDeltaPct =
    yesterdaySeconds > 0
      ? Math.round(((todaySeconds - yesterdaySeconds) / yesterdaySeconds) * 100)
      : null;

  return {
    totalSessions: sessions.length,
    totalSeconds,
    todaySessions,
    todaySeconds,
    yesterdaySeconds,
    weekSessions,
    weekSeconds,
    currentStreakDays,
    bestStreakDays,
    dailySeries,
    recentSessions: [...sessions].sort((a, b) => b.completedAt - a.completedAt),
    dailyDeltaPct,
  };
}

export function formatDurationHuman(totalSeconds: number): string {
  const s = Math.max(0, Math.round(totalSeconds));
  if (s === 0) return '0m';
  if (s < 60) return `${s}s`;
  const hrs = Math.floor(s / 3600);
  const mins = Math.floor((s % 3600) / 60);
  if (hrs > 0) {
    return mins > 0 ? `${hrs}h ${mins}m` : `${hrs}h`;
  }
  return `${mins}m`;
}
