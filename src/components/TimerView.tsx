import { useState } from 'react';
import {
  AlertTriangle,
  Flame,
  Pause,
  Play,
  RotateCcw,
  Shield,
  ShieldOff,
  SkipForward,
  Trees,
  X,
} from 'lucide-react';
import { db, type AppSettings, type Category, type PlantVariant } from '../db/schema';
import { useTimer } from '../hooks/useTimer';
import { formatCountdown } from '../utils/date';
import { ProceduralPlant } from './ProceduralPlant';

interface TimerViewProps {
  settings: AppSettings;
  categories: Category[];
  selectedCategoryId: string;
  onSelectCategory: (id: string) => void;
}

const STAGE_LABELS = ['Seed', 'Sprout', 'Sapling', 'Mature Tree'] as const;
const FOCUS_PRESETS = [25, 50];
const BREAK_PRESETS = [5, 10];
const PLANT_VARIANTS: { id: PlantVariant; label: string }[] = [
  { id: 'pine', label: 'Pine' },
  { id: 'oak', label: 'Oak' },
  { id: 'cedar', label: 'Cedar' },
];

export function TimerView({
  settings,
  categories,
  selectedCategoryId,
  onSelectCategory,
}: TimerViewProps) {
  const [note, setNote] = useState('');
  const [customFocus, setCustomFocus] = useState(String(settings.focusMinutes));
  const [customBreak, setCustomBreak] = useState(String(settings.breakMinutes));
  const [lastCompletedMsg, setLastCompletedMsg] = useState<string | null>(null);

  const timer = useTimer({
    focusMinutes: settings.focusMinutes,
    breakMinutes: settings.breakMinutes,
    strictMode: settings.strictMode,
    soundEnabled: settings.soundEnabled,
    plantVariant: settings.plantVariant,
    selectedCategoryId,
    note,
    onSessionRecorded: (status) => {
      if (status === 'completed') {
        setLastCompletedMsg('Session complete! A new tree was added to your forest.');
        setNote('');
      } else {
        setLastCompletedMsg('Session withered. A stump was recorded.');
      }
    },
  });

  const updateSettings = async (patch: Partial<AppSettings>) => {
    await db.settings.update('singleton', { ...patch, updatedAt: Date.now() });
  };

  const handleFocusPreset = async (mins: number) => {
    if (timer.runState !== 'idle') return;
    const clamped = Math.min(180, Math.max(1, mins));
    setCustomFocus(String(clamped));
    await updateSettings({ focusMinutes: clamped });
  };

  const handleBreakPreset = async (mins: number) => {
    if (timer.runState !== 'idle') return;
    const clamped = Math.min(60, Math.max(1, mins));
    setCustomBreak(String(clamped));
    await updateSettings({ breakMinutes: clamped });
  };

  const activeCategories = categories.filter((c) => !c.archived);
  const topLevelCategories = activeCategories.filter((c) => c.parentId === null);

  const radius = 128;
  const circumference = 2 * Math.PI * radius;
  const strokeDashoffset = circumference * (1 - timer.progress);

  const statusText = timer.isWithered
    ? 'Withered Stump'
    : timer.phase === 'break'
      ? 'Rest & Breathe'
      : timer.runState === 'idle'
        ? 'Ready to Plant'
        : STAGE_LABELS[timer.growthStage];

  return (
    <div className="mx-auto flex w-full max-w-2xl flex-col items-center gap-6">
      {/* Strict Mode Warning / Completion Banner */}
      {timer.strictWarning && (
        <div className="flex w-full items-start justify-between gap-3 rounded-xl border border-[#c96258]/40 bg-[#c96258]/10 px-4 py-3 text-sm text-[#e8a69f]">
          <div className="flex items-start gap-2.5">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-[#c96258]" />
            <span>{timer.strictWarning}</span>
          </div>
          <button
            onClick={timer.dismissStrictWarning}
            className="rounded p-0.5 hover:bg-white/10"
            aria-label="Dismiss warning"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {lastCompletedMsg && !timer.strictWarning && (
        <div className="flex w-full items-center justify-between gap-3 rounded-xl border border-[#4b6e4f]/40 bg-[#4b6e4f]/15 px-4 py-2.5 text-sm text-[var(--text-primary)]">
          <div className="flex items-center gap-2">
            <Trees className="h-4 w-4 text-[#739e78]" />
            <span>{lastCompletedMsg}</span>
          </div>
          <button
            onClick={() => setLastCompletedMsg(null)}
            className="rounded p-0.5 hover:bg-white/10"
            aria-label="Dismiss notice"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {/* Phase Switcher */}
      <div className="flex items-center gap-2 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-1">
        <button
          onClick={() => timer.switchPhase('focus')}
          disabled={timer.runState !== 'idle'}
          className={`rounded-full px-4 py-1.5 text-xs font-semibold tracking-wide transition ${
            timer.phase === 'focus'
              ? 'bg-[#4b6e4f] text-white shadow-sm'
              : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)] disabled:opacity-50'
          }`}
        >
          Focus ({settings.focusMinutes}m)
        </button>
        <button
          onClick={() => timer.switchPhase('break')}
          disabled={timer.runState !== 'idle'}
          className={`rounded-full px-4 py-1.5 text-xs font-semibold tracking-wide transition ${
            timer.phase === 'break'
              ? 'bg-[#c5a059] text-[#161614] shadow-sm'
              : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)] disabled:opacity-50'
          }`}
        >
          Break ({settings.breakMinutes}m)
        </button>
      </div>

      {/* Central Circular Ring + Procedural Tree */}
      <div className="relative flex items-center justify-center">
        <svg className="h-[296px] w-[296px] -rotate-90" viewBox="0 0 296 296">
          <circle
            cx="148"
            cy="148"
            r={radius}
            fill="none"
            stroke="var(--border-subtle)"
            strokeWidth="10"
          />
          <circle
            cx="148"
            cy="148"
            r={radius}
            fill="none"
            stroke={
              timer.isWithered
                ? '#c96258'
                : timer.phase === 'focus'
                  ? '#4b6e4f'
                  : '#c5a059'
            }
            strokeWidth="10"
            strokeLinecap="round"
            strokeDasharray={circumference}
            strokeDashoffset={strokeDashoffset}
            className="transition-[stroke-dashoffset] duration-300 ease-linear"
          />
        </svg>

        <div className="absolute inset-0 flex flex-col items-center justify-center">
          <ProceduralPlant
            variant={settings.plantVariant}
            stage={timer.growthStage}
            withered={timer.isWithered}
            size={136}
          />
          <div className="mt-1 font-mono text-4xl font-semibold tracking-tight text-[var(--text-primary)]">
            {formatCountdown(timer.remainingSeconds)}
          </div>
          <div className="mt-1 text-xs font-medium uppercase tracking-widest text-[var(--text-muted)]">
            {statusText}
          </div>
        </div>
      </div>

      {/* Controls */}
      <div className="flex flex-wrap items-center justify-center gap-3">
        {timer.runState === 'idle' && (
          <button
            onClick={timer.start}
            disabled={!selectedCategoryId}
            className="flex items-center gap-2 rounded-xl bg-[#4b6e4f] px-6 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-[#5c8561] disabled:cursor-not-allowed disabled:opacity-50"
          >
            <Play className="h-4 w-4 fill-current" />
            Start {timer.phase === 'focus' ? 'Focus' : 'Break'}
          </button>
        )}

        {timer.runState === 'running' && (
          <button
            onClick={timer.pause}
            className="flex items-center gap-2 rounded-xl bg-[#c5a059] px-6 py-3 text-sm font-semibold text-[#161614] shadow-sm transition hover:opacity-90"
          >
            <Pause className="h-4 w-4 fill-current" />
            Pause
          </button>
        )}

        {timer.runState === 'paused' && (
          <button
            onClick={timer.resume}
            className="flex items-center gap-2 rounded-xl bg-[#4b6e4f] px-6 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-[#5c8561]"
          >
            <Play className="h-4 w-4 fill-current" />
            Resume
          </button>
        )}

        {timer.runState !== 'idle' && (
          <>
            <button
              onClick={timer.skip}
              className="flex items-center gap-1.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-4 py-3 text-sm font-medium text-[var(--text-secondary)] transition hover:text-[var(--text-primary)]"
              title="Skip to next phase"
            >
              <SkipForward className="h-4 w-4" />
              Skip
            </button>
            <button
              onClick={() => void timer.abandon()}
              className="flex items-center gap-1.5 rounded-xl border border-[#c96258]/40 bg-[#c96258]/10 px-4 py-3 text-sm font-medium text-[#c96258] transition hover:bg-[#c96258]/20"
            >
              <Flame className="h-4 w-4" />
              {settings.strictMode && timer.phase === 'focus' ? 'Give Up' : 'Abandon'}
            </button>
          </>
        )}

        {timer.runState === 'idle' && timer.isWithered && (
          <button
            onClick={timer.reset}
            className="flex items-center gap-1.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-4 py-3 text-sm font-medium text-[var(--text-secondary)] transition hover:text-[var(--text-primary)]"
          >
            <RotateCcw className="h-4 w-4" />
            Clear Stump
          </button>
        )}
      </div>

      {/* Session Configuration Card */}
      <div className="grid w-full gap-4 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 sm:grid-cols-2">
        {/* Category Selector */}
        <div className="flex flex-col gap-1.5">
          <label className="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
            Work Category
          </label>
          <select
            value={selectedCategoryId}
            onChange={(e) => onSelectCategory(e.target.value)}
            disabled={timer.runState !== 'idle'}
            className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-base)] px-3 py-2.5 text-sm text-[var(--text-primary)] outline-none focus:border-[#4b6e4f] disabled:opacity-60"
          >
            {topLevelCategories.map((parent) => {
              const children = activeCategories.filter((c) => c.parentId === parent.id);
              if (children.length === 0) {
                return (
                  <option key={parent.id} value={parent.id}>
                    {parent.name}
                  </option>
                );
              }
              return (
                <optgroup key={parent.id} label={parent.name}>
                  <option value={parent.id}>{parent.name} (General)</option>
                  {children.map((child) => (
                    <option key={child.id} value={child.id}>
                      ↳ {child.name}
                    </option>
                  ))}
                </optgroup>
              );
            })}
          </select>
        </div>

        {/* Plant Species Selector */}
        <div className="flex flex-col gap-1.5">
          <label className="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
            Tree Species
          </label>
          <div className="grid grid-cols-3 gap-2">
            {PLANT_VARIANTS.map((v) => (
              <button
                key={v.id}
                onClick={() => void updateSettings({ plantVariant: v.id })}
                disabled={timer.runState !== 'idle'}
                className={`rounded-xl border py-2 text-xs font-medium transition ${
                  settings.plantVariant === v.id
                    ? 'border-[#4b6e4f] bg-[#4b6e4f]/20 text-[var(--text-primary)]'
                    : 'border-[var(--border-subtle)] bg-[var(--bg-base)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                } disabled:opacity-60`}
              >
                {v.label}
              </button>
            ))}
          </div>
        </div>

        {/* Focus & Break Durations */}
        <div className="flex flex-col gap-1.5">
          <label className="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
            Focus Duration (min)
          </label>
          <div className="flex items-center gap-2">
            {FOCUS_PRESETS.map((m) => (
              <button
                key={m}
                onClick={() => void handleFocusPreset(m)}
                disabled={timer.runState !== 'idle'}
                className={`rounded-lg border px-3 py-1.5 text-xs font-medium transition ${
                  settings.focusMinutes === m
                    ? 'border-[#4b6e4f] bg-[#4b6e4f]/20 text-[var(--text-primary)]'
                    : 'border-[var(--border-subtle)] bg-[var(--bg-base)] text-[var(--text-secondary)]'
                } disabled:opacity-60`}
              >
                {m}m
              </button>
            ))}
            <input
              type="number"
              min={1}
              max={180}
              value={customFocus}
              disabled={timer.runState !== 'idle'}
              onChange={(e) => setCustomFocus(e.target.value)}
              onBlur={() => {
                const parsed = parseInt(customFocus, 10);
                if (!Number.isNaN(parsed)) void handleFocusPreset(parsed);
              }}
              className="w-16 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-base)] px-2.5 py-1.5 text-xs text-[var(--text-primary)] outline-none focus:border-[#4b6e4f] disabled:opacity-60"
              aria-label="Custom focus minutes"
            />
          </div>
        </div>

        <div className="flex flex-col gap-1.5">
          <label className="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
            Break Duration (min)
          </label>
          <div className="flex items-center gap-2">
            {BREAK_PRESETS.map((m) => (
              <button
                key={m}
                onClick={() => void handleBreakPreset(m)}
                disabled={timer.runState !== 'idle'}
                className={`rounded-lg border px-3 py-1.5 text-xs font-medium transition ${
                  settings.breakMinutes === m
                    ? 'border-[#c5a059] bg-[#c5a059]/20 text-[var(--text-primary)]'
                    : 'border-[var(--border-subtle)] bg-[var(--bg-base)] text-[var(--text-secondary)]'
                } disabled:opacity-60`}
              >
                {m}m
              </button>
            ))}
            <input
              type="number"
              min={1}
              max={60}
              value={customBreak}
              disabled={timer.runState !== 'idle'}
              onChange={(e) => setCustomBreak(e.target.value)}
              onBlur={() => {
                const parsed = parseInt(customBreak, 10);
                if (!Number.isNaN(parsed)) void handleBreakPreset(parsed);
              }}
              className="w-16 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-base)] px-2.5 py-1.5 text-xs text-[var(--text-primary)] outline-none focus:border-[#c5a059] disabled:opacity-60"
              aria-label="Custom break minutes"
            />
          </div>
        </div>

        {/* Session Note */}
        <div className="flex flex-col gap-1.5 sm:col-span-2">
          <label className="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
            Session Intention / Note
          </label>
          <input
            type="text"
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="What are you focusing on this session?"
            className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-base)] px-3.5 py-2.5 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] outline-none focus:border-[#4b6e4f]"
          />
        </div>

        {/* Strict Mode Toggle */}
        <div className="flex items-center justify-between rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-base)] px-4 py-3 sm:col-span-2">
          <div className="flex items-center gap-3">
            {settings.strictMode ? (
              <Shield className="h-5 w-5 text-[#4b6e4f]" />
            ) : (
              <ShieldOff className="h-5 w-5 text-[var(--text-muted)]" />
            )}
            <div>
              <div className="text-sm font-medium text-[var(--text-primary)]">Strict Mode</div>
              <div className="text-xs text-[var(--text-muted)]">
                Leaving the app for &gt;15s or giving up withers your tree into a stump
              </div>
            </div>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={settings.strictMode}
            onClick={() => void updateSettings({ strictMode: !settings.strictMode })}
            className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full transition-colors ${
              settings.strictMode ? 'bg-[#4b6e4f]' : 'bg-[var(--border-subtle)]'
            }`}
          >
            <span
              className={`inline-block h-5 w-5 translate-y-0.5 rounded-full bg-white transition-transform ${
                settings.strictMode ? 'translate-x-5.5' : 'translate-x-0.5'
              }`}
            />
          </button>
        </div>
      </div>
    </div>
  );
}
