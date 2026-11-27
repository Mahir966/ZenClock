'use client';

import React, { useState } from 'react';
import { BarChart3, Flame, History, Sparkles, Trash2, X, CheckCircle2, Clock } from 'lucide-react';
import { FocusAnalyticsSummary, FocusCategory } from '@/lib/types';
import { formatDurationHuman } from '@/lib/analytics';

interface FocusAnalyticsCardProps {
  summary: FocusAnalyticsSummary;
  studySessionNumber: number;
  onClearHistory: () => void;
  onDeleteSession: (id: string) => void;
}

const MODE_LABELS: Record<FocusCategory, string> = {
  countdown: 'Custom Focus',
  pomodoro: 'Pomodoro',
  deep_work: 'Deep Work',
};

export function FocusAnalyticsCard({
  summary,
  studySessionNumber,
  onClearHistory,
  onDeleteSession,
}: FocusAnalyticsCardProps) {
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);
  const [confirmReset, setConfirmReset] = useState(false);

  const hasData = summary.totalSessions > 0;
  const maxMinutes = Math.max(10, ...summary.dailySeries.map((d) => d.minutes));

  // Build real dynamic polyline coordinates across the 7 days
  const chartW = 280;
  const chartH = 54;
  const padX = 16;
  const usableW = chartW - padX * 2;
  const stepX = usableW / Math.max(1, summary.dailySeries.length - 1);

  const points = summary.dailySeries.map((pt, idx) => {
    const x = padX + idx * stepX;
    const ratio = hasData ? pt.minutes / maxMinutes : 0;
    const y = chartH - 8 - ratio * (chartH - 16);
    return { x, y, pt };
  });

  const polylinePoints = points.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ');
  const areaPoints = `${padX},${chartH - 6} ${polylinePoints} ${(padX + (points.length - 1) * stepX).toFixed(1)},${chartH - 6}`;

  const hoveredPoint = hoveredIdx !== null ? points[hoveredIdx]?.pt : null;

  return (
    <>
      <div className="p-3.5 sm:p-4 rounded-3xl liquid-glass flex flex-col justify-between shrink-0 relative z-10">
        {/* Header Row */}
        <div className="flex items-center justify-between pb-2 border-b zc-divider">
          <div className="flex items-center space-x-2 min-w-0">
            <div className="w-7 h-7 rounded-xl zc-inset flex items-center justify-center zc-text-secondary shrink-0">
              <BarChart3 className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <h3 className="text-xs font-bold zc-text-primary tracking-wide truncate">
                Focus Analytics
              </h3>
              <span className="text-[10px] zc-text-muted block truncate">
                {hoveredPoint
                  ? `${hoveredPoint.label}: ${formatDurationHuman(hoveredPoint.seconds)} (${hoveredPoint.sessions})`
                  : hasData
                  ? `Today: ${formatDurationHuman(summary.todaySeconds)} • Week: ${formatDurationHuman(summary.weekSeconds)}`
                  : 'Waiting for first completed session'}
              </span>
            </div>
          </div>

          <div className="flex items-center space-x-1.5 shrink-0">
            {/* Real Streak or Daily Badge — strictly zero fabricated numbers */}
            <div
              className="flex items-center space-x-1 px-2 py-0.5 rounded-full zc-badge text-[10px] font-semibold tabular"
              title="Active consecutive focus days"
            >
              <Flame className={`w-3 h-3 ${summary.currentStreakDays > 0 ? 'text-amber-400' : 'zc-text-muted'}`} />
              <span>{summary.currentStreakDays}d</span>
            </div>

            {summary.dailyDeltaPct !== null && (
              <span
                className={`px-2 py-0.5 rounded-full text-[10px] font-semibold tabular border ${
                  summary.dailyDeltaPct >= 0
                    ? 'bg-emerald-500/10 border-emerald-500/25 text-emerald-500'
                    : 'bg-rose-500/10 border-rose-500/25 text-rose-400'
                }`}
                title="Change compared to yesterday"
              >
                {summary.dailyDeltaPct >= 0 ? `+${summary.dailyDeltaPct}%` : `${summary.dailyDeltaPct}%`}
              </span>
            )}

            <button
              onClick={() => setIsModalOpen(true)}
              className="p-1.5 rounded-lg zc-pill"
              title="View Focus Statistics & Session History"
              aria-label="Open focus analytics history"
            >
              <History className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {/* Real 7-Day Trend Chart or Clean Empty State */}
        <div className="my-2 h-[64px] w-full relative flex flex-col justify-center">
          {!hasData ? (
            <div className="w-full h-full rounded-xl zc-inset flex items-center justify-center px-3 text-center">
              <p className="text-[11px] zc-text-muted leading-tight">
                No completed sessions yet — finish a focus timer to record real metrics.
              </p>
            </div>
          ) : (
            <div className="w-full h-full flex flex-col justify-between">
              <svg
                className="w-full h-[48px] overflow-visible"
                viewBox={`0 0 ${chartW} ${chartH}`}
                preserveAspectRatio="none"
              >
                <defs>
                  <linearGradient id="real-analytics-stroke" x1="0%" y1="0%" x2="100%" y2="0%">
                    <stop offset="0%" style={{ stopColor: 'var(--chart-line-end)' }} />
                    <stop offset="100%" style={{ stopColor: 'var(--chart-line-start)' }} />
                  </linearGradient>
                  <linearGradient id="real-analytics-fill" x1="0%" y1="0%" x2="0%" y2="100%">
                    <stop offset="0%" style={{ stopColor: 'var(--chart-line-start)', stopOpacity: 0.24 }} />
                    <stop offset="100%" style={{ stopColor: 'var(--chart-line-start)', stopOpacity: 0.0 }} />
                  </linearGradient>
                </defs>

                {/* Baseline Horizontal Guide */}
                <line
                  x1={padX}
                  y1={chartH - 6}
                  x2={chartW - padX}
                  y2={chartH - 6}
                  stroke="var(--chart-grid)"
                  strokeWidth="1"
                  strokeDasharray="3 3"
                />

                {/* Real Filled Area */}
                <polygon points={areaPoints} fill="url(#real-analytics-fill)" />

                {/* Real Connecting Line */}
                <polyline
                  points={polylinePoints}
                  fill="none"
                  stroke="url(#real-analytics-stroke)"
                  strokeWidth="2.2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />

                {/* Interactive Daily Nodes */}
                {points.map((p, idx) => {
                  const isActive = p.pt.seconds > 0 || idx === points.length - 1;
                  const isHover = hoveredIdx === idx;
                  return (
                    <g
                      key={p.pt.dateKey}
                      onMouseEnter={() => setHoveredIdx(idx)}
                      onMouseLeave={() => setHoveredIdx(null)}
                      className="cursor-pointer"
                    >
                      <circle cx={p.x} cy={p.y} r="10" fill="transparent" />
                      {isActive && (
                        <circle
                          cx={p.x}
                          cy={p.y}
                          r={isHover ? 4.2 : p.pt.seconds > 0 ? 3 : 2}
                          fill={p.pt.seconds > 0 ? 'var(--chart-line-start)' : 'var(--fg-faint)'}
                        />
                      )}
                    </g>
                  );
                })}
              </svg>

              {/* 7-Day Short Axis Labels */}
              <div className="flex items-center justify-between px-2 text-[9px] font-mono zc-text-faint">
                {summary.dailySeries.map((d, idx) => (
                  <span
                    key={d.dateKey}
                    className={idx === summary.dailySeries.length - 1 ? 'font-bold zc-text-secondary' : ''}
                  >
                    {d.shortDay}
                  </span>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Bottom Cycle & Real Counters */}
        <div className="flex items-center justify-between pt-2 border-t zc-divider text-xs">
          <div className="flex items-center space-x-1.5">
            <span className="text-[11px] zc-text-muted">Cycle:</span>
            <div className="flex items-center space-x-1" title="Pomodoro 4-session cycle indicator">
              {[1, 2, 3, 4].map((step) => (
                <div
                  key={step}
                  className={`h-1.5 rounded-full transition-all ${
                    step === studySessionNumber
                      ? 'w-4 bg-[var(--accent-primary)] shadow-sm'
                      : step < studySessionNumber
                      ? 'w-2 bg-emerald-500'
                      : 'w-2 bg-[var(--track-bg)]'
                  }`}
                />
              ))}
            </div>
          </div>
          <button
            onClick={() => setIsModalOpen(true)}
            className="text-[11px] font-mono font-semibold zc-text-secondary hover:zc-text-primary transition-colors tabular"
          >
            {summary.totalSessions} {summary.totalSessions === 1 ? 'Session' : 'Sessions'}
            {summary.totalSeconds > 0 ? ` • ${formatDurationHuman(summary.totalSeconds)}` : ''}
          </button>
        </div>
      </div>

      {/* ───── DETAILED REAL ANALYTICS & HISTORY MODAL ───── */}
      {isModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 zc-modal-backdrop"
          onClick={() => {
            setIsModalOpen(false);
            setConfirmReset(false);
          }}
        >
          <div
            className="w-full max-w-lg rounded-3xl zc-modal p-5 sm:p-6 flex flex-col max-h-[88vh]"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between pb-3 border-b zc-divider shrink-0">
              <div className="flex items-center space-x-2">
                <Sparkles className="w-4 h-4 zc-text-secondary" />
                <h3 className="font-bold text-base zc-text-primary">Real Focus Telemetry</h3>
              </div>
              <button
                onClick={() => {
                  setIsModalOpen(false);
                  setConfirmReset(false);
                }}
                className="p-1.5 rounded-full zc-pill"
                aria-label="Close analytics modal"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto py-4 space-y-4">
              {/* Real KPI Grid */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                <div className="p-3 rounded-2xl zc-inset">
                  <div className="text-[10px] uppercase tracking-wider zc-text-muted">Today</div>
                  <div className="text-lg font-mono font-bold zc-text-primary tabular mt-0.5">
                    {formatDurationHuman(summary.todaySeconds)}
                  </div>
                  <div className="text-[10px] zc-text-faint">{summary.todaySessions} completed</div>
                </div>
                <div className="p-3 rounded-2xl zc-inset">
                  <div className="text-[10px] uppercase tracking-wider zc-text-muted">7-Day Total</div>
                  <div className="text-lg font-mono font-bold zc-text-primary tabular mt-0.5">
                    {formatDurationHuman(summary.weekSeconds)}
                  </div>
                  <div className="text-[10px] zc-text-faint">{summary.weekSessions} completed</div>
                </div>
                <div className="p-3 rounded-2xl zc-inset">
                  <div className="text-[10px] uppercase tracking-wider zc-text-muted">Streak</div>
                  <div className="text-lg font-mono font-bold zc-text-primary tabular mt-0.5">
                    {summary.currentStreakDays} {summary.currentStreakDays === 1 ? 'Day' : 'Days'}
                  </div>
                  <div className="text-[10px] zc-text-faint">Best: {summary.bestStreakDays}d</div>
                </div>
                <div className="p-3 rounded-2xl zc-inset">
                  <div className="text-[10px] uppercase tracking-wider zc-text-muted">All-Time</div>
                  <div className="text-lg font-mono font-bold zc-text-primary tabular mt-0.5">
                    {formatDurationHuman(summary.totalSeconds)}
                  </div>
                  <div className="text-[10px] zc-text-faint">{summary.totalSessions} total</div>
                </div>
              </div>

              {/* 7-Day Real Bar Breakdown */}
              <div className="p-4 rounded-2xl zc-inset space-y-3">
                <div className="flex items-center justify-between text-xs font-semibold zc-text-secondary">
                  <span>Last 7 Days Breakdown</span>
                  <span className="text-[10px] font-mono zc-text-muted">Minutes Focused</span>
                </div>
                <div className="grid grid-cols-7 gap-2 items-end h-24 pt-2">
                  {summary.dailySeries.map((day) => {
                    const pct = day.minutes > 0 ? Math.max(8, (day.minutes / maxMinutes) * 100) : 0;
                    return (
                      <div key={day.dateKey} className="flex flex-col items-center justify-end h-full space-y-1">
                        <span className="text-[9px] font-mono zc-text-faint tabular">
                          {day.minutes > 0 ? Math.round(day.minutes) : '0'}
                        </span>
                        <div className="w-full max-w-[22px] flex-1 flex items-end bg-[var(--pill-bg)] rounded-md overflow-hidden">
                          <div
                            className="w-full rounded-md transition-all duration-300"
                            style={{
                              height: `${pct}%`,
                              backgroundColor: day.minutes > 0 ? 'var(--accent-primary)' : 'transparent',
                            }}
                          />
                        </div>
                        <span className="text-[10px] font-mono zc-text-muted">{day.shortDay}</span>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Session History Log */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold zc-text-secondary uppercase tracking-wider">
                    Session History ({summary.recentSessions.length})
                  </span>
                  {summary.totalSessions > 0 && (
                    !confirmReset ? (
                      <button
                        onClick={() => setConfirmReset(true)}
                        className="text-[11px] text-rose-400 hover:underline flex items-center space-x-1"
                      >
                        <Trash2 className="w-3 h-3" />
                        <span>Reset Data</span>
                      </button>
                    ) : (
                      <div className="flex items-center space-x-2 text-[11px]">
                        <button
                          onClick={() => {
                            onClearHistory();
                            setConfirmReset(false);
                          }}
                          className="px-2 py-0.5 rounded bg-rose-600 text-white font-semibold"
                        >
                          Confirm Clear
                        </button>
                        <button
                          onClick={() => setConfirmReset(false)}
                          className="zc-text-muted hover:zc-text-primary"
                        >
                          Cancel
                        </button>
                      </div>
                    )
                  )}
                </div>

                {summary.recentSessions.length === 0 ? (
                  <div className="p-6 rounded-2xl zc-inset text-center text-xs zc-text-muted italic">
                    Zero completed sessions recorded yet. Start a Custom, Pomodoro, or Deep Work timer and let it finish (or click Finish &amp; Log after focusing).
                  </div>
                ) : (
                  <div className="space-y-1.5 max-h-52 overflow-y-auto pr-1">
                    {summary.recentSessions.slice(0, 40).map((s) => {
                      const dt = new Date(s.completedAt);
                      const timeLabel = dt.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
                      return (
                        <div
                          key={s.id}
                          className="flex items-center justify-between p-2.5 rounded-xl zc-inset text-xs"
                        >
                          <div className="flex items-center space-x-2.5 min-w-0">
                            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
                            <div className="min-w-0">
                              <div className="font-semibold zc-text-primary truncate">
                                {MODE_LABELS[s.mode]}
                              </div>
                              <div className="text-[10px] zc-text-muted font-mono">
                                {s.dateKey} • {timeLabel}
                                {s.completionType === 'manual_finish' ? ' • Early Finish' : ''}
                              </div>
                            </div>
                          </div>
                          <div className="flex items-center space-x-2 shrink-0">
                            <span className="font-mono font-bold zc-text-primary tabular flex items-center space-x-1">
                              <Clock className="w-3 h-3 zc-text-muted" />
                              <span>{formatDurationHuman(s.actualSeconds)}</span>
                            </span>
                            <button
                              onClick={() => onDeleteSession(s.id)}
                              className="p-1 rounded-lg zc-text-faint hover:text-rose-400 transition-colors"
                              title="Delete entry"
                              aria-label="Delete session record"
                            >
                              <Trash2 className="w-3 h-3" />
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
