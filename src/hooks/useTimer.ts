import { useCallback, useEffect, useRef, useState } from 'react';
import { db, createUuid, type PlantVariant, type SessionStatus } from '../db/schema';
import { playBreakCompleteChime, playFocusCompleteChime, playWitherChime } from '../utils/audio';

export type TimerPhase = 'focus' | 'break';
export type TimerRunState = 'idle' | 'running' | 'paused';
export type GrowthStage = 0 | 1 | 2 | 3; // 0: seed, 1: sprout, 2: sapling, 3: mature

const STRICT_AWAY_LIMIT_MS = 15_000;

export interface UseTimerOptions {
  focusMinutes: number;
  breakMinutes: number;
  strictMode: boolean;
  soundEnabled: boolean;
  plantVariant: PlantVariant;
  selectedCategoryId: string;
  note: string;
  onSessionRecorded?: (status: SessionStatus) => void;
}

export interface UseTimerReturn {
  phase: TimerPhase;
  runState: TimerRunState;
  remainingSeconds: number;
  totalSeconds: number;
  progress: number;
  growthStage: GrowthStage;
  isWithered: boolean;
  strictWarning: string | null;
  dismissStrictWarning: () => void;
  start: () => void;
  pause: () => void;
  resume: () => void;
  skip: () => void;
  abandon: () => Promise<void>;
  reset: () => void;
  switchPhase: (nextPhase: TimerPhase) => void;
}

export function useTimer({
  focusMinutes,
  breakMinutes,
  strictMode,
  soundEnabled,
  plantVariant,
  selectedCategoryId,
  note,
  onSessionRecorded,
}: UseTimerOptions): UseTimerReturn {
  const [phase, setPhase] = useState<TimerPhase>('focus');
  const [runState, setRunState] = useState<TimerRunState>('idle');
  const [remainingSeconds, setRemainingSeconds] = useState<number>(focusMinutes * 60);
  const [isWithered, setIsWithered] = useState(false);
  const [strictWarning, setStrictWarning] = useState<string | null>(null);

  const targetEndTimeRef = useRef<number | null>(null);
  const sessionStartTimeRef = useRef<number | null>(null);
  const hiddenSinceRef = useRef<number | null>(null);
  const pausedRemainingMsRef = useRef<number>(focusMinutes * 60 * 1000);

  const totalSeconds = (phase === 'focus' ? focusMinutes : breakMinutes) * 60;

  // Sync idle duration when settings change
  useEffect(() => {
    if (runState === 'idle') {
      const secs = (phase === 'focus' ? focusMinutes : breakMinutes) * 60;
      setRemainingSeconds(secs);
      pausedRemainingMsRef.current = secs * 1000;
    }
  }, [focusMinutes, breakMinutes, phase, runState]);

  const recordSession = useCallback(
    async (status: SessionStatus, durationMin: number) => {
      if (!selectedCategoryId) return;
      const now = Date.now();
      const startTime = sessionStartTimeRef.current ?? now - durationMin * 60 * 1000;
      await db.sessions.put({
        id: createUuid(),
        categoryId: selectedCategoryId,
        startTime,
        endTime: now,
        durationMin: Math.max(1, Math.round(durationMin)),
        status,
        plantVariant,
        note: note.trim() ? note.trim() : undefined,
        updatedAt: now,
        deletedAt: null,
      });
      onSessionRecorded?.(status);
    },
    [selectedCategoryId, plantVariant, note, onSessionRecorded]
  );

  const triggerWither = useCallback(
    async (reason: string) => {
      targetEndTimeRef.current = null;
      hiddenSinceRef.current = null;
      setRunState('idle');
      setIsWithered(true);
      setStrictWarning(reason);

      const elapsedMs = sessionStartTimeRef.current
        ? Date.now() - sessionStartTimeRef.current
        : 60_000;
      const elapsedMin = Math.max(1, Math.round(elapsedMs / 60_000));

      if (soundEnabled) {
        playWitherChime();
      }
      await recordSession('withered', elapsedMin);
      sessionStartTimeRef.current = null;
      setRemainingSeconds(focusMinutes * 60);
      pausedRemainingMsRef.current = focusMinutes * 60 * 1000;
    },
    [focusMinutes, recordSession, soundEnabled]
  );

  const completePhase = useCallback(async () => {
    targetEndTimeRef.current = null;
    hiddenSinceRef.current = null;
    setRunState('idle');

    if (phase === 'focus') {
      if (soundEnabled) {
        playFocusCompleteChime();
      }
      await recordSession('completed', focusMinutes);
      sessionStartTimeRef.current = null;
      setPhase('break');
      const nextSecs = breakMinutes * 60;
      setRemainingSeconds(nextSecs);
      pausedRemainingMsRef.current = nextSecs * 1000;
    } else {
      if (soundEnabled) {
        playBreakCompleteChime();
      }
      sessionStartTimeRef.current = null;
      setPhase('focus');
      const nextSecs = focusMinutes * 60;
      setRemainingSeconds(nextSecs);
      pausedRemainingMsRef.current = nextSecs * 1000;
    }
  }, [phase, focusMinutes, breakMinutes, recordSession, soundEnabled]);

  // Absolute-time tick loop (drift-free)
  useEffect(() => {
    if (runState !== 'running') return;

    const tick = () => {
      if (targetEndTimeRef.current === null) return;
      const diffMs = targetEndTimeRef.current - Date.now();
      if (diffMs <= 0) {
        setRemainingSeconds(0);
        void completePhase();
        return;
      }
      setRemainingSeconds(Math.ceil(diffMs / 1000));
    };

    tick();
    const id = window.setInterval(tick, 250);
    return () => window.clearInterval(id);
  }, [runState, completePhase]);

  // Strict mode visibility listener
  useEffect(() => {
    if (!strictMode || runState !== 'running' || phase !== 'focus') {
      hiddenSinceRef.current = null;
      return;
    }

    const handleVisibilityChange = () => {
      if (document.visibilityState === 'hidden') {
        hiddenSinceRef.current = Date.now();
      } else if (document.visibilityState === 'visible' && hiddenSinceRef.current !== null) {
        const awayMs = Date.now() - hiddenSinceRef.current;
        hiddenSinceRef.current = null;
        if (awayMs > STRICT_AWAY_LIMIT_MS) {
          void triggerWither(
            `Strict Mode: You left the app for ${Math.round(awayMs / 1000)}s (>15s). Your tree withered into a stump.`
          );
        } else {
          setStrictWarning(
            'Strict Mode active: Stay on Sylvan! Leaving for more than 15 seconds will wither your tree.'
          );
        }
      }
    };

    document.addEventListener('visibilitychange', handleVisibilityChange);
    return () => document.removeEventListener('visibilitychange', handleVisibilityChange);
  }, [strictMode, runState, phase, triggerWither]);

  const start = useCallback(() => {
    setIsWithered(false);
    setStrictWarning(null);
    const durationMs = (phase === 'focus' ? focusMinutes : breakMinutes) * 60 * 1000;
    const now = Date.now();
    sessionStartTimeRef.current = now;
    targetEndTimeRef.current = now + durationMs;
    pausedRemainingMsRef.current = durationMs;
    setRemainingSeconds(Math.ceil(durationMs / 1000));
    setRunState('running');
  }, [phase, focusMinutes, breakMinutes]);

  const pause = useCallback(() => {
    if (runState !== 'running' || targetEndTimeRef.current === null) return;
    const leftMs = Math.max(0, targetEndTimeRef.current - Date.now());
    pausedRemainingMsRef.current = leftMs;
    targetEndTimeRef.current = null;
    setRemainingSeconds(Math.ceil(leftMs / 1000));
    setRunState('paused');
  }, [runState]);

  const resume = useCallback(() => {
    if (runState !== 'paused') return;
    const now = Date.now();
    targetEndTimeRef.current = now + pausedRemainingMsRef.current;
    setRunState('running');
  }, [runState]);

  const skip = useCallback(() => {
    targetEndTimeRef.current = null;
    hiddenSinceRef.current = null;
    sessionStartTimeRef.current = null;
    setRunState('idle');
    setIsWithered(false);
    const nextPhase: TimerPhase = phase === 'focus' ? 'break' : 'focus';
    setPhase(nextPhase);
    const nextSecs = (nextPhase === 'focus' ? focusMinutes : breakMinutes) * 60;
    setRemainingSeconds(nextSecs);
    pausedRemainingMsRef.current = nextSecs * 1000;
  }, [phase, focusMinutes, breakMinutes]);

  const abandon = useCallback(async () => {
    if (phase === 'focus' && (runState === 'running' || runState === 'paused')) {
      if (strictMode) {
        await triggerWither('Session abandoned in Strict Mode. A withered stump was planted.');
      } else {
        targetEndTimeRef.current = null;
        sessionStartTimeRef.current = null;
        setRunState('idle');
        setRemainingSeconds(focusMinutes * 60);
        pausedRemainingMsRef.current = focusMinutes * 60 * 1000;
      }
    } else {
      skip();
    }
  }, [phase, runState, strictMode, triggerWither, focusMinutes, skip]);

  const reset = useCallback(() => {
    targetEndTimeRef.current = null;
    hiddenSinceRef.current = null;
    sessionStartTimeRef.current = null;
    setRunState('idle');
    setIsWithered(false);
    setStrictWarning(null);
    const secs = (phase === 'focus' ? focusMinutes : breakMinutes) * 60;
    setRemainingSeconds(secs);
    pausedRemainingMsRef.current = secs * 1000;
  }, [phase, focusMinutes, breakMinutes]);

  const switchPhase = useCallback(
    (nextPhase: TimerPhase) => {
      if (runState !== 'idle') return;
      setIsWithered(false);
      setPhase(nextPhase);
      const secs = (nextPhase === 'focus' ? focusMinutes : breakMinutes) * 60;
      setRemainingSeconds(secs);
      pausedRemainingMsRef.current = secs * 1000;
    },
    [runState, focusMinutes, breakMinutes]
  );

  const progress =
    totalSeconds > 0 ? Math.min(1, Math.max(0, 1 - remainingSeconds / totalSeconds)) : 0;

  let growthStage: GrowthStage = 0;
  if (progress >= 0.75) growthStage = 3;
  else if (progress >= 0.45) growthStage = 2;
  else if (progress >= 0.15) growthStage = 1;

  return {
    phase,
    runState,
    remainingSeconds,
    totalSeconds,
    progress,
    growthStage,
    isWithered,
    strictWarning,
    dismissStrictWarning: () => setStrictWarning(null),
    start,
    pause,
    resume,
    skip,
    abandon,
    reset,
    switchPhase,
  };
}
