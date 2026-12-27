import { useEffect, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import {
  BarChart3,
  FolderTree,
  Moon,
  Settings,
  Sun,
  Target,
  Timer,
  WifiOff,
} from 'lucide-react';
import { db } from './db/schema';
import { DEFAULT_SETTINGS, initializeDatabase } from './db/seed';
import { toDateKey } from './utils/date';
import { TimerView } from './components/TimerView';
import { CategoryManager } from './components/CategoryManager';
import { DailyGoalEditor } from './components/DailyGoalEditor';
import { DashboardView } from './components/DashboardView';
import { SettingsView } from './components/SettingsView';

type AppTab = 'timer' | 'dashboard' | 'goals' | 'categories' | 'settings';

export function App() {
  const [activeTab, setActiveTab] = useState<AppTab>('timer');
  const [selectedCategoryId, setSelectedCategoryId] = useState<string>('');
  const [isOnline, setIsOnline] = useState<boolean>(
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );
  const [ready, setReady] = useState(false);

  useEffect(() => {
    void initializeDatabase().then(() => setReady(true));
  }, []);

  useEffect(() => {
    const goOnline = () => setIsOnline(true);
    const goOffline = () => setIsOnline(false);
    window.addEventListener('online', goOnline);
    window.addEventListener('offline', goOffline);
    return () => {
      window.removeEventListener('online', goOnline);
      window.removeEventListener('offline', goOffline);
    };
  }, []);

  const settings = useLiveQuery(() => db.settings.get('singleton')) ?? DEFAULT_SETTINGS;
  const categories = useLiveQuery(
    () => db.categories.filter((c) => c.deletedAt === null).toArray(),
    []
  ) ?? [];
  const sessions = useLiveQuery(
    () => db.sessions.filter((s) => s.deletedAt === null).toArray(),
    []
  ) ?? [];
  const goals = useLiveQuery(
    () => db.dailyGoals.filter((g) => g.deletedAt === null).toArray(),
    []
  ) ?? [];
  const reflections = useLiveQuery(
    () => db.dailyReflections.filter((r) => r.deletedAt === null).toArray(),
    []
  ) ?? [];

  const todayGoal = goals.find((g) => g.date === toDateKey());

  // Sync dark/light class on <html>
  useEffect(() => {
    const root = document.documentElement;
    if (settings.theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
  }, [settings.theme]);

  // Ensure a valid default category is selected
  useEffect(() => {
    const active = categories.filter((c) => !c.archived);
    if (active.length > 0 && !active.some((c) => c.id === selectedCategoryId)) {
      setSelectedCategoryId(active[0].id);
    }
  }, [categories, selectedCategoryId]);

  const toggleTheme = async () => {
    await db.settings.update('singleton', {
      theme: settings.theme === 'dark' ? 'light' : 'dark',
      updatedAt: Date.now(),
    });
  };

  const navItems: { id: AppTab; label: string; icon: typeof Timer }[] = [
    { id: 'timer', label: 'Focus', icon: Timer },
    { id: 'dashboard', label: 'Lookbacks', icon: BarChart3 },
    { id: 'goals', label: 'Goals', icon: Target },
    { id: 'categories', label: 'Categories', icon: FolderTree },
    { id: 'settings', label: 'Settings', icon: Settings },
  ];

  if (!ready) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[var(--bg-base)] text-[var(--text-muted)]">
        <span className="text-sm tracking-wide">Growing your forest...</span>
      </div>
    );
  }

  return (
    <div className="flex min-h-screen flex-col bg-[var(--bg-base)] text-[var(--text-primary)]">
      {/* Offline Banner */}
      {!isOnline && (
        <div className="flex items-center justify-center gap-2 bg-[#c5a059] px-4 py-1.5 text-xs font-semibold text-[#161614]">
          <WifiOff className="h-3.5 w-3.5" />
          <span>Offline mode — all sessions, goals, and reflections save locally to IndexedDB.</span>
        </div>
      )}

      {/* Top App Bar */}
      <header className="sticky top-0 z-20 border-b border-[var(--border-subtle)] bg-[var(--bg-base)]/90 backdrop-blur">
        <div className="mx-auto flex max-w-5xl items-center justify-between px-4 py-3">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#4b6e4f]/20 text-[#739e78]">
              <img
                src={`${import.meta.env.BASE_URL}logo.svg`}
                alt=""
                className="h-6 w-6 object-contain"
              />
            </div>
            <div>
              <span className="text-base font-semibold tracking-tight">Sylvan</span>
              <span className="ml-2 hidden rounded-full bg-[var(--bg-surface)] px-2 py-0.5 text-[10px] font-medium uppercase tracking-wider text-[var(--text-muted)] sm:inline-block">
                Offline-First
              </span>
            </div>
          </div>

          {/* Desktop Navigation */}
          <nav className="hidden items-center gap-1 md:flex">
            {navItems.map((item) => {
              const Icon = item.icon;
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  onClick={() => setActiveTab(item.id)}
                  className={`flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold transition ${
                    active
                      ? 'bg-[#4b6e4f] text-white'
                      : 'text-[var(--text-secondary)] hover:bg-[var(--bg-surface)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  <Icon className="h-4 w-4" />
                  {item.label}
                </button>
              );
            })}
          </nav>

          {/* Quick Theme Toggle */}
          <button
            onClick={() => void toggleTheme()}
            className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-2 text-[var(--text-secondary)] transition hover:text-[var(--text-primary)]"
            aria-label="Toggle dark/light theme"
            title="Toggle theme"
          >
            {settings.theme === 'dark' ? (
              <Sun className="h-4 w-4 text-[#c5a059]" />
            ) : (
              <Moon className="h-4 w-4 text-[#4b6e4f]" />
            )}
          </button>
        </div>
      </header>

      {/* Main Content */}
      <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-6 pb-24 md:py-8 md:pb-10">
        {activeTab === 'timer' && (
          <TimerView
            settings={settings}
            categories={categories}
            selectedCategoryId={selectedCategoryId}
            onSelectCategory={setSelectedCategoryId}
          />
        )}
        {activeTab === 'dashboard' && (
          <DashboardView
            categories={categories}
            sessions={sessions}
            goals={goals}
            reflections={reflections}
          />
        )}
        {activeTab === 'goals' && (
          <DailyGoalEditor categories={categories} sessions={sessions} goal={todayGoal} />
        )}
        {activeTab === 'categories' && <CategoryManager categories={categories} />}
        {activeTab === 'settings' && <SettingsView settings={settings} />}
      </main>

      {/* Mobile Bottom Navigation */}
      <nav className="fixed inset-x-0 bottom-0 z-20 flex items-center justify-around border-t border-[var(--border-subtle)] bg-[var(--bg-base)]/95 px-2 py-2 backdrop-blur md:hidden">
        {navItems.map((item) => {
          const Icon = item.icon;
          const active = activeTab === item.id;
          return (
            <button
              key={item.id}
              onClick={() => setActiveTab(item.id)}
              className={`flex flex-col items-center gap-0.5 rounded-xl px-3 py-1.5 text-[11px] font-medium transition ${
                active ? 'text-[#739e78]' : 'text-[var(--text-muted)]'
              }`}
            >
              <Icon className="h-4 w-4" />
              <span>{item.label}</span>
            </button>
          );
        })}
      </nav>
    </div>
  );
}

export default App;
