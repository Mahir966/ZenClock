'use client';

import React, { useEffect, useState, useCallback, useRef } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Fish,
  Pause,
  Play,
  Quote,
  RefreshCw,
  Shuffle,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { WISDOM_ENTRIES } from '@/lib/wisdom';
import { setAquariumAmbientAudio, stopAquariumAmbientAudio } from '@/lib/audio';
import type { AquariumLedConfig } from '@/lib/types';
import DigitalAquarium from './DigitalAquarium';

interface WisdomAquariumCardProps {
  theme: 'dark' | 'light';
  isMasterMuted: boolean;
  aquariumConfig: AquariumLedConfig;
}

export function WisdomAquariumCard({
  theme,
  isMasterMuted,
  aquariumConfig,
}: WisdomAquariumCardProps) {
  // Default view on website startup MUST be the interactive Digital Aquarium
  const [viewMode, setViewMode] = useState<'aquarium' | 'wisdom'>('aquarium');
  const [ambientOn, setAmbientOn] = useState(false);
  const [foodEatenCount, setFoodEatenCount] = useState(0);

  // Wisdom state
  const [wisdomIdx, setWisdomIdx] = useState(0);
  const [isAutoRotate, setIsAutoRotate] = useState(true);
  const [isFading, setIsFading] = useState(false);
  const fadeTimeoutRef = useRef<number | null>(null);

  const transitionToIndex = useCallback((computeNext: (curr: number) => number) => {
    if (fadeTimeoutRef.current) {
      window.clearTimeout(fadeTimeoutRef.current);
    }
    setIsFading(true);
    fadeTimeoutRef.current = window.setTimeout(() => {
      setWisdomIdx((curr) => computeNext(curr));
      setIsFading(false);
    }, 180);
  }, []);

  const handleNext = useCallback(() => {
    transitionToIndex((curr) => (curr + 1) % WISDOM_ENTRIES.length);
  }, [transitionToIndex]);

  const handlePrev = useCallback(() => {
    transitionToIndex((curr) => (curr - 1 + WISDOM_ENTRIES.length) % WISDOM_ENTRIES.length);
  }, [transitionToIndex]);

  const handleRandom = useCallback(() => {
    transitionToIndex((curr) => {
      let pick = Math.floor(Math.random() * WISDOM_ENTRIES.length);
      if (pick === curr && WISDOM_ENTRIES.length > 1) {
        pick = (pick + 1) % WISDOM_ENTRIES.length;
      }
      return pick;
    });
  }, [transitionToIndex]);

  // Auto-rotation every 60s when Wisdom Feed is visible & enabled
  useEffect(() => {
    if (!isAutoRotate) return;
    const timer = window.setInterval(() => {
      handleNext();
    }, 60000);
    return () => window.clearInterval(timer);
  }, [isAutoRotate, handleNext]);

  // Cleanup fade timeout and ambient aquarium audio on unmount or flip away
  useEffect(() => {
    if (viewMode !== 'aquarium' && ambientOn) {
      setAmbientOn(false);
      stopAquariumAmbientAudio();
    }
  }, [viewMode, ambientOn]);

  useEffect(() => {
    return () => {
      if (fadeTimeoutRef.current) window.clearTimeout(fadeTimeoutRef.current);
      stopAquariumAmbientAudio();
    };
  }, []);

  const toggleAmbientSound = () => {
    const next = !ambientOn;
    setAmbientOn(next);
    setAquariumAmbientAudio(next);
  };

  const currentWisdom = WISDOM_ENTRIES[wisdomIdx] || WISDOM_ENTRIES[0];

  return (
    <div className="flex-1 p-3.5 sm:p-4 rounded-3xl liquid-glass flex flex-col justify-between min-h-[240px] lg:min-h-0 relative z-10 overflow-hidden">
      {/* Card Header */}
      <div className="flex items-center justify-between pb-2 border-b zc-divider shrink-0 gap-2">
        <div className="flex items-center space-x-1.5 min-w-0">
          {viewMode === 'aquarium' ? (
            <Fish className="w-3.5 h-3.5 shrink-0" style={{ color: aquariumConfig.waterline }} />
          ) : (
            <Quote className="w-3.5 h-3.5 zc-text-secondary shrink-0" />
          )}
          <span className="text-xs font-bold zc-text-primary tracking-wide truncate">
            {viewMode === 'aquarium' ? 'LED Pixel Aquarium' : 'Wisdom Feed'}
          </span>
          {viewMode === 'aquarium' && foodEatenCount > 0 && (
            <span className="hidden sm:inline-block text-[10px] font-mono px-1.5 py-0.5 rounded zc-badge tabular">
              Fed {foodEatenCount}
            </span>
          )}
        </div>

        <div className="flex items-center space-x-1 shrink-0">
          {viewMode === 'aquarium' ? (
            <button
              onClick={toggleAmbientSound}
              className={`p-1.5 rounded-lg zc-pill flex items-center space-x-1 text-[10px] font-mono ${
                ambientOn && !isMasterMuted ? 'zc-pill-active' : ''
              }`}
              title={
                isMasterMuted
                  ? 'Master audio muted'
                  : ambientOn
                  ? 'Mute Ambient Water Sounds'
                  : 'Play Gentle Water Sounds (Optional)'
              }
              aria-label="Toggle optional aquarium ambient water sound"
            >
              {ambientOn && !isMasterMuted ? (
                <Volume2 className="w-3.5 h-3.5" style={{ color: aquariumConfig.waterline }} />
              ) : (
                <VolumeX className="w-3.5 h-3.5" />
              )}
            </button>
          ) : (
            <>
              <button
                onClick={handlePrev}
                className="p-1.5 rounded-lg zc-pill"
                title="Previous Wisdom"
                aria-label="Previous wisdom entry"
              >
                <ChevronLeft className="w-3.5 h-3.5" />
              </button>
              <button
                onClick={handleRandom}
                className="p-1.5 rounded-lg zc-pill"
                title="Random Wisdom"
                aria-label="Random wisdom entry"
              >
                <Shuffle className="w-3.5 h-3.5" />
              </button>
              <button
                onClick={handleNext}
                className="p-1.5 rounded-lg zc-pill"
                title="Next Wisdom"
                aria-label="Next wisdom entry"
              >
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
              <button
                onClick={() => setIsAutoRotate((v) => !v)}
                className={`px-1.5 py-1 rounded-lg zc-pill flex items-center space-x-0.5 text-[9px] font-mono ${
                  isAutoRotate ? 'zc-pill-active' : ''
                }`}
                title={isAutoRotate ? 'Pause 60s Auto-Rotation' : 'Resume 60s Auto-Rotation'}
                aria-label="Toggle wisdom auto rotation"
              >
                {isAutoRotate ? <Pause className="w-2.5 h-2.5" /> : <Play className="w-2.5 h-2.5" />}
                <span>60s</span>
              </button>
            </>
          )}

          {/* Flip / Switch between Aquarium and Wisdom Feed */}
          <button
            onClick={() => setViewMode((m) => (m === 'aquarium' ? 'wisdom' : 'aquarium'))}
            className="px-2 py-1 rounded-lg zc-pill flex items-center space-x-1 text-[10px] font-semibold"
            title={viewMode === 'aquarium' ? 'Flip to 100 Book Wisdom Feed' : 'Flip to Interactive Aquarium'}
            aria-label={viewMode === 'aquarium' ? 'Switch to Wisdom Feed' : 'Switch to Aquarium'}
          >
            <RefreshCw className="w-3 h-3" />
            <span>{viewMode === 'aquarium' ? 'Wisdom' : 'Tank'}</span>
          </button>
        </div>
      </div>

      {/* Main Content Area with Smooth Flip/Transition */}
      {viewMode === 'aquarium' ? (
        <div className="flex-1 my-2 flex flex-col min-h-[155px] relative z-10">
          <DigitalAquarium
            theme={theme}
            isAmbientAudioOn={ambientOn}
            aquariumConfig={aquariumConfig}
            onFoodEaten={() => setFoodEatenCount((c) => c + 1)}
          />
        </div>
      ) : (
        <div className="flex-1 flex flex-col justify-between py-2 min-h-[155px] relative z-10">
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-mono uppercase tracking-wider px-2 py-0.5 rounded-full zc-badge">
              {currentWisdom.category}
            </span>
            <span className="text-[10px] font-mono zc-text-muted tabular">
              #{wisdomIdx + 1} / {WISDOM_ENTRIES.length}
            </span>
          </div>

          <div
            className={`my-auto py-2.5 quote-fade ${
              isFading ? 'opacity-0 translate-y-1' : 'opacity-100 translate-y-0'
            }`}
          >
            <p className="text-xs sm:text-[13px] zc-text-primary leading-relaxed font-medium">
              &ldquo;{currentWisdom.text}&rdquo;
            </p>
            <div className="mt-2.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-[11px]">
              <span className="font-semibold zc-text-secondary">
                {currentWisdom.book}
              </span>
              <span className="zc-text-faint">•</span>
              <span className="zc-text-muted">{currentWisdom.author}</span>
            </div>
          </div>

          <div className="pt-2 border-t zc-divider flex items-center justify-between text-[10px] zc-text-muted shrink-0">
            <span>{isAutoRotate ? 'Auto-rotates every 60s' : 'Auto-rotation paused'}</span>
            <button
              onClick={handleRandom}
              className="font-mono hover:zc-text-primary transition-colors flex items-center space-x-1"
            >
              <Shuffle className="w-2.5 h-2.5" />
              <span>Surprise Me</span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
