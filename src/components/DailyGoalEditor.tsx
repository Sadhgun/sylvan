import { useEffect, useState } from 'react';
import { Save, Target } from 'lucide-react';
import { db, type Category, type DailyGoal, type FocusSession } from '../db/schema';
import { formatMinutesToHours, toDateKey } from '../utils/date';

interface DailyGoalEditorProps {
  categories: Category[];
  sessions: FocusSession[];
  goal: DailyGoal | undefined;
}

function ProgressRing({
  percent,
  color,
  size = 56,
}: {
  percent: number;
  color: string;
  size?: number;
}) {
  const stroke = 5;
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const clamped = Math.min(100, Math.max(0, percent));
  const offset = c * (1 - clamped / 100);

  return (
    <div className="relative flex items-center justify-center" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90">
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke="var(--border-subtle)"
          strokeWidth={stroke}
        />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke={color}
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={c}
          strokeDashoffset={offset}
        />
      </svg>
      <span className="absolute text-[11px] font-semibold text-[var(--text-primary)]">
        {Math.round(clamped)}%
      </span>
    </div>
  );
}

export function DailyGoalEditor({ categories, sessions, goal }: DailyGoalEditorProps) {
  const todayKey = toDateKey();
  const [targetMinutes, setTargetMinutes] = useState<number>(goal?.targetMinutes ?? 120);
  const [categoryTargets, setCategoryTargets] = useState<Record<string, number>>(
    goal?.categoryTargets ?? {}
  );
  const [savedNotice, setSavedNotice] = useState(false);

  useEffect(() => {
    if (goal) {
      setTargetMinutes(goal.targetMinutes);
      setCategoryTargets(goal.categoryTargets);
    }
  }, [goal]);

  const topCategories = categories.filter((c) => c.parentId === null && !c.archived);

  // Compute today's completed focus minutes
  const todaySessions = sessions.filter(
    (s) => s.status === 'completed' && toDateKey(s.startTime) === todayKey
  );
  const totalFocusedToday = todaySessions.reduce((acc, s) => acc + s.durationMin, 0);

  // Roll up subcategory minutes into parent category
  const catParentMap = new Map(categories.map((c) => [c.id, c.parentId ?? c.id]));
  const minutesByParent: Record<string, number> = {};
  for (const s of todaySessions) {
    const parentId = catParentMap.get(s.categoryId) ?? s.categoryId;
    minutesByParent[parentId] = (minutesByParent[parentId] ?? 0) + s.durationMin;
  }

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    await db.dailyGoals.put({
      date: todayKey,
      targetMinutes: Math.max(15, targetMinutes),
      categoryTargets,
      updatedAt: Date.now(),
      deletedAt: null,
    });
    setSavedNotice(true);
    setTimeout(() => setSavedNotice(false), 2000);
  };

  const overallPercent = targetMinutes > 0 ? (totalFocusedToday / targetMinutes) * 100 : 0;

  return (
    <form onSubmit={(e) => void handleSave(e)} className="mx-auto flex w-full max-w-3xl flex-col gap-6">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-xl font-semibold text-[var(--text-primary)]">Daily Goals</h2>
          <p className="text-sm text-[var(--text-muted)]">
            Set today&apos;s focus target ({todayKey}) and per-category allocations.
          </p>
        </div>
        <button
          type="submit"
          className="flex items-center gap-2 rounded-xl bg-[#4b6e4f] px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-[#5c8561]"
        >
          <Save className="h-4 w-4" />
          {savedNotice ? 'Saved!' : 'Save Goals'}
        </button>
      </div>

      {/* Overall Daily Target Card */}
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5">
        <div className="flex items-center gap-4">
          <ProgressRing percent={overallPercent} color="#4b6e4f" size={68} />
          <div>
            <div className="flex items-center gap-2 text-sm font-semibold text-[var(--text-primary)]">
              <Target className="h-4 w-4 text-[#739e78]" />
              Overall Daily Target
            </div>
            <div className="mt-0.5 text-xs text-[var(--text-muted)]">
              {formatMinutesToHours(totalFocusedToday)} completed of{' '}
              {formatMinutesToHours(targetMinutes)}
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <input
            type="number"
            min={15}
            max={720}
            step={5}
            value={targetMinutes}
            onChange={(e) => setTargetMinutes(Number(e.target.value) || 0)}
            className="w-24 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-base)] px-3 py-2 text-sm font-medium text-[var(--text-primary)] outline-none focus:border-[#4b6e4f]"
          />
          <span className="text-xs text-[var(--text-muted)]">min / day</span>
        </div>
      </div>

      {/* Per-Category Targets */}
      <div className="flex flex-col gap-3">
        <h3 className="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
          Category Targets
        </h3>
        {topCategories.map((cat) => {
          const catTarget = categoryTargets[cat.id] ?? 0;
          const catDone = minutesByParent[cat.id] ?? 0;
          const pct = catTarget > 0 ? (catDone / catTarget) * 100 : 0;

          return (
            <div
              key={cat.id}
              className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4"
            >
              <div className="flex items-center gap-3.5">
                <ProgressRing percent={pct} color={cat.color} size={50} />
                <div>
                  <div className="flex items-center gap-2">
                    <span
                      className="h-2.5 w-2.5 rounded-full"
                      style={{ backgroundColor: cat.color }}
                    />
                    <span className="font-medium text-[var(--text-primary)]">{cat.name}</span>
                  </div>
                  <div className="text-xs text-[var(--text-muted)]">
                    {formatMinutesToHours(catDone)} focused today
                    {catTarget > 0 ? ` / ${formatMinutesToHours(catTarget)} target` : ''}
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-2">
                <input
                  type="number"
                  min={0}
                  max={600}
                  step={5}
                  value={catTarget}
                  onChange={(e) =>
                    setCategoryTargets((prev) => ({
                      ...prev,
                      [cat.id]: Math.max(0, Number(e.target.value) || 0),
                    }))
                  }
                  className="w-20 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-base)] px-3 py-1.5 text-sm text-[var(--text-primary)] outline-none focus:border-[#4b6e4f]"
                />
                <span className="text-xs text-[var(--text-muted)]">min</span>
              </div>
            </div>
          );
        })}
      </div>
    </form>
  );
}
