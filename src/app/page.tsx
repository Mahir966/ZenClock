'use client';

import React, { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import * as THREE from 'three';
import confetti from 'canvas-confetti';
import {
  Play,
  Pause,
  RotateCcw,
  SlidersHorizontal,
  Volume2,
  VolumeX,
  Sun,
  Moon,
  Maximize2,
  Minimize2,
  BellRing,
  BellOff,
  Bell,
  Clock,
  Sparkles,
  Zap,
  Coffee,
  Flame,
  Watch,
  Flag,
  Copy,
  Check,
  Plus,
  Minus,
  X,
  Globe,
  Activity,
  Layers,
  Palette,
  CheckCircle2,
} from 'lucide-react';

import {
  DesignStyle,
  TimerMode,
  LapItem,
  PaletteId,
  FocusSessionRecord,
} from '@/lib/types';
import { SOUND_DEFINITIONS, DESIGN_STYLES, QUICK_PRESETS } from '@/lib/constants';
import { PALETTES, PALETTE_LIST, DEFAULT_PALETTE_ID } from '@/lib/palettes';
import { formatTime, formatStopwatch, splitSeconds, cn, getBanglaDate, getHijriDate } from '@/lib/utils';
import {
  loadFocusSessions,
  recordFocusSession,
  clearAllFocusSessions,
  deleteFocusSessionById,
  computeAnalyticsSummary,
  isValidFocusCategory,
} from '@/lib/analytics';
import {
  playAlarm,
  stopAlarm,
  previewSound,
  stopPreview,
  updateVolume,
  playVolumeFeedbackChirp,
  unlockAudio,
} from '@/lib/audio';
import { FocusAnalyticsCard } from '@/components/FocusAnalyticsCard';
import { WisdomAquariumCard } from '@/components/WisdomAquariumCard';

const STORAGE_KEY = 'zenclock_prefs_v4';
const LEGACY_STORAGE_KEY = 'zenclock_prefs_v3';
const SSR_FALLBACK_DATE = new Date(Date.UTC(2026, 0, 1, 12, 0, 0));

interface WeatherInfo {
  temp: number;
  icon: string;
  city: string;
}

const WMO_ICONS: Record<number, string> = {
  0: '☀️', 1: '🌤️', 2: '⛅', 3: '☁️',
  45: '🌫️', 48: '🌫️',
  51: '🌦️', 53: '🌧️', 55: '🌧️', 56: '🌧️', 57: '🌧️',
  61: '🌧️', 63: '🌧️', 65: '🌧️', 66: '🌧️', 67: '🌧️',
  71: '❄️', 73: '❄️', 75: '❄️', 77: '❄️',
  80: '🌦️', 81: '🌧️', 82: '🌧️',
  85: '❄️', 86: '❄️',
  95: '⛈️', 96: '⛈️', 99: '⛈️',
};

const TIMER_MODES: { id: TimerMode; label: string; shortLabel: string; icon: React.ComponentType<{ className?: string }> }[] = [
  { id: 'countdown', label: 'Custom', shortLabel: 'Custom', icon: Sparkles },
  { id: 'pomodoro', label: 'Pomodoro (25m)', shortLabel: 'Pomodoro', icon: Flame },
  { id: 'deep_work', label: 'Deep Work (50m)', shortLabel: 'Deep 50m', icon: Zap },
  { id: 'short_break', label: 'Short Break (5m)', shortLabel: 'Break 5m', icon: Coffee },
  { id: 'long_break', label: 'Long Break (15m)', shortLabel: 'Break 15m', icon: Coffee },
];

export default function ZenClockApp() {
  // Theme & Appearance State
  const [theme, setTheme] = useState<'dark' | 'light'>('dark');
  const [palette, setPalette] = useState<PaletteId>(DEFAULT_PALETTE_ID);
  const [isPaletteMenuOpen, setIsPaletteMenuOpen] = useState(false);
  const [designStyle, setDesignStyle] = useState<DesignStyle>('zen');
  const [selectedSound, setSelectedSound] = useState('custom_alarm_1');
  const [volume, setVolume] = useState(0.85);
  const [isMuted, setIsMuted] = useState(false);
  const [enable3D, setEnable3D] = useState(true);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [isCustomPickerOpen, setIsCustomPickerOpen] = useState(false);
  const [prefsHydrated, setPrefsHydrated] = useState(false);

  // Weather State
  const [weather, setWeather] = useState<WeatherInfo>({
    temp: 24,
    icon: '🌤️',
    city: 'Local Area',
  });
  const [isWeatherRefreshing, setIsWeatherRefreshing] = useState(false);

  // Active Completion Alarm State
  const [isAlarmActive, setIsAlarmActive] = useState(false);
  const [alarmMessage, setAlarmMessage] = useState("Time's Up!");

  // Timer & Study State
  const [timerMode, setTimerMode] = useState<TimerMode>('countdown');
  const [duration, setDuration] = useState(1500); // 25 mins default
  const [remaining, setRemaining] = useState(1500);
  const [isTimerRunning, setIsTimerRunning] = useState(false);
  const [isTimerPaused, setIsTimerPaused] = useState(false);
  const [elapsedFocusSec, setElapsedFocusSec] = useState(0);

  // Pomodoro Cycle Indicator (1..4)
  const [studySessionNumber, setStudySessionNumber] = useState(1);

  // Real Focus Analytics State (Zero fabricated data)
  const [focusSessions, setFocusSessions] = useState<FocusSessionRecord[]>([]);

  // Stopwatch State
  const [swElapsedMs, setSwElapsedMs] = useState(0);
  const [isSwRunning, setIsSwRunning] = useState(false);
  const [isSwPaused, setIsSwPaused] = useState(false);
  const [laps, setLaps] = useState<LapItem[]>([]);
  const [copiedLaps, setCopiedLaps] = useState(false);

  // System Time State (Live Clock)
  const [currentTime, setCurrentTime] = useState<Date | null>(null);
  const [smoothSweep, setSmoothSweep] = useState(true);
  const [use24Hour, setUse24Hour] = useState(false);

  // Custom Time Inputs
  const [customHours, setCustomHours] = useState(0);
  const [customMinutes, setCustomMinutes] = useState(25);
  const [customSeconds, setCustomSeconds] = useState(0);

  // Sound Previewing state
  const [previewingId, setPreviewingId] = useState<string | null>(null);

  // Refs for accurate timing
  const timerTargetEndRef = useRef<number | null>(null);
  const focusRunStartRef = useRef<number | null>(null);
  const focusAccumSecRef = useRef<number>(0);
  const swStartTimeRef = useRef<number | null>(null);
  const swAccumulatedRef = useRef<number>(0);
  const swLastLapElapsedRef = useRef<number>(0);
  const swAnimFrameRef = useRef<number | null>(null);
  const threeCanvasRef = useRef<HTMLDivElement>(null);
  const paletteMenuRef = useRef<HTMLDivElement>(null);

  // Sync CSS design tokens dynamically on theme/palette changes
  const applyThemeAndPaletteTokens = useCallback((nextTheme: 'dark' | 'light', nextPalette: PaletteId) => {
    if (typeof document === 'undefined') return;
    const root = document.documentElement;
    const paletteObj = PALETTES[nextPalette] || PALETTES.midnight;
    const vars = nextTheme === 'light' ? paletteObj.lightCssVars : paletteObj.cssVars;

    root.classList.toggle('dark', nextTheme === 'dark');
    root.classList.toggle('light', nextTheme === 'light');
    root.setAttribute('data-palette', nextPalette);

    Object.entries(vars).forEach(([key, val]) => {
      root.style.setProperty(key, val);
    });
  }, []);

  // Load persisted preferences, weather cache, and real analytics on mount
  useEffect(() => {
    try {
      const savedPalette = localStorage.getItem('zenclock_palette') as PaletteId | null;
      const savedTheme = localStorage.getItem('zenclock_theme') as 'dark' | 'light' | null;
      const storedRaw = localStorage.getItem(STORAGE_KEY) || localStorage.getItem(LEGACY_STORAGE_KEY);

      let initialTheme: 'dark' | 'light' = 'dark';
      let initialPalette: PaletteId = DEFAULT_PALETTE_ID;

      if (savedTheme === 'light' || savedTheme === 'dark') {
        initialTheme = savedTheme;
      } else if (window.matchMedia?.('(prefers-color-scheme: light)').matches) {
        initialTheme = 'light';
      }

      if (savedPalette && PALETTES[savedPalette]) {
        initialPalette = savedPalette;
      }

      if (storedRaw) {
        const p = JSON.parse(storedRaw);
        if (!savedTheme && (p.theme === 'dark' || p.theme === 'light')) initialTheme = p.theme;
        if (p.palette && PALETTES[p.palette as PaletteId]) initialPalette = p.palette as PaletteId;
        if (p.designStyle && ['zen', 'studio', 'cyber', 'spatial'].includes(p.designStyle)) {
          setDesignStyle(p.designStyle);
        }
        if (p.selectedSound) setSelectedSound(p.selectedSound);
        if (typeof p.volume === 'number' && !isNaN(p.volume)) {
          const clamped = Math.max(0, Math.min(1, p.volume));
          setVolume(clamped);
          updateVolume(clamped, Boolean(p.isMuted));
        }
        if (typeof p.isMuted === 'boolean') setIsMuted(p.isMuted);
        if (typeof p.enable3D === 'boolean') setEnable3D(p.enable3D);
        if (typeof p.studySessionNumber === 'number' && p.studySessionNumber >= 1 && p.studySessionNumber <= 4) {
          setStudySessionNumber(p.studySessionNumber);
        }
      }

      setTheme(initialTheme);
      setPalette(initialPalette);
      applyThemeAndPaletteTokens(initialTheme, initialPalette);

      // Restore cached weather silently
      const cachedWeather = localStorage.getItem('zenclock_weather');
      if (cachedWeather) {
        const cw = JSON.parse(cachedWeather);
        if (cw && typeof cw.temp === 'number' && cw.city) {
          setWeather(cw);
        }
      }

      // Load real completed focus sessions
      setFocusSessions(loadFocusSessions());
    } catch {}
    setPrefsHydrated(true);
  }, [applyThemeAndPaletteTokens]);

  // Keep DOM CSS tokens synchronized whenever theme or palette updates
  useEffect(() => {
    applyThemeAndPaletteTokens(theme, palette);
    if (!prefsHydrated) return;
    try {
      localStorage.setItem('zenclock_theme', theme);
      localStorage.setItem('zenclock_palette', palette);
    } catch {}
  }, [theme, palette, prefsHydrated, applyThemeAndPaletteTokens]);

  const changePalette = useCallback((id: PaletteId) => {
    setPalette(id);
  }, []);

  // Keep Audio Engine synchronized cleanly whenever React volume/mute state changes
  useEffect(() => {
    if (!prefsHydrated) return;
    updateVolume(volume, isMuted);
  }, [volume, isMuted, prefsHydrated]);

  // Shared mute toggle & volume modulation handlers
  const toggleMute = useCallback(() => {
    setIsMuted((prev) => {
      const next = !prev;
      updateVolume(volume, next);
      return next;
    });
  }, [volume]);

  const handleVolumeChange = useCallback(
    (rawValue: number, withFeedback: boolean) => {
      const clamped = Math.max(0, Math.min(1, Number.isFinite(rawValue) ? rawValue : 0.85));
      unlockAudio();
      const nextMuted = clamped > 0 && isMuted ? false : isMuted;
      if (nextMuted !== isMuted) setIsMuted(nextMuted);
      setVolume(clamped);
      updateVolume(clamped, nextMuted);
      if (withFeedback && !nextMuted && clamped > 0) {
        playVolumeFeedbackChirp();
      }
    },
    [isMuted]
  );

  // Close palette menu when clicking outside
  useEffect(() => {
    if (!isPaletteMenuOpen) return;
    const handleOutside = (e: PointerEvent) => {
      if (paletteMenuRef.current && !paletteMenuRef.current.contains(e.target as Node)) {
        setIsPaletteMenuOpen(false);
      }
    };
    window.addEventListener('pointerdown', handleOutside);
    return () => window.removeEventListener('pointerdown', handleOutside);
  }, [isPaletteMenuOpen]);

  // Persist general preferences after hydration
  useEffect(() => {
    if (!prefsHydrated) return;
    try {
      localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify({
          theme,
          palette,
          designStyle,
          selectedSound,
          volume,
          isMuted,
          enable3D,
          studySessionNumber,
        })
      );
    } catch {}
  }, [prefsHydrated, theme, palette, designStyle, selectedSound, volume, isMuted, enable3D, studySessionNumber]);

  // Fullscreen change listener
  useEffect(() => {
    const handleFsChange = () => setIsFullscreen(!!document.fullscreenElement);
    document.addEventListener('fullscreenchange', handleFsChange);
    return () => document.removeEventListener('fullscreenchange', handleFsChange);
  }, []);

  const toggleFullscreen = async () => {
    try {
      if (!document.fullscreenElement) {
        await document.documentElement.requestFullscreen();
      } else {
        await document.exitFullscreen();
      }
    } catch {}
  };

  // IP-based weather fetch with 3-tier geo fallback + reverse-geocode city + timezone fallback
  const fetchWeather = useCallback(async () => {
    setIsWeatherRefreshing(true);
    let latitude: number | null = null;
    let longitude: number | null = null;
    let city: string | null = null;

    try {
      const res = await fetch('https://ipwho.is/');
      if (res.ok) {
        const data = await res.json();
        if (data && data.success && data.latitude && data.longitude) {
          latitude = Number(data.latitude);
          longitude = Number(data.longitude);
          city = data.city || data.region || null;
        }
      }
    } catch {}

    if (!latitude || !longitude) {
      try {
        const res = await fetch('https://get.geojs.io/v1/ip/geo.json');
        if (res.ok) {
          const data = await res.json();
          if (data && data.latitude && data.longitude) {
            latitude = parseFloat(data.latitude);
            longitude = parseFloat(data.longitude);
            city = data.city || data.region || null;
          }
        }
      } catch {}
    }

    if (!latitude || !longitude || !city) {
      try {
        const query =
          latitude && longitude
            ? `?latitude=${latitude}&longitude=${longitude}&localityLanguage=en`
            : '';
        const res = await fetch(`https://api.bigdatacloud.net/data/reverse-geocode-client${query}`);
        if (res.ok) {
          const data = await res.json();
          if (data) {
            if (!latitude && data.latitude) latitude = Number(data.latitude);
            if (!longitude && data.longitude) longitude = Number(data.longitude);
            if (!city) city = data.city || data.locality || data.principalSubdivision || null;
          }
        }
      } catch {}
    }

    if (!city && typeof Intl !== 'undefined') {
      try {
        const tzPart = Intl.DateTimeFormat().resolvedOptions().timeZone.split('/').pop();
        if (tzPart) city = tzPart.replace(/_/g, ' ');
      } catch {}
    }

    if (!latitude || !longitude) {
      setIsWeatherRefreshing(false);
      return;
    }

    try {
      const weatherRes = await fetch(
        `https://api.open-meteo.com/v1/forecast?latitude=${latitude}&longitude=${longitude}&current=temperature_2m,weather_code`
      );
      if (weatherRes.ok) {
        const weatherData = await weatherRes.json();
        const temp = Math.round(weatherData.current.temperature_2m);
        const code = weatherData.current.weather_code;
        const icon = WMO_ICONS[code] || '🌤️';
        const info: WeatherInfo = { temp, icon, city: city || 'Local Area' };
        setWeather(info);
        try {
          localStorage.setItem('zenclock_weather', JSON.stringify(info));
        } catch {}
      }
    } catch {
    } finally {
      setIsWeatherRefreshing(false);
    }
  }, []);

  useEffect(() => {
    fetchWeather();
    const interval = setInterval(fetchWeather, 20 * 60 * 1000);
    return () => clearInterval(interval);
  }, [fetchWeather]);

  // Stop audio on unmount
  useEffect(() => {
    return () => {
      stopPreview();
      stopAlarm();
    };
  }, []);

  const dismissAlarmAlert = useCallback(() => {
    stopAlarm();
    setIsAlarmActive(false);
  }, []);

  // Compute live real-time elapsed focus seconds during active/paused session
  const getCurrentElapsedFocusSeconds = useCallback(() => {
    const runningPart =
      focusRunStartRef.current !== null ? (Date.now() - focusRunStartRef.current) / 1000 : 0;
    return Math.max(0, Math.round(focusAccumSecRef.current + runningPart));
  }, []);

  // Log completed real session
  const commitCompletedFocusSession = useCallback(
    (mode: TimerMode, plannedSec: number, actualSec: number, type: 'natural' | 'manual_finish') => {
      if (!isValidFocusCategory(mode)) return;
      const updated = recordFocusSession({
        mode,
        plannedSeconds: plannedSec,
        actualSeconds: actualSec,
        completionType: type,
      });
      setFocusSessions(updated);
      if (mode === 'pomodoro') {
        setStudySessionNumber((n) => (n % 4) + 1);
      }
    },
    []
  );

  // Timer Tick Engine using absolute timestamp delta (anti-throttle)
  useEffect(() => {
    if (!isTimerRunning) return;

    const interval = setInterval(() => {
      if (!timerTargetEndRef.current) return;
      const left = Math.max(0, Math.ceil((timerTargetEndRef.current - Date.now()) / 1000));
      setRemaining(left);
      setElapsedFocusSec(getCurrentElapsedFocusSeconds());

      if (left <= 0) {
        clearInterval(interval);
        const actualWorked = Math.max(duration, getCurrentElapsedFocusSeconds());
        focusRunStartRef.current = null;
        focusAccumSecRef.current = 0;
        timerTargetEndRef.current = null;
        setIsTimerRunning(false);
        setIsTimerPaused(false);
        setElapsedFocusSec(0);

        let msg = "Time's up!";
        if (timerMode === 'pomodoro') {
          msg = `Pomodoro #${studySessionNumber} Complete! Take a break.`;
          commitCompletedFocusSession('pomodoro', duration, actualWorked, 'natural');
        } else if (timerMode === 'deep_work') {
          msg = 'Deep Work Session Finished! Outstanding focus.';
          commitCompletedFocusSession('deep_work', duration, actualWorked, 'natural');
        } else if (timerMode === 'countdown') {
          msg = 'Custom Focus Session Complete!';
          commitCompletedFocusSession('countdown', duration, actualWorked, 'natural');
        } else {
          msg = 'Break Finished! Ready to dive back in?';
        }

        setAlarmMessage(msg);
        setIsAlarmActive(true);
        playAlarm(selectedSound, volume, isMuted);

        try {
          confetti({
            particleCount: 80,
            spread: 70,
            origin: { y: 0.6 },
            colors: ['#ffffff', '#cbd5e1', '#94a3b8', '#64748b'],
          });
        } catch {}
      }
    }, 250);

    return () => clearInterval(interval);
  }, [
    isTimerRunning,
    timerMode,
    duration,
    studySessionNumber,
    selectedSound,
    volume,
    isMuted,
    getCurrentElapsedFocusSeconds,
    commitCompletedFocusSession,
  ]);

  // Update browser tab title dynamically when timer runs
  useEffect(() => {
    if (isTimerRunning) {
      document.title = `${formatTime(remaining)} • ZenClock`;
    } else if (!isTimerPaused) {
      document.title = 'ZenClock — Focus Aquarium & Timer';
    }
  }, [isTimerRunning, isTimerPaused, remaining]);

  // Stopwatch RequestAnimationFrame Loop
  useEffect(() => {
    if (!isSwRunning) {
      if (swAnimFrameRef.current) {
        cancelAnimationFrame(swAnimFrameRef.current);
        swAnimFrameRef.current = null;
      }
      return;
    }

    const step = () => {
      if (swStartTimeRef.current !== null) {
        const now = performance.now();
        const total = swAccumulatedRef.current + (now - swStartTimeRef.current);
        setSwElapsedMs(total);
      }
      swAnimFrameRef.current = requestAnimationFrame(step);
    };

    swAnimFrameRef.current = requestAnimationFrame(step);
    return () => {
      if (swAnimFrameRef.current) cancelAnimationFrame(swAnimFrameRef.current);
    };
  }, [isSwRunning]);

  // Live Analog Clock Time Loop
  useEffect(() => {
    let anim: number;
    const update = () => {
      setCurrentTime(new Date());
      anim = requestAnimationFrame(update);
    };
    anim = requestAnimationFrame(update);
    return () => cancelAnimationFrame(anim);
  }, []);

  // Timer Control Actions
  const startTimer = useCallback(() => {
    unlockAudio();
    if (remaining <= 0) {
      setRemaining(duration);
      timerTargetEndRef.current = Date.now() + duration * 1000;
      focusAccumSecRef.current = 0;
      setElapsedFocusSec(0);
    } else {
      timerTargetEndRef.current = Date.now() + remaining * 1000;
    }
    focusRunStartRef.current = Date.now();
    setIsTimerRunning(true);
    setIsTimerPaused(false);
  }, [remaining, duration]);

  const pauseTimer = useCallback(() => {
    if (timerTargetEndRef.current) {
      const left = Math.max(0, Math.ceil((timerTargetEndRef.current - Date.now()) / 1000));
      setRemaining(left);
    }
    if (focusRunStartRef.current !== null) {
      focusAccumSecRef.current += (Date.now() - focusRunStartRef.current) / 1000;
      focusRunStartRef.current = null;
    }
    setElapsedFocusSec(Math.round(focusAccumSecRef.current));
    timerTargetEndRef.current = null;
    setIsTimerRunning(false);
    setIsTimerPaused(true);
    document.title = 'ZenClock — Paused';
  }, []);

  const resumeTimer = useCallback(() => {
    startTimer();
  }, [startTimer]);

  const resetTimer = useCallback(() => {
    timerTargetEndRef.current = null;
    focusRunStartRef.current = null;
    focusAccumSecRef.current = 0;
    setElapsedFocusSec(0);
    setIsTimerRunning(false);
    setIsTimerPaused(false);
    setRemaining(duration);
    document.title = 'ZenClock — Focus Aquarium & Timer';
  }, [duration]);

  // Legitimately finish an active/paused focus session early with exact worked time
  const finishSessionEarly = useCallback(() => {
    const worked = getCurrentElapsedFocusSeconds();
    if (!isValidFocusCategory(timerMode) || worked < 5) return;
    commitCompletedFocusSession(timerMode, duration, worked, 'manual_finish');
    resetTimer();
    try {
      confetti({
        particleCount: 45,
        spread: 55,
        origin: { y: 0.6 },
      });
    } catch {}
  }, [timerMode, duration, getCurrentElapsedFocusSeconds, commitCompletedFocusSession, resetTimer]);

  const addQuickSeconds = (seconds: number) => {
    if (isTimerRunning && timerTargetEndRef.current) {
      timerTargetEndRef.current += seconds * 1000;
    }
    setDuration((d) => d + seconds);
    setRemaining((r) => r + seconds);
  };

  const switchMode = (mode: TimerMode) => {
    setTimerMode(mode);
    setIsTimerRunning(false);
    setIsTimerPaused(false);
    timerTargetEndRef.current = null;
    focusRunStartRef.current = null;
    focusAccumSecRef.current = 0;
    setElapsedFocusSec(0);

    let sec = 1500;
    if (mode === 'countdown') sec = duration > 0 ? duration : 1500;
    else if (mode === 'pomodoro') sec = 1500;
    else if (mode === 'deep_work') sec = 3000;
    else if (mode === 'short_break') sec = 300;
    else if (mode === 'long_break') sec = 900;

    setDuration(sec);
    setRemaining(sec);
  };

  const applyCustomDuration = () => {
    const totalSec = customHours * 3600 + customMinutes * 60 + customSeconds;
    if (totalSec > 0) {
      setDuration(totalSec);
      setRemaining(totalSec);
      setTimerMode('countdown');
      setIsTimerRunning(false);
      setIsTimerPaused(false);
      timerTargetEndRef.current = null;
      focusRunStartRef.current = null;
      focusAccumSecRef.current = 0;
      setElapsedFocusSec(0);
    }
    setIsCustomPickerOpen(false);
  };

  // Global Keyboard Shortcuts
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (['INPUT', 'TEXTAREA'].includes((e.target as HTMLElement).tagName)) return;

      if (e.code === 'Space') {
        e.preventDefault();
        if (isAlarmActive) dismissAlarmAlert();
        else if (!isTimerRunning && !isTimerPaused) startTimer();
        else if (isTimerRunning) pauseTimer();
        else if (isTimerPaused) resumeTimer();
      } else if (e.code === 'Escape') {
        if (isAlarmActive) dismissAlarmAlert();
        else if (isCustomPickerOpen) setIsCustomPickerOpen(false);
        else if (isSettingsOpen) setIsSettingsOpen(false);
        else if (isPaletteMenuOpen) setIsPaletteMenuOpen(false);
      } else if (e.key === 'm' || e.key === 'M') {
        toggleMute();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [
    isAlarmActive,
    isTimerRunning,
    isTimerPaused,
    isCustomPickerOpen,
    isSettingsOpen,
    isPaletteMenuOpen,
    dismissAlarmAlert,
    startTimer,
    pauseTimer,
    resumeTimer,
    toggleMute,
  ]);

  // Stopwatch actions
  const startStopwatch = () => {
    unlockAudio();
    swStartTimeRef.current = performance.now();
    setIsSwRunning(true);
    setIsSwPaused(false);
  };

  const pauseStopwatch = () => {
    if (swStartTimeRef.current !== null) {
      swAccumulatedRef.current += performance.now() - swStartTimeRef.current;
      swStartTimeRef.current = null;
    }
    setIsSwRunning(false);
    setIsSwPaused(true);
  };

  const resumeStopwatch = () => {
    swStartTimeRef.current = performance.now();
    setIsSwRunning(true);
    setIsSwPaused(false);
  };

  const resetStopwatch = () => {
    swStartTimeRef.current = null;
    swAccumulatedRef.current = 0;
    swLastLapElapsedRef.current = 0;
    setIsSwRunning(false);
    setIsSwPaused(false);
    setSwElapsedMs(0);
    setLaps([]);
  };

  const recordLap = () => {
    if (!isSwRunning && !isSwPaused) return;
    const currentTotal = swElapsedMs;
    const lapTime = currentTotal - swLastLapElapsedRef.current;
    swLastLapElapsedRef.current = currentTotal;

    const newLap: LapItem = {
      id: `${Date.now()}-${laps.length}`,
      lapNumber: laps.length + 1,
      lapTimeMs: lapTime,
      overallTimeMs: currentTotal,
      timestamp: Date.now(),
    };
    setLaps((prev) => [newLap, ...prev]);
  };

  const copyLapsToClipboard = async () => {
    if (laps.length === 0) return;
    const lines = laps.map(
      (l) =>
        `#${l.lapNumber.toString().padStart(2, '0')} | Split: ${formatStopwatch(l.lapTimeMs).main}.${formatStopwatch(l.lapTimeMs).cs} | Total: ${formatStopwatch(l.overallTimeMs).main}.${formatStopwatch(l.overallTimeMs).cs}`
    );
    const text = `ZenClock Stopwatch Laps\n${lines.join('\n')}`;
    try {
      await navigator.clipboard.writeText(text);
      setCopiedLaps(true);
      setTimeout(() => setCopiedLaps(false), 2000);
    } catch {}
  };

  // Sound Preview Handler (properly resets when playback completes)
  const handlePreviewSound = (id: string) => {
    unlockAudio();
    if (previewingId === id) {
      stopPreview();
      setPreviewingId(null);
    } else {
      stopPreview();
      setPreviewingId(id);
      previewSound(id, volume, () => {
        setPreviewingId((curr) => (curr === id ? null : curr));
      });
    }
  };

  // ═════════════════════════════════════════════════════════════════
  // Three.js Ambient 3D Engine — Palette & Light/Dark Theme Reactive
  // ═════════════════════════════════════════════════════════════════
  useEffect(() => {
    if (!enable3D || !threeCanvasRef.current) return;
    const container = threeCanvasRef.current;
    container.innerHTML = '';

    const currentPaletteTheme = PALETTES[palette] || PALETTES.midnight;
    const threeJs = theme === 'light' ? currentPaletteTheme.threeJsLight : currentPaletteTheme.threeJs;

    const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true, powerPreference: 'low-power' });
    } catch {
      return;
    }

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(52, window.innerWidth / window.innerHeight, 0.1, 1000);
    camera.position.set(0, 0, 32);

    renderer.setSize(window.innerWidth, window.innerHeight);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
    container.appendChild(renderer.domElement);

    const mainGroup = new THREE.Group();
    scene.add(mainGroup);

    const mult = threeJs.ringOpacityMultiplier;
    const orbitMaterials = threeJs.orbitRings.map(
      (color, idx) =>
        new THREE.LineBasicMaterial({
          color,
          transparent: true,
          opacity: (idx === 0 ? 0.36 : idx === 1 ? 0.26 : 0.18) * mult,
        })
    );

    const orbitGroup = new THREE.Group();
    mainGroup.add(orbitGroup);

    const createOrbitalRing = (
      radiusX: number,
      radiusY: number,
      mat: THREE.LineBasicMaterial,
      rotX: number,
      rotY: number
    ) => {
      const curve = new THREE.EllipseCurve(0, 0, radiusX, radiusY, 0, 2 * Math.PI, false, 0);
      const points = curve.getPoints(120);
      const geom = new THREE.BufferGeometry().setFromPoints(points);
      const line = new THREE.Line(geom, mat);
      line.rotation.x = rotX;
      line.rotation.y = rotY;
      return { line, geom };
    };

    const r1 = createOrbitalRing(18, 13, orbitMaterials[0], Math.PI / 3.2, Math.PI / 5.5);
    const r2 = createOrbitalRing(26, 19, orbitMaterials[1], -Math.PI / 3.8, Math.PI / 4.2);
    const r3 = createOrbitalRing(34, 24, orbitMaterials[2], Math.PI / 5, -Math.PI / 4.5);
    orbitGroup.add(r1.line, r2.line, r3.line);

    const particleCount = 720;
    const particlePositions = new Float32Array(particleCount * 3);
    const particleColorsArray = new Float32Array(particleCount * 3);
    const baseColors = threeJs.particleColors.map((c) => new THREE.Color(c));

    for (let i = 0; i < particleCount; i++) {
      particlePositions[i * 3] = (Math.random() - 0.5) * 65;
      particlePositions[i * 3 + 1] = (Math.random() - 0.5) * 50;
      particlePositions[i * 3 + 2] = (Math.random() - 0.5) * 45;
      const chosenColor = baseColors[i % baseColors.length];
      particleColorsArray[i * 3] = chosenColor.r;
      particleColorsArray[i * 3 + 1] = chosenColor.g;
      particleColorsArray[i * 3 + 2] = chosenColor.b;
    }

    const particleGeom = new THREE.BufferGeometry();
    particleGeom.setAttribute('position', new THREE.BufferAttribute(particlePositions, 3));
    particleGeom.setAttribute('color', new THREE.BufferAttribute(particleColorsArray, 3));

    const particleMat = new THREE.PointsMaterial({
      size: 0.14,
      vertexColors: true,
      transparent: true,
      opacity: threeJs.particleOpacity,
    });
    const particleSystem = new THREE.Points(particleGeom, particleMat);
    mainGroup.add(particleSystem);

    const geoGroup = new THREE.Group();
    mainGroup.add(geoGroup);

    const icoGeom = new THREE.IcosahedronGeometry(2.2, 1);
    const icoMat = new THREE.MeshStandardMaterial({
      color: threeJs.geo.ico,
      wireframe: true,
      transparent: true,
      opacity: theme === 'light' ? 0.32 : 0.4,
      roughness: 0.25,
      metalness: 0.75,
    });
    const icoMesh = new THREE.Mesh(icoGeom, icoMat);
    icoMesh.position.set(-6, 6, -5);
    geoGroup.add(icoMesh);

    const torusGeom = new THREE.TorusGeometry(3.2, 0.18, 16, 80);
    const torusMat = new THREE.MeshStandardMaterial({
      color: threeJs.geo.torus,
      transparent: true,
      opacity: theme === 'light' ? 0.28 : 0.38,
      roughness: 0.2,
      metalness: 0.8,
    });
    const torusMesh = new THREE.Mesh(torusGeom, torusMat);
    torusMesh.position.set(6, -5, -6);
    torusMesh.rotation.x = Math.PI / 3;
    geoGroup.add(torusMesh);

    const octaGeom = new THREE.OctahedronGeometry(2.0, 0);
    const octaMat = new THREE.MeshStandardMaterial({
      color: threeJs.geo.sphere,
      wireframe: true,
      transparent: true,
      opacity: theme === 'light' ? 0.28 : 0.36,
      roughness: 0.25,
      metalness: 0.75,
    });
    const octaMesh = new THREE.Mesh(octaGeom, octaMat);
    octaMesh.position.set(0, 8, -7);
    geoGroup.add(octaMesh);

    const sphereGeom = new THREE.SphereGeometry(1.5, 32, 32);
    const sphereMat = new THREE.MeshStandardMaterial({
      color: threeJs.geo.sphere,
      roughness: 0.15,
      metalness: 0.85,
      transparent: true,
      opacity: theme === 'light' ? 0.24 : 0.3,
    });
    const sphereMesh = new THREE.Mesh(sphereGeom, sphereMat);
    sphereMesh.position.set(-7, -6, -4);
    geoGroup.add(sphereMesh);

    const ambientLight = new THREE.AmbientLight(threeJs.ambientLight, threeJs.ambientIntensity);
    scene.add(ambientLight);

    const pointLight1 = new THREE.PointLight(threeJs.pointLight1.color, threeJs.pointLight1.intensity, 60);
    pointLight1.position.set(threeJs.pointLight1.x, threeJs.pointLight1.y, threeJs.pointLight1.z);
    scene.add(pointLight1);

    const pointLight2 = new THREE.PointLight(threeJs.pointLight2.color, threeJs.pointLight2.intensity, 50);
    pointLight2.position.set(threeJs.pointLight2.x, threeJs.pointLight2.y, threeJs.pointLight2.z);
    scene.add(pointLight2);

    let mouseX = 0;
    let mouseY = 0;
    let targetX = 0;
    let targetY = 0;

    const handleMouseMove = (e: MouseEvent) => {
      mouseX = (e.clientX / window.innerWidth - 0.5) * 2;
      mouseY = (e.clientY / window.innerHeight - 0.5) * 2;
    };
    window.addEventListener('mousemove', handleMouseMove);

    let animId = 0;
    const clock = new THREE.Clock();

    const animate = () => {
      animId = requestAnimationFrame(animate);
      const elapsed = clock.getElapsedTime();

      if (!prefersReducedMotion) {
        orbitGroup.rotation.z += 0.0009;
        r1.line.rotation.y += 0.0006;
        r2.line.rotation.x += 0.0005;

        icoMesh.rotation.x += 0.003;
        icoMesh.rotation.y += 0.005;
        icoMesh.position.y = 6 + Math.sin(elapsed * 0.7) * 1.2;
        icoMesh.position.x = -6 + Math.cos(elapsed * 0.5) * 0.8;

        torusMesh.rotation.y += 0.004;
        torusMesh.rotation.z += 0.003;
        torusMesh.position.y = -5 + Math.cos(elapsed * 0.6) * 1.2;
        torusMesh.position.x = 6 + Math.sin(elapsed * 0.5) * 0.8;

        octaMesh.rotation.y += 0.004;
        octaMesh.rotation.x += 0.003;
        octaMesh.position.y = 8 + Math.sin(elapsed * 0.8) * 1.0;

        sphereMesh.position.y = -6 + Math.sin(elapsed * 1.0) * 0.9;
        particleSystem.rotation.y += 0.0003;

        targetX = mouseX * 0.22;
        targetY = mouseY * 0.18;
        mainGroup.rotation.y += (targetX - mainGroup.rotation.y) * 0.04;
        mainGroup.rotation.x += (-targetY - mainGroup.rotation.x) * 0.04;
      }

      renderer.render(scene, camera);
    };
    animate();

    const handleResize = () => {
      camera.aspect = window.innerWidth / window.innerHeight;
      camera.updateProjectionMatrix();
      renderer.setSize(window.innerWidth, window.innerHeight);
    };
    window.addEventListener('resize', handleResize);

    return () => {
      cancelAnimationFrame(animId);
      window.removeEventListener('mousemove', handleMouseMove);
      window.removeEventListener('resize', handleResize);
      r1.geom.dispose();
      r2.geom.dispose();
      r3.geom.dispose();
      particleGeom.dispose();
      particleMat.dispose();
      icoGeom.dispose();
      icoMat.dispose();
      torusGeom.dispose();
      torusMat.dispose();
      octaGeom.dispose();
      octaMat.dispose();
      sphereGeom.dispose();
      sphereMat.dispose();
      orbitMaterials.forEach((m) => m.dispose());
      renderer.dispose();
      if (renderer.domElement.parentElement === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, [enable3D, theme, palette]);

  // Derived Telemetry & Analytics Summary (SSR-deterministic until client mounts)
  const analyticsSummary = useMemo(
    () => computeAnalyticsSummary(focusSessions, currentTime || SSR_FALLBACK_DATE),
    [focusSessions, currentTime]
  );

  // Analog Clock angles & local dates (SSR-deterministic placeholders until mount prevents React #418)
  const ms = currentTime ? currentTime.getMilliseconds() : 0;
  const sec = currentTime ? currentTime.getSeconds() : 0;
  const min = currentTime ? currentTime.getMinutes() : 0;
  const hr = currentTime ? currentTime.getHours() : 0;

  const secVal = currentTime ? (smoothSweep ? sec + ms / 1000 : sec) : 0;
  const minVal = currentTime ? min + secVal / 60 : 0;
  const hrVal = currentTime ? (hr % 12) + minVal / 60 : 0;

  const secAngle = secVal * 6;
  const minAngle = minVal * 6;
  const hrAngle = hrVal * 30;

  const clockDigital12 = currentTime
    ? `${(hr % 12 || 12).toString().padStart(2, '0')}:${min.toString().padStart(2, '0')}:${sec.toString().padStart(2, '0')}`
    : '--:--:--';
  const clockDigital24 = currentTime
    ? `${hr.toString().padStart(2, '0')}:${min.toString().padStart(2, '0')}:${sec.toString().padStart(2, '0')}`
    : '--:--:--';
  const ampm = currentTime && hr >= 12 ? 'PM' : 'AM';
  const dayOfMonth = currentTime ? currentTime.getDate() : '--';
  const formattedDate = currentTime
    ? currentTime.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' })
    : '---';
  const timezone =
    currentTime && typeof Intl !== 'undefined'
      ? Intl.DateTimeFormat().resolvedOptions().timeZone.replace(/_/g, ' ')
      : 'Local Time';

  const banglaDate = currentTime ? getBanglaDate(currentTime) : '---';
  const hijriDate = currentTime ? getHijriDate(currentTime) : '---';

  // Timer Progress
  const timerProgress = duration > 0 ? (duration - remaining) / duration : 0;
  const circleRadius = 105;
  const circleCircumference = 2 * Math.PI * circleRadius;
  const strokeOffset = circleCircumference - (1 - timerProgress) * circleCircumference;

  // Stopwatch formatted
  const swFormatted = formatStopwatch(swElapsedMs);
  const fastestLapId = laps.length > 1 ? laps.reduce((f, l) => (l.lapTimeMs < f.lapTimeMs ? l : f), laps[0])?.id : null;
  const slowestLapId = laps.length > 1 ? laps.reduce((s, l) => (l.lapTimeMs > s.lapTimeMs ? l : s), laps[0])?.id : null;

  const activePaletteTheme = PALETTES[palette] || PALETTES.midnight;
  const activeSwatches = theme === 'light' ? activePaletteTheme.lightSwatches : activePaletteTheme.swatches;
  const canFinishEarly = isValidFocusCategory(timerMode) && (isTimerRunning || isTimerPaused) && elapsedFocusSec >= 5;

  return (
    <div className="relative w-full min-h-screen zc-viewport-wrap flex items-center justify-center p-1.5 sm:p-3 md:p-4 lg:p-5 bg-transparent zc-text-primary transition-colors duration-300 select-none overflow-x-hidden">
      {/* ───── Three.js Fixed Background (Visible through grid gaps in both Dark & Light) ───── */}
      {enable3D && (
        <div ref={threeCanvasRef} className="fixed inset-0 pointer-events-none z-0 opacity-95" />
      )}

      {/* ───── FLOATING DASHBOARD CANVAS ───── */}
      <div className="dashboard-outer-canvas zc-dashboard-frame w-full max-w-[1480px] min-h-[calc(100vh-0.75rem)] rounded-[22px] sm:rounded-[32px] xl:rounded-[40px] flex flex-col justify-between overflow-visible relative z-10">
        
        {/* ───── TOP BAR / NAVIGATION PILL ───── */}
        <header className="relative z-30 w-full liquid-header rounded-t-[22px] sm:rounded-t-[32px] xl:rounded-t-[40px] shrink-0">
          {/* Primary Header Row */}
          <div className="px-2.5 sm:px-5 lg:px-6 py-2.5 flex items-center justify-between gap-1.5 sm:gap-2">
            {/* Brand & Corner Weather HUD */}
            <div className="flex items-center space-x-1.5 sm:space-x-2 shrink-0 min-w-0">
              <div className="relative w-7 h-7 sm:w-8 sm:h-8 rounded-xl overflow-hidden zc-inset shadow-sm flex items-center justify-center shrink-0">
                <img src="./logo.png" alt="ZenClock Logo" className="w-full h-full object-contain" />
              </div>
              <div className="flex items-baseline space-x-1.5 shrink-0">
                <h1 className="text-sm sm:text-base font-extrabold tracking-tight zc-title-gradient">
                  ZenClock
                </h1>
                <span className="hidden sm:inline-block text-[10px] font-mono font-bold zc-badge px-1.5 py-0.5 rounded">
                  PRO
                </span>
              </div>

              {/* Corner Weather HUD Pill (Click to refresh) */}
              <button
                type="button"
                onClick={() => fetchWeather()}
                className={cn(
                  'flex items-center space-x-1 sm:space-x-1.5 px-1.5 sm:px-2.5 py-1 rounded-xl liquid-btn text-[11px] font-medium ml-0.5 sm:ml-2 shrink-0 cursor-pointer',
                  isWeatherRefreshing && 'animate-pulse'
                )}
                title={`Weather: ${weather.temp}°C in ${weather.city} — Click to refresh`}
                aria-label={`Weather ${weather.temp} degrees Celsius in ${weather.city}. Click to refresh`}
              >
                <span className="text-xs sm:text-sm leading-none">{weather.icon}</span>
                <span className="font-mono font-bold zc-text-primary tabular">{weather.temp}°C</span>
                <span className="hidden sm:inline zc-text-faint">•</span>
                <span className="hidden sm:inline zc-text-secondary truncate sm:max-w-[96px] 2xl:max-w-[120px]">
                  {weather.city}
                </span>
              </button>
            </div>

            {/* Desktop Timer Mode Switcher Pills */}
            <div className="hidden xl:flex items-center space-x-0.5 p-1 rounded-2xl liquid-btn text-xs font-medium shrink-0">
              {TIMER_MODES.map((m) => {
                const Icon = m.icon;
                const isActive = timerMode === m.id;
                return (
                  <button
                    key={m.id}
                    onClick={() => switchMode(m.id)}
                    title={m.label}
                    className={cn(
                      'flex items-center space-x-1.5 py-1 px-2.5 rounded-xl transition-all text-xs whitespace-nowrap',
                      isActive ? 'zc-pill-active' : 'zc-text-muted hover:zc-text-primary'
                    )}
                  >
                    <Icon className="w-3.5 h-3.5 shrink-0" />
                    <span className="2xl:hidden">{m.shortLabel}</span>
                    <span className="hidden 2xl:inline">{m.label}</span>
                  </button>
                );
              })}
            </div>

            {/* Header Right Controls */}
            <div className="flex items-center space-x-1 sm:space-x-1.5 shrink-0">
              {/* Quick Palette Switcher Dropdown */}
              <div className="relative" ref={paletteMenuRef}>
                <button
                  onClick={() => setIsPaletteMenuOpen((v) => !v)}
                  className="flex items-center space-x-1 sm:space-x-1.5 p-1.5 sm:py-1.5 sm:px-2.5 rounded-xl liquid-btn text-xs font-semibold"
                  title={`Switch Color Palette (${PALETTE_LIST.length} Themes)`}
                  aria-label="Open palette switcher"
                >
                  <Palette className="w-3.5 h-3.5 zc-text-secondary" />
                  <span className="hidden 2xl:inline text-[11px] zc-text-primary">{activePaletteTheme.name}</span>
                  <span
                    className="w-2.5 h-2.5 rounded-full border zc-divider shrink-0"
                    style={{ backgroundColor: activeSwatches.accent }}
                  />
                </button>

                {isPaletteMenuOpen && (
                  <div className="absolute right-0 top-full mt-2 w-72 sm:w-80 max-w-[calc(100vw-1rem)] rounded-2xl zc-modal p-2 shadow-2xl z-50">
                    <div className="text-[10px] uppercase font-bold tracking-wider zc-text-muted px-2 py-1.5 flex items-center justify-between border-b zc-divider mb-1">
                      <span>Color Palettes ({PALETTE_LIST.length})</span>
                      <span>{theme === 'light' ? 'Light' : 'Dark'}</span>
                    </div>
                    <div className="space-y-1 max-h-[380px] overflow-y-auto pr-0.5">
                      {PALETTE_LIST.map((p) => {
                        const sw = theme === 'light' ? p.lightSwatches : p.swatches;
                        return (
                          <button
                            key={p.id}
                            onClick={() => {
                              changePalette(p.id);
                              setIsPaletteMenuOpen(false);
                            }}
                            className={cn(
                              'w-full flex items-center justify-between p-2 rounded-xl text-left transition-all text-xs gap-2',
                              palette === p.id ? 'zc-pill-active' : 'hover:bg-[var(--pill-hover)] zc-text-secondary'
                            )}
                          >
                            <div className="flex items-center space-x-2.5 min-w-0">
                              <div
                                className="flex items-center -space-x-1 shrink-0 p-1 rounded-lg border zc-divider"
                                style={{ backgroundColor: sw.bg }}
                              >
                                <span
                                  className="w-2.5 h-2.5 rounded-full border zc-divider"
                                  style={{ backgroundColor: sw.card }}
                                />
                                <span
                                  className="w-2.5 h-2.5 rounded-full border zc-divider"
                                  style={{ backgroundColor: sw.accent }}
                                />
                                <span
                                  className="w-2.5 h-2.5 rounded-full border zc-divider"
                                  style={{ backgroundColor: p.aquarium.waterline }}
                                />
                              </div>
                              <div className="min-w-0">
                                <div className="font-semibold text-xs zc-text-primary truncate">{p.name}</div>
                                <div className="text-[9px] zc-text-muted truncate">{p.subtitle}</div>
                              </div>
                            </div>
                            {palette === p.id && <Check className="w-3.5 h-3.5 zc-text-primary shrink-0" />}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>

              {/* Desktop Layout Style Switcher */}
              <div className="hidden lg:flex items-center liquid-btn rounded-xl p-0.5 text-xs">
                {DESIGN_STYLES.map((style) => (
                  <button
                    key={style.id}
                    onClick={() => setDesignStyle(style.id)}
                    className={cn(
                      'px-2.5 py-1 rounded-lg transition-all text-[11px]',
                      designStyle === style.id ? 'zc-pill-active' : 'zc-text-muted hover:zc-text-primary'
                    )}
                    title={style.tag}
                  >
                    {style.name.split(' ')[0]}
                  </button>
                ))}
              </div>

              {/* Mute Toggle */}
              <button
                onClick={toggleMute}
                className={cn(
                  'p-1.5 sm:p-2 rounded-xl liquid-btn transition-all',
                  isMuted ? 'bg-rose-500/20 border-rose-500/40 text-rose-500' : ''
                )}
                title={isMuted ? 'Unmute Audio [M]' : 'Mute Audio [M]'}
                aria-label={isMuted ? 'Unmute audio' : 'Mute audio'}
              >
                {isMuted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
              </button>

              {/* Settings Trigger */}
              <button
                onClick={() => setIsSettingsOpen(true)}
                className="p-1.5 sm:p-2 rounded-xl liquid-btn transition-all"
                title="Theme, Sounds & Preferences"
                aria-label="Open theme and sound settings"
              >
                <SlidersHorizontal className="w-4 h-4" />
              </button>

              {/* Dark / Light Mode Toggle */}
              <button
                onClick={() => setTheme((t) => (t === 'dark' ? 'light' : 'dark'))}
                className="p-1.5 sm:p-2 rounded-xl liquid-btn transition-all"
                title={theme === 'dark' ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
                aria-label={theme === 'dark' ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
              >
                {theme === 'dark' ? (
                  <Sun className="w-4 h-4 text-amber-300" />
                ) : (
                  <Moon className="w-4 h-4 text-slate-700" />
                )}
              </button>

              {/* Fullscreen Toggle */}
              <button
                onClick={toggleFullscreen}
                className="hidden sm:flex p-2 rounded-xl liquid-btn transition-all"
                title={isFullscreen ? 'Exit Fullscreen [ESC]' : 'Enter Fullscreen'}
                aria-label="Toggle fullscreen"
              >
                {isFullscreen ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
              </button>

              {/* Hero Action Button */}
              <button
                onClick={!isTimerRunning && !isTimerPaused ? startTimer : isTimerRunning ? pauseTimer : resumeTimer}
                className="palette-glow-btn px-2.5 sm:px-4 py-1.5 sm:py-2 rounded-xl font-bold text-xs flex items-center space-x-1.5 transition-all"
                aria-label={!isTimerRunning && !isTimerPaused ? 'Start focus timer' : isTimerRunning ? 'Pause focus timer' : 'Resume focus timer'}
              >
                {!isTimerRunning && !isTimerPaused && <Play className="w-3.5 h-3.5 fill-current" />}
                {isTimerRunning && <Pause className="w-3.5 h-3.5 fill-current" />}
                {isTimerPaused && <Play className="w-3.5 h-3.5 fill-current" />}
                <span className="hidden sm:inline">{!isTimerRunning && !isTimerPaused ? 'START' : isTimerRunning ? 'PAUSE' : 'RESUME'}</span>
              </button>
            </div>
          </div>

          {/* Mobile & Tablet Touch-Friendly Mode + Style Ribbon (< xl) */}
          <div className="flex xl:hidden items-center justify-between gap-2 px-3 sm:px-5 pb-2.5 pt-1.5 border-t zc-divider overflow-x-auto no-scrollbar">
            <div className="flex items-center space-x-1 shrink-0">
              {TIMER_MODES.map((m) => {
                const Icon = m.icon;
                const isActive = timerMode === m.id;
                return (
                  <button
                    key={m.id}
                    onClick={() => switchMode(m.id)}
                    className={cn(
                      'flex items-center space-x-1 py-1.5 px-2.5 rounded-xl transition-all text-[11px] whitespace-nowrap min-h-[32px]',
                      isActive ? 'zc-pill-active' : 'zc-pill'
                    )}
                  >
                    <Icon className="w-3 h-3" />
                    <span>{m.shortLabel}</span>
                  </button>
                );
              })}
            </div>

            <div className="flex lg:hidden items-center space-x-1 p-0.5 rounded-xl zc-inset shrink-0">
              {DESIGN_STYLES.map((style) => (
                <button
                  key={style.id}
                  onClick={() => setDesignStyle(style.id)}
                  className={cn(
                    'px-2 py-1 rounded-lg text-[10px] font-medium whitespace-nowrap',
                    designStyle === style.id ? 'zc-pill-active' : 'zc-text-muted'
                  )}
                >
                  {style.name.split(' ')[0]}
                </button>
              ))}
            </div>
          </div>
        </header>

        {/* ───── RESPONSIVE MULTI-PANEL DASHBOARD GRID (Transparent gaps reveal Three.js) ───── */}
        <main className="relative z-10 flex-1 w-full p-2.5 sm:p-4 lg:p-5 grid grid-cols-1 md:grid-cols-2 xl:grid-cols-12 gap-3 sm:gap-4 min-h-0 bg-transparent">
          
          {/* COLUMN 1 (Left on Desktop & Tablet, Ordered cleanly on Mobile): ANALYTICS + HERO TIMER */}
          <div className="md:col-span-1 xl:col-span-4 flex flex-col justify-between gap-3 sm:gap-4 min-h-0">
            
            {/* Card 1: Real Focus Analytics (Order 2 on Mobile so Timer shows first, Order 1 on md+) */}
            <div className="order-2 md:order-1">
              <FocusAnalyticsCard
                summary={analyticsSummary}
                studySessionNumber={studySessionNumber}
                onClearHistory={() => setFocusSessions(clearAllFocusSessions())}
                onDeleteSession={(id) => setFocusSessions(deleteFocusSessionById(id))}
              />
            </div>

            {/* Card 2: Centerpiece Visual Countdown Timer */}
            <div className="order-1 md:order-2 flex-1 p-4 rounded-3xl liquid-glass flex flex-col justify-between items-center relative min-h-[290px] xl:min-h-0">
              {/* Status Header */}
              <div className="w-full flex items-center justify-between text-[11px] font-mono zc-text-muted shrink-0">
                <span className="flex items-center space-x-1.5 zc-text-secondary">
                  <Activity className={`w-3.5 h-3.5 ${isTimerRunning ? 'animate-pulse text-emerald-400' : 'zc-text-muted'}`} />
                  <span>TIMER // {timerMode.replace('_', ' ').toUpperCase()}</span>
                </span>
                <span className="px-2 py-0.5 rounded-full zc-badge font-semibold text-[10px]">
                  {isTimerRunning ? 'FLOW ACTIVE' : isTimerPaused ? 'PAUSED' : 'READY'}
                </span>
              </div>

              {/* Active Layout Centerpiece */}
              <div className="flex-1 flex flex-col items-center justify-center my-2 relative w-full">
                {/* 1. Zen Minimal */}
                {designStyle === 'zen' && (
                  <div className="relative flex items-center justify-center">
                    <div
                      className={cn(
                        'absolute inset-4 rounded-full blur-2xl transition-all duration-1000',
                        isTimerRunning ? 'bg-[var(--accent-glow)] scale-105' : 'opacity-40 scale-95'
                      )}
                    />
                    <div className="relative w-44 h-44 sm:w-52 sm:h-52 xl:w-56 xl:h-56 flex items-center justify-center">
                      <svg className="w-full h-full -rotate-90 transform" viewBox="0 0 250 250">
                        <circle
                          cx="125"
                          cy="125"
                          r={circleRadius}
                          stroke="var(--track-bg)"
                          strokeWidth="5"
                          fill="transparent"
                        />
                        <circle
                          cx="125"
                          cy="125"
                          r={circleRadius}
                          stroke="url(#timer-theme-grad)"
                          strokeWidth="6"
                          strokeDasharray={circleCircumference}
                          strokeDashoffset={strokeOffset}
                          strokeLinecap="round"
                          fill="transparent"
                          className="transition-all duration-500 ease-linear"
                        />
                        <defs>
                          <linearGradient id="timer-theme-grad" x1="0%" y1="0%" x2="100%" y2="100%">
                            <stop offset="0%" style={{ stopColor: 'var(--chart-line-start)' }} />
                            <stop offset="100%" style={{ stopColor: 'var(--chart-line-end)' }} />
                          </linearGradient>
                        </defs>
                      </svg>
                      <div className="absolute flex flex-col items-center justify-center text-center">
                        <button
                          onClick={() => setIsCustomPickerOpen(true)}
                          className="text-4xl sm:text-5xl font-mono font-extrabold tracking-tight tabular zc-text-primary hover:opacity-80 transition-opacity"
                          title="Click to set custom duration"
                        >
                          {formatTime(remaining)}
                        </button>
                        <span className="text-[10px] font-mono tracking-widest zc-text-muted uppercase mt-1">
                          {isTimerRunning ? `${elapsedFocusSec}s elapsed` : 'Tap to edit'}
                        </span>
                      </div>
                    </div>
                  </div>
                )}

                {/* 2. Studio Modern (Radial Bauhaus Dial) */}
                {designStyle === 'studio' && (
                  <div className="relative w-44 h-44 sm:w-52 sm:h-52 xl:w-56 xl:h-56 flex items-center justify-center">
                    <svg className="w-full h-full -rotate-90 transform" viewBox="0 0 260 260">
                      {Array.from({ length: 48 }).map((_, i) => {
                        const rad = (i / 48) * 360 * (Math.PI / 180);
                        const isDone = i <= Math.floor(timerProgress * 48);
                        const isMajor = i % 4 === 0;
                        const r1 = isMajor ? 102 : 108;
                        const r2 = 118;
                        return (
                          <line
                            key={i}
                            x1={130 + r1 * Math.cos(rad)}
                            y1={130 + r1 * Math.sin(rad)}
                            x2={130 + r2 * Math.cos(rad)}
                            y2={130 + r2 * Math.sin(rad)}
                            stroke={isDone ? 'var(--accent-primary)' : 'var(--track-bg)'}
                            strokeWidth={isMajor ? 3 : 1.5}
                            strokeLinecap="round"
                          />
                        );
                      })}
                    </svg>
                    <div className="absolute inset-8 rounded-full zc-inset backdrop-blur-xl flex flex-col items-center justify-center shadow-inner">
                      <button
                        onClick={() => setIsCustomPickerOpen(true)}
                        className="text-3xl sm:text-4xl font-mono font-extrabold tracking-tight tabular zc-text-primary hover:opacity-80 transition-opacity"
                      >
                        {formatTime(remaining)}
                      </button>
                      <span className="text-[10px] font-mono zc-text-muted tracking-wider mt-1">
                        {Math.round(timerProgress * 100)}% COMPLETE
                      </span>
                    </div>
                  </div>
                )}

                {/* 3. Cyber HUD Container */}
                {designStyle === 'cyber' && (
                  <div className="w-full max-w-xs p-4 rounded-2xl zc-inset shadow-md flex flex-col justify-between">
                    <div className="flex items-center justify-between text-[10px] font-mono zc-text-muted pb-1 border-b zc-divider">
                      <span>SYS://FOCUS_CORE</span>
                      <span>STATUS: {isTimerRunning ? 'RUN' : isTimerPaused ? 'HOLD' : 'HALT'}</span>
                    </div>
                    <div className="text-center my-3">
                      <button
                        onClick={() => setIsCustomPickerOpen(true)}
                        className="text-4xl sm:text-5xl font-mono font-black zc-text-primary cursor-pointer tabular"
                      >
                        {formatTime(remaining)}
                      </button>
                    </div>
                    <div className="w-full h-1.5 rounded-full overflow-hidden" style={{ backgroundColor: 'var(--track-bg)' }}>
                      <div
                        className="h-full transition-all duration-200"
                        style={{
                          width: `${timerProgress * 100}%`,
                          backgroundColor: 'var(--accent-primary)',
                        }}
                      />
                    </div>
                  </div>
                )}

                {/* 4. Spatial 3D Halo */}
                {designStyle === 'spatial' && (
                  <div className="relative w-44 h-44 sm:w-52 sm:h-52 xl:w-56 xl:h-56 rounded-full zc-inset backdrop-blur-xl shadow-lg flex flex-col items-center justify-center p-4">
                    <div className="w-5 h-5 zc-text-secondary animate-spin mb-1">
                      <Layers className="w-5 h-5" />
                    </div>
                    <button
                      onClick={() => setIsCustomPickerOpen(true)}
                      className="text-4xl sm:text-5xl font-mono font-bold zc-text-primary cursor-pointer tabular"
                    >
                      {formatTime(remaining)}
                    </button>
                    <span className="text-[10px] font-mono uppercase tracking-widest zc-text-muted mt-1">
                      {isTimerRunning ? 'Spatial Active' : 'Spatial Ready'}
                    </span>
                  </div>
                )}
              </div>

              {/* Bottom Quick Preset Pills */}
              <div className="flex items-center space-x-1 sm:space-x-1.5 overflow-x-auto no-scrollbar max-w-full py-1 shrink-0">
                {QUICK_PRESETS.map((p) => (
                  <button
                    key={p.label}
                    onClick={() => addQuickSeconds(p.sec)}
                    className="px-2.5 py-1 rounded-lg text-xs font-mono font-medium zc-pill shrink-0"
                  >
                    {p.label}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* COLUMN 2 (Middle on Desktop, Right on Tablet): SESSION CONTROLS + INTERACTIVE AQUARIUM / WISDOM */}
          <div className="md:col-span-1 xl:col-span-4 flex flex-col justify-between gap-3 sm:gap-4 min-h-0">
            
            {/* Card 3: Session Controls & Audio Mixer */}
            <div className="p-4 rounded-3xl liquid-glass flex flex-col justify-between space-y-3 shrink-0 relative z-10">
              <div className="flex items-center justify-between pb-2 border-b zc-divider">
                <h3 className="text-xs font-bold zc-text-primary tracking-wide flex items-center space-x-1.5">
                  <SlidersHorizontal className="w-3.5 h-3.5 zc-text-secondary" />
                  <span>Session Controls</span>
                </h3>
                <span className="text-[10px] font-mono zc-text-muted">Audio &amp; Controls</span>
              </div>

              {/* Primary Timer Actions */}
              <div className="flex items-center space-x-2">
                <button
                  onClick={resetTimer}
                  className="p-3 rounded-2xl liquid-btn transition-all active:scale-95 min-h-[44px] flex items-center justify-center"
                  title="Reset Timer"
                  aria-label="Reset timer"
                >
                  <RotateCcw className="w-4 h-4" />
                </button>

                <button
                  onClick={!isTimerRunning && !isTimerPaused ? startTimer : isTimerRunning ? pauseTimer : resumeTimer}
                  className="flex-1 py-3 px-4 rounded-2xl palette-glow-btn font-extrabold text-sm flex items-center justify-center space-x-2 transition-all active:scale-95 min-h-[44px]"
                >
                  {!isTimerRunning && !isTimerPaused && <Play className="w-4 h-4 fill-current" />}
                  {isTimerRunning && <Pause className="w-4 h-4 fill-current" />}
                  {isTimerPaused && <Play className="w-4 h-4 fill-current" />}
                  <span>{!isTimerRunning && !isTimerPaused ? 'START FOCUS' : isTimerRunning ? 'PAUSE' : 'RESUME'}</span>
                </button>

                {canFinishEarly && (
                  <button
                    onClick={finishSessionEarly}
                    className="p-3 rounded-2xl liquid-btn text-emerald-500 border-emerald-500/35 hover:bg-emerald-500/15 transition-all active:scale-95 min-h-[44px] flex items-center justify-center"
                    title={`Finish early & log ${elapsedFocusSec}s worked`}
                    aria-label="Finish session early and log focus time"
                  >
                    <CheckCircle2 className="w-4 h-4" />
                  </button>
                )}

                <button
                  onClick={() => {
                    const sp = splitSeconds(duration);
                    setCustomHours(sp.hours);
                    setCustomMinutes(sp.minutes);
                    setCustomSeconds(sp.seconds);
                    setIsCustomPickerOpen(true);
                  }}
                  className="p-3 rounded-2xl liquid-btn transition-all active:scale-95 min-h-[44px] flex items-center justify-center"
                  title="Configure Custom Time"
                  aria-label="Open custom duration picker"
                >
                  <Clock className="w-4 h-4" />
                </button>
              </div>

              {/* Active Alarm & Volume Slider */}
              <div className="p-3 rounded-2xl zc-inset space-y-2">
                <div className="flex items-center justify-between text-xs gap-2">
                  <div className="flex items-center space-x-1.5 min-w-0">
                    <Bell className="w-3.5 h-3.5 zc-text-secondary shrink-0" />
                    <span className="font-semibold zc-text-secondary truncate">
                      {SOUND_DEFINITIONS.find((s) => s.id === selectedSound)?.name}
                    </span>
                  </div>
                  <button
                    onClick={() => handlePreviewSound(selectedSound)}
                    className="px-2.5 py-1 rounded-lg text-[10px] font-mono zc-pill shrink-0"
                  >
                    {previewingId === selectedSound ? 'Stop' : 'Preview'}
                  </button>
                </div>
                <div className="flex items-center space-x-2.5 pt-1">
                  <span className="text-[10px] font-mono zc-text-muted w-14 shrink-0 tabular">
                    Vol: {Math.round(volume * 100)}%
                  </span>
                  <input
                    type="range"
                    min="0"
                    max="1"
                    step="0.01"
                    value={volume}
                    aria-label="Master Volume"
                    onChange={(e) => handleVolumeChange(parseFloat(e.target.value), false)}
                    onInput={(e) => handleVolumeChange(parseFloat((e.target as HTMLInputElement).value), true)}
                    className="w-full zc-range"
                  />
                </div>
              </div>
            </div>

            {/* Card 4: Interactive 2D ASCII LED-Matrix Aquarium (Default) & 100-Entry Wisdom Feed (Flip Toggle) */}
            <WisdomAquariumCard
              theme={theme}
              isMasterMuted={isMuted}
              aquariumConfig={activePaletteTheme.aquarium}
            />
          </div>

          {/* COLUMN 3 (Right on Desktop; 2-Column Bottom Row on Tablet): OBSERVATORY + CHRONOGRAPH */}
          <div className="md:col-span-2 xl:col-span-4 grid grid-cols-1 md:grid-cols-2 xl:flex xl:flex-col gap-3 sm:gap-4 min-h-0">
            
            {/* Card 5: Live Observatory (Analog Clock) */}
            <div className="p-3.5 sm:p-4 rounded-3xl liquid-glass flex items-center justify-between min-h-0 shrink-0 relative z-10">
              {/* Theme-Reactive SVG Clock Face */}
              <div className="relative w-28 h-28 sm:w-32 sm:h-32 xl:w-36 xl:h-36 shrink-0">
                <svg viewBox="0 0 200 200" className="w-full h-full drop-shadow-md">
                  <circle
                    cx="100"
                    cy="100"
                    r="95"
                    fill="var(--clock-bezel)"
                    stroke="var(--glass-card-border)"
                    strokeWidth="2"
                  />
                  <circle
                    cx="100"
                    cy="100"
                    r="89"
                    fill="var(--clock-face)"
                    stroke="var(--divider)"
                    strokeWidth="1"
                  />

                  {Array.from({ length: 12 }).map((_, i) => {
                    const rad = (i * 30 * Math.PI) / 180;
                    return (
                      <line
                        key={i}
                        x1={100 + 75 * Math.sin(rad)}
                        y1={100 - 75 * Math.cos(rad)}
                        x2={100 + 85 * Math.sin(rad)}
                        y2={100 - 85 * Math.cos(rad)}
                        stroke={i % 3 === 0 ? 'var(--clock-tick-major)' : 'var(--clock-tick-minor)'}
                        strokeWidth={i % 3 === 0 ? 2.5 : 1.2}
                        strokeLinecap="round"
                      />
                    );
                  })}

                  {/* Date Display Box */}
                  <rect
                    x="132"
                    y="91"
                    width="24"
                    height="18"
                    rx="3"
                    fill="var(--clock-date-bg)"
                    stroke="var(--glass-card-border)"
                    strokeWidth="1"
                  />
                  <text
                    x="144"
                    y="104"
                    textAnchor="middle"
                    className="text-[9px] font-bold tabular"
                    fill="var(--fg-primary)"
                  >
                    {dayOfMonth}
                  </text>

                  {/* Hands */}
                  <g transform={`rotate(${hrAngle}, 100, 100)`}>
                    <line
                      x1="100"
                      y1="110"
                      x2="100"
                      y2="52"
                      stroke="var(--clock-hand-hour)"
                      strokeWidth="4"
                      strokeLinecap="round"
                    />
                  </g>
                  <g transform={`rotate(${minAngle}, 100, 100)`}>
                    <line
                      x1="100"
                      y1="115"
                      x2="100"
                      y2="30"
                      stroke="var(--clock-hand-min)"
                      strokeWidth="2.8"
                      strokeLinecap="round"
                    />
                  </g>
                  <g transform={`rotate(${secAngle}, 100, 100)`}>
                    <line
                      x1="100"
                      y1="120"
                      x2="100"
                      y2="22"
                      stroke="var(--clock-hand-sec)"
                      strokeWidth="1.6"
                      strokeLinecap="round"
                    />
                    <circle cx="100" cy="112" r="3" fill="var(--clock-hand-sec)" />
                  </g>

                  <circle cx="100" cy="100" r="4" fill="var(--clock-hand-hour)" />
                  <circle cx="100" cy="100" r="1.5" fill="var(--clock-hand-sec)" />
                </svg>
              </div>

              {/* Time Readout & Telemetry */}
              <div className="flex-1 pl-3 sm:pl-4 flex flex-col justify-center space-y-1.5 min-w-0">
                <span className="text-[10px] font-mono uppercase tracking-widest zc-text-muted flex items-center space-x-1">
                  <Globe className="w-3 h-3 shrink-0" />
                  <span className="truncate">{timezone}</span>
                </span>

                <div className="text-xl sm:text-2xl font-mono font-bold tracking-tight tabular zc-text-primary">
                  {use24Hour ? clockDigital24 : clockDigital12}
                  {!use24Hour && (
                    <span className="text-xs font-semibold zc-text-muted ml-1.5">{ampm}</span>
                  )}
                </div>

                <div className="text-xs font-medium zc-text-secondary">
                  {formattedDate}
                </div>

                <div className="flex items-center space-x-2 pt-1">
                  <button
                    onClick={() => setSmoothSweep((s) => !s)}
                    className="text-[10px] px-2.5 py-1 rounded-md font-mono zc-pill"
                  >
                    {smoothSweep ? 'Sweep' : 'Tick'}
                  </button>
                  <button
                    onClick={() => setUse24Hour((h) => !h)}
                    className="text-[10px] px-2.5 py-1 rounded-md font-mono zc-pill"
                  >
                    {use24Hour ? '24H' : '12H'}
                  </button>
                </div>
              </div>
            </div>

            {/* Card 6: Precision Chronograph & Laps */}
            <div className="flex-1 p-3.5 sm:p-4 rounded-3xl liquid-glass flex flex-col justify-between min-h-[210px] xl:min-h-0 relative z-10">
              <div className="flex items-center justify-between pb-2 border-b zc-divider shrink-0">
                <div className="flex items-center space-x-1.5 text-xs font-semibold uppercase tracking-wider zc-text-muted">
                  <Watch className="w-3.5 h-3.5 zc-text-secondary" />
                  <span>Chronograph</span>
                </div>
                {laps.length > 0 && (
                  <button
                    onClick={copyLapsToClipboard}
                    className="text-[11px] zc-text-muted hover:zc-text-primary flex items-center space-x-1 transition-colors"
                    title="Copy Laps"
                  >
                    {copiedLaps ? <Check className="w-3 h-3 text-emerald-500" /> : <Copy className="w-3 h-3" />}
                    <span>{copiedLaps ? 'Copied' : 'Copy'}</span>
                  </button>
                )}
              </div>

              {/* Stopwatch Digital Readout */}
              <div className="flex items-baseline justify-center my-2 shrink-0">
                <span className="text-4xl sm:text-5xl font-mono font-bold tracking-tight tabular zc-text-primary">
                  {swFormatted.main}
                </span>
                <span className="text-xl sm:text-2xl font-mono font-semibold zc-text-muted ml-1.5 tabular">
                  .{swFormatted.cs}
                </span>
              </div>

              {/* Stopwatch Action Controls */}
              <div className="flex items-center justify-center space-x-2 py-1 shrink-0">
                {!isSwRunning && !isSwPaused && (
                  <button
                    onClick={startStopwatch}
                    className="flex-1 py-2 px-4 rounded-xl palette-glow-btn font-semibold text-xs flex items-center justify-center space-x-1.5 shadow-sm transition-all min-h-[38px]"
                  >
                    <Play className="w-3.5 h-3.5 fill-current" />
                    <span>Start</span>
                  </button>
                )}

                {isSwRunning && (
                  <>
                    <button
                      onClick={recordLap}
                      className="flex-1 py-2 px-3 rounded-xl liquid-btn font-semibold text-xs flex items-center justify-center space-x-1 transition-all min-h-[38px]"
                    >
                      <Flag className="w-3.5 h-3.5" />
                      <span>Lap</span>
                    </button>
                    <button
                      onClick={pauseStopwatch}
                      className="flex-1 py-2 px-3 rounded-xl bg-amber-600 hover:bg-amber-500 text-white font-semibold text-xs flex items-center justify-center space-x-1 transition-all min-h-[38px]"
                    >
                      <Pause className="w-3.5 h-3.5 fill-current" />
                      <span>Pause</span>
                    </button>
                  </>
                )}

                {isSwPaused && (
                  <>
                    <button
                      onClick={resetStopwatch}
                      className="flex-1 py-2 px-3 rounded-xl liquid-btn font-semibold text-xs flex items-center justify-center space-x-1 transition-all min-h-[38px]"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                      <span>Reset</span>
                    </button>
                    <button
                      onClick={resumeStopwatch}
                      className="flex-1 py-2 px-3 rounded-xl palette-glow-btn font-semibold text-xs flex items-center justify-center space-x-1 transition-all min-h-[38px]"
                    >
                      <Play className="w-3.5 h-3.5 fill-current" />
                      <span>Resume</span>
                    </button>
                  </>
                )}
              </div>

              {/* Scrollable Lap Records List */}
              <div className="flex-1 min-h-[70px] max-h-[115px] overflow-y-auto divide-y zc-divider text-xs font-mono mt-1">
                {laps.length === 0 ? (
                  <div className="h-full flex items-center justify-center zc-text-faint text-[11px] italic">
                    Press &quot;Lap&quot; while running to record splits
                  </div>
                ) : (
                  laps.map((lap) => {
                    const isFastest = lap.id === fastestLapId;
                    const isSlowest = lap.id === slowestLapId;
                    const split = formatStopwatch(lap.lapTimeMs);
                    const total = formatStopwatch(lap.overallTimeMs);
                    return (
                      <div
                        key={lap.id}
                        className={cn(
                          'flex items-center justify-between py-1 px-1 transition-colors',
                          isFastest
                            ? 'text-emerald-500 font-semibold'
                            : isSlowest
                            ? 'text-rose-500 font-semibold'
                            : 'zc-text-secondary'
                        )}
                      >
                        <span className="zc-text-muted w-10">#{lap.lapNumber}</span>
                        <span className="tabular">+{split.main}.{split.cs}</span>
                        <span className="zc-text-faint tabular text-[11px]">{total.main}.{total.cs}</span>
                      </div>
                    );
                  })
                )}
              </div>
            </div>
          </div>
        </main>

        {/* ───── BOTTOM FOOTER & TELEMETRY PILL ───── */}
        <footer className="relative z-20 w-full px-3 sm:px-6 py-2 liquid-footer rounded-b-[22px] sm:rounded-b-[32px] xl:rounded-b-[40px] flex flex-wrap items-center justify-between gap-2 text-xs zc-text-muted shrink-0">
          {/* Left Telemetry Pills */}
          <div className="flex flex-wrap items-center gap-2">
            <div className="flex items-center space-x-1.5 px-2.5 py-1 rounded-full liquid-btn text-[11px] font-medium">
              <span className="text-sm leading-none">{weather.icon}</span>
              <span className="font-mono font-bold zc-text-primary tabular">{weather.temp}°C</span>
              <span className="zc-text-faint">•</span>
              <span className="zc-text-secondary truncate max-w-[95px]">{weather.city}</span>
            </div>

            <div className="flex items-center space-x-1.5 px-2.5 py-1 rounded-full liquid-btn text-[11px] font-medium">
              <span className="text-emerald-500 font-medium">🇧🇩 {banglaDate}</span>
              <span className="hidden sm:inline zc-text-faint">•</span>
              <span className="hidden sm:inline zc-text-secondary">🌙 {hijriDate}</span>
            </div>
          </div>

          {/* Right Shortcuts & Alarm Status */}
          <div className="flex items-center space-x-3 text-[11px] zc-text-muted">
            <span className="hidden xl:inline">[Space] Start / Dismiss</span>
            <span className="hidden xl:inline">•</span>
            <span className="hidden xl:inline">[ESC] Close</span>
            <span className="hidden xl:inline">•</span>
            <span className="hidden xl:inline">[M] Mute</span>
            <span>
              Alarm: <strong className="zc-text-primary font-semibold">{SOUND_DEFINITIONS.find((s) => s.id === selectedSound)?.name}</strong>
            </span>
          </div>
        </footer>
      </div>

      {/* ───── FULLSCREEN RED/WHITE BLINKING ALARM ALERT ───── */}
      {isAlarmActive && (
        <>
          <div className="fixed inset-0 z-50 pointer-events-none alarm-active opacity-90 transition-opacity" />
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
            <div className="relative w-full max-w-md p-7 sm:p-8 rounded-3xl zc-modal border-2 border-red-500 text-center shadow-[0_0_80px_rgba(239,68,68,0.75)]">
              <div className="w-16 h-16 mx-auto mb-4 rounded-full bg-red-500/20 border-2 border-red-500 flex items-center justify-center animate-pulse">
                <BellRing className="w-8 h-8 text-red-500" />
              </div>
              <h2 className="text-3xl font-black uppercase tracking-tight zc-text-primary">Time&apos;s Up!</h2>
              <p className="text-base font-medium text-red-500 mt-2">{alarmMessage}</p>

              {isMuted && (
                <div className="inline-flex items-center space-x-1.5 mt-3 px-3 py-0.5 rounded-full zc-inset border-red-500/40 text-xs font-semibold text-red-500">
                  <VolumeX className="w-3.5 h-3.5" />
                  <span>Audio Muted • Visual Alert Active</span>
                </div>
              )}

              <button
                onClick={dismissAlarmAlert}
                autoFocus
                className="w-full mt-6 py-3.5 rounded-2xl bg-red-600 hover:bg-red-500 active:bg-red-700 text-white font-extrabold text-lg uppercase tracking-wider shadow-lg shadow-red-500/40 transition-all flex items-center justify-center space-x-2"
              >
                <BellOff className="w-5 h-5" />
                <span>Dismiss Alarm</span>
              </button>
              <p className="text-xs zc-text-muted mt-3">Press [Space] or [ESC] to stop</p>
            </div>
          </div>
        </>
      )}

      {/* ───── CUSTOM TIMER PICKER MODAL ───── */}
      {isCustomPickerOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 zc-modal-backdrop"
          onClick={() => setIsCustomPickerOpen(false)}
        >
          <div
            className="w-full max-w-sm rounded-3xl zc-modal p-6"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between pb-3 border-b zc-divider">
              <div className="flex items-center space-x-2">
                <Clock className="w-4 h-4 zc-text-secondary" />
                <h3 className="font-bold text-base zc-text-primary">Set Custom Duration</h3>
              </div>
              <button
                onClick={() => setIsCustomPickerOpen(false)}
                className="p-1.5 rounded-full zc-pill"
                aria-label="Close custom timer dialog"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex items-center justify-center space-x-3 sm:space-x-4 my-6">
              {/* Hours */}
              <div className="flex flex-col items-center">
                <button
                  onClick={() => setCustomHours((h) => Math.min(23, h + 1))}
                  className="p-2 rounded-lg liquid-btn"
                  aria-label="Increase hours"
                >
                  <Plus className="w-4 h-4" />
                </button>
                <input
                  type="number"
                  min="0"
                  max="23"
                  value={customHours}
                  onChange={(e) => setCustomHours(Math.max(0, Math.min(23, parseInt(e.target.value) || 0)))}
                  className="text-3xl font-mono font-bold my-1 w-14 text-center bg-transparent zc-text-primary tabular"
                  aria-label="Custom hours"
                />
                <button
                  onClick={() => setCustomHours((h) => Math.max(0, h - 1))}
                  className="p-2 rounded-lg liquid-btn"
                  aria-label="Decrease hours"
                >
                  <Minus className="w-4 h-4" />
                </button>
                <span className="text-[10px] font-semibold zc-text-muted uppercase mt-1">Hours</span>
              </div>

              <span className="text-2xl font-mono font-bold zc-text-faint pb-5">:</span>

              {/* Minutes */}
              <div className="flex flex-col items-center">
                <button
                  onClick={() => setCustomMinutes((m) => (m >= 59 ? 0 : m + 1))}
                  className="p-2 rounded-lg liquid-btn"
                  aria-label="Increase minutes"
                >
                  <Plus className="w-4 h-4" />
                </button>
                <input
                  type="number"
                  min="0"
                  max="59"
                  value={customMinutes}
                  onChange={(e) => setCustomMinutes(Math.max(0, Math.min(59, parseInt(e.target.value) || 0)))}
                  className="text-3xl font-mono font-bold my-1 w-14 text-center bg-transparent zc-text-primary tabular"
                  aria-label="Custom minutes"
                />
                <button
                  onClick={() => setCustomMinutes((m) => (m <= 0 ? 59 : m - 1))}
                  className="p-2 rounded-lg liquid-btn"
                  aria-label="Decrease minutes"
                >
                  <Minus className="w-4 h-4" />
                </button>
                <span className="text-[10px] font-semibold zc-text-muted uppercase mt-1">Mins</span>
              </div>

              <span className="text-2xl font-mono font-bold zc-text-faint pb-5">:</span>

              {/* Seconds */}
              <div className="flex flex-col items-center">
                <button
                  onClick={() => setCustomSeconds((s) => (s >= 59 ? 0 : s + 1))}
                  className="p-2 rounded-lg liquid-btn"
                  aria-label="Increase seconds"
                >
                  <Plus className="w-4 h-4" />
                </button>
                <input
                  type="number"
                  min="0"
                  max="59"
                  value={customSeconds}
                  onChange={(e) => setCustomSeconds(Math.max(0, Math.min(59, parseInt(e.target.value) || 0)))}
                  className="text-3xl font-mono font-bold my-1 w-14 text-center bg-transparent zc-text-primary tabular"
                  aria-label="Custom seconds"
                />
                <button
                  onClick={() => setCustomSeconds((s) => (s <= 0 ? 59 : s - 1))}
                  className="p-2 rounded-lg liquid-btn"
                  aria-label="Decrease seconds"
                >
                  <Minus className="w-4 h-4" />
                </button>
                <span className="text-[10px] font-semibold zc-text-muted uppercase mt-1">Secs</span>
              </div>
            </div>

            <div className="flex items-center space-x-2 pt-3 border-t zc-divider">
              <button
                onClick={() => setIsCustomPickerOpen(false)}
                className="flex-1 py-2.5 rounded-xl text-xs font-medium zc-pill"
              >
                Cancel
              </button>
              <button
                onClick={applyCustomDuration}
                className="flex-1 py-2.5 rounded-xl text-xs font-semibold palette-glow-btn"
              >
                Apply Duration
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ───── SOUNDS & PREFERENCES MODAL ───── */}
      {isSettingsOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 zc-modal-backdrop"
          onClick={() => setIsSettingsOpen(false)}
        >
          <div
            className="w-full max-w-lg rounded-3xl zc-modal p-5 sm:p-6 flex flex-col max-h-[88vh]"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between pb-3 border-b zc-divider shrink-0">
              <div className="flex items-center space-x-2">
                <SlidersHorizontal className="w-4 h-4 zc-text-secondary" />
                <h3 className="font-bold text-base zc-text-primary">Theme &amp; Preferences</h3>
              </div>
              <button
                onClick={() => setIsSettingsOpen(false)}
                className="p-1.5 rounded-full zc-pill"
                aria-label="Close settings modal"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto py-4 space-y-5 pr-1">
              {/* Theme Switcher Row (Dark vs Light) */}
              <div className="p-3.5 rounded-2xl zc-inset flex items-center justify-between">
                <div>
                  <div className="text-xs font-semibold zc-text-primary">Appearance Mode</div>
                  <div className="text-[10px] zc-text-muted">Full adaptive glass, charts &amp; contrast</div>
                </div>
                <div className="flex items-center space-x-1 p-1 rounded-xl zc-pill">
                  <button
                    onClick={() => setTheme('dark')}
                    className={cn(
                      'px-3 py-1 rounded-lg text-xs font-semibold flex items-center space-x-1 transition-all',
                      theme === 'dark' ? 'zc-pill-active' : 'zc-text-muted'
                    )}
                  >
                    <Moon className="w-3 h-3" />
                    <span>Dark</span>
                  </button>
                  <button
                    onClick={() => setTheme('light')}
                    className={cn(
                      'px-3 py-1 rounded-lg text-xs font-semibold flex items-center space-x-1 transition-all',
                      theme === 'light' ? 'zc-pill-active' : 'zc-text-muted'
                    )}
                  >
                    <Sun className="w-3 h-3" />
                    <span>Light</span>
                  </button>
                </div>
              </div>

              {/* Section 1: 18 Coordinated Color Palettes */}
              <div className="space-y-2">
                <div className="flex items-center justify-between text-xs font-semibold zc-text-secondary">
                  <span className="flex items-center space-x-1.5">
                    <Palette className="w-3.5 h-3.5" />
                    <span>Color Palette ({PALETTE_LIST.length} Themes)</span>
                  </span>
                  <span className="text-[10px] zc-text-muted font-mono">
                    {theme === 'light' ? 'Daylight Tokens' : 'Dark Tokens'}
                  </span>
                </div>
                <div className="grid grid-cols-2 gap-2 max-h-[300px] overflow-y-auto pr-1">
                  {PALETTE_LIST.map((p) => {
                    const isCurrent = palette === p.id;
                    const sw = theme === 'light' ? p.lightSwatches : p.swatches;
                    return (
                      <button
                        key={p.id}
                        onClick={() => changePalette(p.id)}
                        className={cn(
                          'p-2.5 rounded-2xl text-left transition-all border flex flex-col justify-between space-y-1.5',
                          isCurrent ? 'zc-pill-active' : 'zc-inset hover:border-[var(--glass-card-hover)]'
                        )}
                      >
                        <div className="flex items-center justify-between w-full gap-1">
                          <span className="text-xs font-bold zc-text-primary truncate">{p.name}</span>
                          {isCurrent && <Check className="w-3.5 h-3.5 zc-text-primary shrink-0" />}
                        </div>
                        <span className="text-[10px] zc-text-muted line-clamp-1">{p.subtitle}</span>
                        <div className="flex items-center justify-between pt-0.5 gap-1">
                          <div className="flex items-center space-x-1">
                            <span className="w-3 h-3 rounded-full border zc-divider" style={{ backgroundColor: sw.bg }} />
                            <span className="w-3 h-3 rounded-full border zc-divider" style={{ backgroundColor: sw.card }} />
                            <span className="w-3 h-3 rounded-full border zc-divider" style={{ backgroundColor: sw.border }} />
                            <span className="w-3 h-3 rounded-full border zc-divider" style={{ backgroundColor: sw.accent }} />
                          </div>
                          <div
                            className="flex items-center space-x-0.5 px-1.5 py-0.5 rounded-md border zc-divider"
                            style={{ backgroundColor: p.aquarium.matrixBg }}
                            title="LED Aquarium Matrix Swatch"
                          >
                            <span className="w-1.5 h-1.5 rounded-full" style={{ backgroundColor: p.aquarium.waterline }} />
                            <span className="w-1.5 h-1.5 rounded-full" style={{ backgroundColor: p.aquarium.sharkTop }} />
                            <span className="w-1.5 h-1.5 rounded-full" style={{ backgroundColor: p.aquarium.clownPrimary }} />
                          </div>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Section 2: Master Volume */}
              <div className="p-3.5 rounded-2xl zc-inset space-y-2">
                <div className="flex items-center justify-between text-xs font-semibold zc-text-primary">
                  <span>Master Volume</span>
                  <span className="font-mono zc-text-secondary tabular">{Math.round(volume * 100)}%</span>
                </div>
                <input
                  type="range"
                  min="0"
                  max="1"
                  step="0.01"
                  value={volume}
                  aria-label="Settings Master Volume"
                  onChange={(e) => handleVolumeChange(parseFloat(e.target.value), false)}
                  onInput={(e) => handleVolumeChange(parseFloat((e.target as HTMLInputElement).value), true)}
                  className="w-full zc-range"
                />
              </div>

              {/* Section 3: 3D Visual Effects Toggle */}
              <div className="p-3.5 rounded-2xl zc-inset flex items-center justify-between">
                <div>
                  <div className="text-xs font-semibold zc-text-primary">Three.js 3D Background</div>
                  <div className="text-[10px] zc-text-muted">Animated particles, orbital rings &amp; geometry</div>
                </div>
                <button
                  onClick={() => setEnable3D((e) => !e)}
                  className={cn(
                    'px-3 py-1 rounded-xl text-xs font-semibold transition-all',
                    enable3D ? 'zc-pill-active' : 'zc-pill'
                  )}
                >
                  {enable3D ? 'Enabled' : 'Disabled'}
                </button>
              </div>

              {/* Section 4: 12 Alarm Sounds */}
              <div className="space-y-1.5">
                <span className="text-[11px] font-semibold zc-text-muted uppercase tracking-wider block mb-1">
                  Alarm Sounds ({SOUND_DEFINITIONS.length})
                </span>
                {SOUND_DEFINITIONS.map((sound) => {
                  const isSelected = sound.id === selectedSound;
                  const isPreviewing = previewingId === sound.id;
                  const isCustom = sound.id.startsWith('custom_alarm');

                  return (
                    <div
                      key={sound.id}
                      onClick={() => setSelectedSound(sound.id)}
                      className={cn(
                        'flex items-center justify-between p-2.5 rounded-xl border transition-all cursor-pointer',
                        isSelected ? 'zc-pill-active' : 'zc-inset hover:border-[var(--glass-card-hover)]'
                      )}
                    >
                      <div className="flex-1 min-w-0 pr-2">
                        <div className="flex items-center space-x-1.5">
                          <span className="text-xs font-bold truncate zc-text-primary">{sound.name}</span>
                          {isCustom && (
                            <span className="text-[9px] font-mono px-1.5 py-0.5 rounded zc-badge">Imported</span>
                          )}
                          {isSelected && (
                            <span className="text-[9px] font-mono px-1.5 py-0.5 rounded zc-pill-active">Active</span>
                          )}
                        </div>
                        <p className="text-[10px] zc-text-muted truncate mt-0.5">{sound.description}</p>
                      </div>

                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          handlePreviewSound(sound.id);
                        }}
                        className={cn(
                          'px-2.5 py-1 text-xs font-medium rounded-lg transition-all shrink-0',
                          isPreviewing
                            ? 'bg-rose-500/20 text-rose-500 border border-rose-500/40'
                            : 'zc-pill'
                        )}
                      >
                        {isPreviewing ? 'Stop' : 'Preview'}
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="pt-3 border-t zc-divider flex justify-end shrink-0">
              <button
                onClick={() => setIsSettingsOpen(false)}
                className="py-2 px-5 rounded-xl palette-glow-btn font-semibold text-xs transition-all"
              >
                Done
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
