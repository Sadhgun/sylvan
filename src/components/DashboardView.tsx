import { useEffect, useMemo, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Calendar, CheckCircle2, Flame, Save, Trees } from 'lucide-react';
import {
  db,
  type Category,
  type DailyGoal,
  type DailyReflection,
  type FocusSession,
} from '../db/schema';
import {
  formatMinutesToHours,
  formatShortDate,
  formatTimeOfDay,
  formatWeekday,
  getPastDateKeys,
  toDateKey,
} from '../utils/date';
import { ProceduralPlant } from './ProceduralPlant';

type LookbackTab = 'daily' | 'weekly' | 'monthly';

interface DashboardViewProps {
  categories: Category[];
  sessions: FocusSession[];
  goals: DailyGoal[];
  reflections: DailyReflection[];
}

export function DashboardView({
  categories,
  sessions,
  goals,
  reflections,
}: DashboardViewProps) {
  const [tab, setTab] = useState<LookbackTab>('daily');
  const todayKey = toDateKey();

  const categoryMap = useMemo(() => new Map(categories.map((c) => [c.id, c])), [categories]);
  const goalMap = useMemo(() => new Map(goals.map((g) => [g.date, g])), [goals]);
  const reflectionMap = useMemo(() => new Map(reflections.map((r) => [r.date, r])), [reflections]);

  const todayReflection = reflectionMap.get(todayKey);
  const [wentWell, setWentWell] = useState(todayReflection?.wentWell ?? '');
  const [blocker, setBlocker] = useState(todayReflection?.blocker ?? '');
  const [reflectionSaved, setReflectionSaved] = useState(false);

  useEffect(() => {
    setWentWell(todayReflection?.wentWell ?? '');
    setBlocker(todayReflection?.blocker ?? '');
  }, [todayReflection?.wentWell, todayReflection?.blocker]);

  const saveReflection = async (e: React.FormEvent) => {
    e.preventDefault();
    await db.dailyReflections.put({
      date: todayKey,
      wentWell: wentWell.trim(),
      blocker: blocker.trim(),
      updatedAt: Date.now(),
      deletedAt: null,
    });
    setReflectionSaved(true);
    setTimeout(() => setReflectionSaved(false), 2000);
  };

  // --- Daily Calculations ---
  const todaySessions = useMemo(
    () =>
      sessions
        .filter((s) => toDateKey(s.startTime) === todayKey)
        .sort((a, b) => b.startTime - a.startTime),
    [sessions, todayKey]
  );

  const todayCompletedMin = todaySessions
    .filter((s) => s.status === 'completed')
    .reduce((acc, s) => acc + s.durationMin, 0);

  const todayGoalTarget = goalMap.get(todayKey)?.targetMinutes ?? 120;
  const todayGoalRate = todayGoalTarget > 0 ? Math.min(100, Math.round((todayCompletedMin / todayGoalTarget) * 100)) : 0;

  const todayCategoryBreakdown = useMemo(() => {
    const counts = new Map<string, number>();
    for (const s of todaySessions) {
      if (s.status !== 'completed') continue;
      counts.set(s.categoryId, (counts.get(s.categoryId) ?? 0) + s.durationMin);
    }
    return Array.from(counts.entries())
      .map(([catId, minutes]) => ({
        category: categoryMap.get(catId),
        catId,
        minutes,
      }))
      .sort((a, b) => b.minutes - a.minutes);
  }, [todaySessions, categoryMap]);

  // --- Weekly Calculations (Past 7 Days) ---
  const past7Keys = useMemo(() => getPastDateKeys(7), []);
  const topCategories = useMemo(
    () => categories.filter((c) => c.parentId === null && !c.archived),
    [categories]
  );

  const weeklyChartData = useMemo(() => {
    return past7Keys.map((dateKey) => {
      const row: Record<string, string | number> = {
        date: formatWeekday(dateKey),
        dateKey,
      };
      for (const tc of topCategories) {
        row[tc.id] = 0;
      }
      for (const s of sessions) {
        if (s.status !== 'completed' || toDateKey(s.startTime) !== dateKey) continue;
        const cat = categoryMap.get(s.categoryId);
        const parentId = cat?.parentId ?? s.categoryId;
        row[parentId] = (Number(row[parentId]) || 0) + s.durationMin;
      }
      return row;
    });
  }, [past7Keys, topCategories, sessions, categoryMap]);

  const weeklyTotalMin = useMemo(
    () =>
      sessions
        .filter((s) => s.status === 'completed' && past7Keys.includes(toDateKey(s.startTime)))
        .reduce((acc, s) => acc + s.durationMin, 0),
    [sessions, past7Keys]
  );

  const dailyStreak = useMemo(() => {
    const activeDates = new Set(
      sessions.filter((s) => s.status === 'completed').map((s) => toDateKey(s.startTime))
    );
    let streak = 0;
    const cursor = new Date();
    // If no session today yet, start checking from yesterday
    if (!activeDates.has(toDateKey(cursor))) {
      cursor.setDate(cursor.getDate() - 1);
    }
    while (activeDates.has(toDateKey(cursor))) {
      streak++;
      cursor.setDate(cursor.getDate() - 1);
    }
    return streak;
  }, [sessions]);

  const weeklyGoalHitRate = useMemo(() => {
    let hits = 0;
    for (const dateKey of past7Keys) {
      const target = goalMap.get(dateKey)?.targetMinutes ?? 120;
      const done = sessions
        .filter((s) => s.status === 'completed' && toDateKey(s.startTime) === dateKey)
        .reduce((acc, s) => acc + s.durationMin, 0);
      if (done >= target && target > 0) hits++;
    }
    return Math.round((hits / past7Keys.length) * 100);
  }, [past7Keys, goalMap, sessions]);

  // --- Monthly Calculations (Past 30 Days) ---
  const past30Keys = useMemo(() => getPastDateKeys(30), []);

  const monthlyMinutesByDay = useMemo(() => {
    const map = new Map<string, number>();
    for (const s of sessions) {
      if (s.status !== 'completed') continue;
      const k = toDateKey(s.startTime);
      map.set(k, (map.get(k) ?? 0) + s.durationMin);
    }
    return map;
  }, [sessions]);

  const monthlySessions = useMemo(
    () =>
      sessions
        .filter((s) => past30Keys.includes(toDateKey(s.startTime)))
        .sort((a, b) => b.startTime - a.startTime),
    [sessions, past30Keys]
  );

  const monthlyLeaderboard = useMemo(() => {
    const counts = new Map<string, number>();
    for (const s of monthlySessions) {
      if (s.status !== 'completed') continue;
      counts.set(s.categoryId, (counts.get(s.categoryId) ?? 0) + s.durationMin);
    }
    return Array.from(counts.entries())
      .map(([id, minutes]) => ({
        category: categoryMap.get(id),
        id,
        minutes,
      }))
      .sort((a, b) => b.minutes - a.minutes)
      .slice(0, 5);
  }, [monthlySessions, categoryMap]);

  const treesPlantedCount = monthlySessions.filter((s) => s.status === 'completed').length;
  const stumpsCount = monthlySessions.filter((s) => s.status === 'withered').length;

  return (
    <div className="mx-auto flex w-full max-w-4xl flex-col gap-6">
      {/* Header & Tabs */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-semibold text-[var(--text-primary)]">Forest & Lookbacks</h2>
          <p className="text-sm text-[var(--text-muted)]">
            Track your focus rhythm, daily reflections, and growing forest.
          </p>
        </div>

        <div className="flex items-center gap-1 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-1">
          {(['daily', 'weekly', 'monthly'] as const).map((t) => (
            <button
              key={t}
              onClick={() => setTab(t)}
              className={`rounded-lg px-3.5 py-1.5 text-xs font-semibold capitalize transition ${
                tab === t
                  ? 'bg-[#4b6e4f] text-white'
                  : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
              }`}
            >
              {t}
            </button>
          ))}
        </div>
      </div>

      {/* DAILY TAB */}
      {tab === 'daily' && (
        <div className="grid gap-6 lg:grid-cols-5">
          {/* Left 3 cols: Stats + Timeline */}
          <div className="flex flex-col gap-4 lg:col-span-3">
            <div className="grid grid-cols-2 gap-3">
              <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4">
                <div className="text-xs text-[var(--text-muted)]">Focused Today</div>
                <div className="mt-1 text-2xl font-semibold text-[var(--text-primary)]">
                  {formatMinutesToHours(todayCompletedMin)}
                </div>
              </div>
              <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4">
                <div className="text-xs text-[var(--text-muted)]">Goal Completion</div>
                <div className="mt-1 text-2xl font-semibold text-[#739e78]">{todayGoalRate}%</div>
              </div>
            </div>

            {/* Category Breakdown */}
            <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4">
              <h3 className="mb-3 text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                Category Breakdown
              </h3>
              {todayCategoryBreakdown.length === 0 ? (
                <p className="text-sm text-[var(--text-muted)]">No completed sessions today yet.</p>
              ) : (
                <div className="flex flex-col gap-2.5">
                  {todayCategoryBreakdown.map(({ category, catId, minutes }) => {
                    const pct = todayCompletedMin > 0 ? (minutes / todayCompletedMin) * 100 : 0;
                    return (
                      <div key={catId} className="flex flex-col gap-1">
                        <div className="flex justify-between text-xs">
                          <span className="font-medium text-[var(--text-primary)]">
                            {category?.name ?? 'Uncategorized'}
                          </span>
                          <span className="text-[var(--text-secondary)]">
                            {formatMinutesToHours(minutes)}
                          </span>
                        </div>
                        <div className="h-2 w-full overflow-hidden rounded-full bg-[var(--bg-base)]">
                          <div
                            className="h-full rounded-full"
                            style={{
                              width: `${pct}%`,
                              backgroundColor: category?.color ?? '#4b6e4f',
                            }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Session Timeline */}
            <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4">
              <h3 className="mb-3 text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                Today&apos;s Timeline
              </h3>
              {todaySessions.length === 0 ? (
                <p className="text-sm text-[var(--text-muted)]">
                  Start a Pomodoro session to plant your first tree today.
                </p>
              ) : (
                <div className="flex flex-col gap-2.5">
                  {todaySessions.map((s) => {
                    const cat = categoryMap.get(s.categoryId);
                    return (
                      <div
                        key={s.id}
                        className="flex items-center justify-between gap-3 rounded-xl bg-[var(--bg-base)] px-3.5 py-2.5"
                      >
                        <div className="flex items-center gap-3">
                          <ProceduralPlant
                            variant={s.plantVariant}
                            stage={3}
                            withered={s.status === 'withered'}
                            size={34}
                          />
                          <div>
                            <div className="flex items-center gap-2 text-sm font-medium text-[var(--text-primary)]">
                              <span>{cat?.name ?? 'Uncategorized'}</span>
                              {s.status === 'withered' && (
                                <span className="rounded bg-[#c96258]/15 px-1.5 py-0.5 text-[10px] font-semibold uppercase text-[#c96258]">
                                  Withered
                                </span>
                              )}
                            </div>
                            <div className="text-xs text-[var(--text-muted)]">
                              {formatTimeOfDay(s.startTime)} · {s.durationMin}m
                              {s.note ? ` · "${s.note}"` : ''}
                            </div>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>

          {/* Right 2 cols: Daily Reflection */}
          <form
            onSubmit={(e) => void saveReflection(e)}
            className="flex h-fit flex-col gap-4 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 lg:col-span-2"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold text-[var(--text-primary)]">Daily Reflection</h3>
              <span className="text-xs text-[var(--text-muted)]">{todayKey}</span>
            </div>

            <div className="flex flex-col gap-1.5">
              <label className="text-xs font-medium text-[var(--text-secondary)]">
                What went well today?
              </label>
              <textarea
                rows={4}
                value={wentWell}
                onChange={(e) => setWentWell(e.target.value)}
                placeholder="Wins, smooth flow states, breakthroughs..."
                className="resize-none rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-base)] p-3 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] outline-none focus:border-[#4b6e4f]"
              />
            </div>

            <div className="flex flex-col gap-1.5">
              <label className="text-xs font-medium text-[var(--text-secondary)]">
                Blockers / Friction
              </label>
              <textarea
                rows={3}
                value={blocker}
                onChange={(e) => setBlocker(e.target.value)}
                placeholder="Distractions, energy dips, unclear scope..."
                className="resize-none rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-base)] p-3 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] outline-none focus:border-[#c5a059]"
              />
            </div>

            <button
              type="submit"
              className="flex items-center justify-center gap-2 rounded-xl bg-[#4b6e4f] py-2.5 text-sm font-semibold text-white transition hover:bg-[#5c8561]"
            >
              <Save className="h-4 w-4" />
              {reflectionSaved ? 'Reflection Saved' : 'Save Reflection'}
            </button>
          </form>
        </div>
      )}

      {/* WEEKLY TAB */}
      {tab === 'weekly' && (
        <div className="flex flex-col gap-6">
          <div className="grid gap-3 sm:grid-cols-3">
            <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4">
              <div className="flex items-center gap-2 text-xs text-[var(--text-muted)]">
                <Calendar className="h-4 w-4 text-[#739e78]" />
                7-Day Focus Total
              </div>
              <div className="mt-1 text-2xl font-semibold text-[var(--text-primary)]">
                {formatMinutesToHours(weeklyTotalMin)}
              </div>
            </div>

            <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4">
              <div className="flex items-center gap-2 text-xs text-[var(--text-muted)]">
                <Flame className="h-4 w-4 text-[#c5a059]" />
                Current Daily Streak
              </div>
              <div className="mt-1 text-2xl font-semibold text-[var(--text-primary)]">
                {dailyStreak} {dailyStreak === 1 ? 'day' : 'days'}
              </div>
            </div>

            <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4">
              <div className="flex items-center gap-2 text-xs text-[var(--text-muted)]">
                <CheckCircle2 className="h-4 w-4 text-[#739e78]" />
                Weekly Goal Hit Rate
              </div>
              <div className="mt-1 text-2xl font-semibold text-[var(--text-primary)]">
                {weeklyGoalHitRate}%
              </div>
            </div>
          </div>

          {/* Stacked Bar Chart */}
          <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5">
            <h3 className="mb-4 text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
              Minutes per Category (Past 7 Days)
            </h3>
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={weeklyChartData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="var(--border-subtle)" vertical={false} />
                  <XAxis dataKey="date" stroke="var(--text-muted)" fontSize={12} />
                  <YAxis stroke="var(--text-muted)" fontSize={12} unit="m" />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: 'var(--bg-elevated)',
                      borderColor: 'var(--border-subtle)',
                      borderRadius: '12px',
                      color: 'var(--text-primary)',
                    }}
                  />
                  {topCategories.map((cat) => (
                    <Bar
                      key={cat.id}
                      dataKey={cat.id}
                      name={cat.name}
                      stackId="a"
                      fill={cat.color}
                      radius={[3, 3, 0, 0]}
                    />
                  ))}
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* Weekly Reflection Summaries */}
          <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5">
            <h3 className="mb-3 text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
              Recent Reflections
            </h3>
            <div className="flex flex-col gap-3">
              {past7Keys
                .slice()
                .reverse()
                .map((k) => {
                  const ref = reflectionMap.get(k);
                  if (!ref || (!ref.wentWell && !ref.blocker)) return null;
                  return (
                    <div key={k} className="rounded-xl bg-[var(--bg-base)] p-3.5 text-sm">
                      <div className="mb-1 text-xs font-semibold text-[#c5a059]">
                        {formatShortDate(k)}
                      </div>
                      {ref.wentWell && (
                        <p className="text-[var(--text-primary)]">
                          <span className="font-medium text-[#739e78]">Went well:</span> {ref.wentWell}
                        </p>
                      )}
                      {ref.blocker && (
                        <p className="mt-1 text-[var(--text-secondary)]">
                          <span className="font-medium text-[#c96258]">Blockers:</span> {ref.blocker}
                        </p>
                      )}
                    </div>
                  );
                })}
              {past7Keys.every((k) => {
                const r = reflectionMap.get(k);
                return !r || (!r.wentWell && !r.blocker);
              }) && (
                <p className="text-sm text-[var(--text-muted)]">
                  No reflections recorded in the past 7 days.
                </p>
              )}
            </div>
          </div>
        </div>
      )}

      {/* MONTHLY TAB */}
      {tab === 'monthly' && (
        <div className="flex flex-col gap-6">
          {/* Activity Contribution Grid */}
          <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5">
            <div className="mb-4 flex items-center justify-between">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                30-Day Activity Grid
              </h3>
              <div className="flex items-center gap-1.5 text-[11px] text-[var(--text-muted)]">
                <span>Less</span>
                <span className="h-3 w-3 rounded-sm bg-[var(--bg-base)] border border-[var(--border-subtle)]" />
                <span className="h-3 w-3 rounded-sm bg-[#4b6e4f]/40" />
                <span className="h-3 w-3 rounded-sm bg-[#4b6e4f]/70" />
                <span className="h-3 w-3 rounded-sm bg-[#4b6e4f]" />
                <span>More</span>
              </div>
            </div>

            <div className="grid grid-cols-10 gap-2 sm:grid-cols-15">
              {past30Keys.map((k) => {
                const mins = monthlyMinutesByDay.get(k) ?? 0;
                let bg = 'bg-[var(--bg-base)] border border-[var(--border-subtle)]';
                if (mins >= 120) bg = 'bg-[#4b6e4f]';
                else if (mins >= 50) bg = 'bg-[#4b6e4f]/70';
                else if (mins > 0) bg = 'bg-[#4b6e4f]/40';

                return (
                  <div
                    key={k}
                    title={`${formatShortDate(k)}: ${mins}m`}
                    className={`aspect-square rounded-md ${bg} transition hover:scale-105`}
                  />
                );
              })}
            </div>
          </div>

          <div className="grid gap-6 md:grid-cols-2">
            {/* Top Categories Leaderboard */}
            <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5">
              <h3 className="mb-3 text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                Top Categories (30 Days)
              </h3>
              {monthlyLeaderboard.length === 0 ? (
                <p className="text-sm text-[var(--text-muted)]">No completed sessions this month.</p>
              ) : (
                <div className="flex flex-col gap-2.5">
                  {monthlyLeaderboard.map((item, idx) => (
                    <div
                      key={item.id}
                      className="flex items-center justify-between rounded-xl bg-[var(--bg-base)] px-3.5 py-2.5 text-sm"
                    >
                      <div className="flex items-center gap-2.5">
                        <span className="w-4 text-xs font-bold text-[#c5a059]">#{idx + 1}</span>
                        <span
                          className="h-2.5 w-2.5 rounded-full"
                          style={{ backgroundColor: item.category?.color ?? '#4b6e4f' }}
                        />
                        <span className="font-medium text-[var(--text-primary)]">
                          {item.category?.name ?? 'Uncategorized'}
                        </span>
                      </div>
                      <span className="text-xs font-semibold text-[var(--text-secondary)]">
                        {formatMinutesToHours(item.minutes)}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Monthly Forest Grid */}
            <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5">
              <div className="mb-3 flex items-center justify-between">
                <h3 className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                  <Trees className="h-4 w-4 text-[#739e78]" />
                  Monthly Forest
                </h3>
                <span className="text-xs text-[var(--text-secondary)]">
                  {treesPlantedCount} trees · {stumpsCount} stumps
                </span>
              </div>

              {monthlySessions.length === 0 ? (
                <p className="text-sm text-[var(--text-muted)]">
                  Your monthly forest is waiting for its first seed.
                </p>
              ) : (
                <div className="grid grid-cols-5 gap-2 sm:grid-cols-6">
                  {monthlySessions.slice(0, 30).map((s) => (
                    <div
                      key={s.id}
                      title={`${formatShortDate(toDateKey(s.startTime))} · ${s.durationMin}m (${s.status})`}
                      className="flex items-center justify-center rounded-xl bg-[var(--bg-base)] p-1.5"
                    >
                      <ProceduralPlant
                        variant={s.plantVariant}
                        stage={3}
                        withered={s.status === 'withered'}
                        size={40}
                      />
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
