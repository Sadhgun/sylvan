import { useRef, useState } from 'react';
import {
  Cloud,
  Download,
  FileSpreadsheet,
  Moon,
  Sun,
  Upload,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { db, type AppSettings } from '../db/schema';
import {
  exportDatabaseToJson,
  exportSessionsToCsv,
  importBackupJson,
  triggerFileDownload,
} from '../utils/exportImport';

interface SettingsViewProps {
  settings: AppSettings;
}

export function SettingsView({ settings }: SettingsViewProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [importMode, setImportMode] = useState<'merge' | 'overwrite'>('merge');
  const [statusMessage, setStatusMessage] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);

  const updateSettings = async (patch: Partial<AppSettings>) => {
    await db.settings.update('singleton', { ...patch, updatedAt: Date.now() });
  };

  const handleExportJson = async () => {
    const json = await exportDatabaseToJson();
    const dateStamp = new Date().toISOString().slice(0, 10);
    triggerFileDownload(json, `sylvan-backup-${dateStamp}.json`, 'application/json');
    setStatusMessage({ type: 'success', text: 'Exported complete lossless JSON backup.' });
  };

  const handleExportCsv = async () => {
    const csv = await exportSessionsToCsv();
    const dateStamp = new Date().toISOString().slice(0, 10);
    triggerFileDownload(csv, `sylvan-sessions-${dateStamp}.csv`, 'text/csv;charset=utf-8');
    setStatusMessage({ type: 'success', text: 'Exported flattened session log to CSV.' });
  };

  const handleImportFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    try {
      const text = await file.text();
      const { importedCounts } = await importBackupJson(text, importMode);
      setStatusMessage({
        type: 'success',
        text: `Imported (${importMode}): ${importedCounts.categories} categories, ${importedCounts.sessions} sessions, ${importedCounts.dailyGoals} goals, ${importedCounts.dailyReflections} reflections.`,
      });
    } catch (err) {
      setStatusMessage({
        type: 'error',
        text: err instanceof Error ? err.message : 'Failed to import backup JSON.',
      });
    } finally {
      e.target.value = '';
    }
  };

  return (
    <div className="mx-auto flex w-full max-w-3xl flex-col gap-6">
      <div>
        <h2 className="text-xl font-semibold text-[var(--text-primary)]">Settings & Portability</h2>
        <p className="text-sm text-[var(--text-muted)]">
          Customize your workspace, export backups, or configure future cloud sync.
        </p>
      </div>

      {statusMessage && (
        <div
          className={`rounded-xl border px-4 py-3 text-sm ${
            statusMessage.type === 'success'
              ? 'border-[#4b6e4f]/50 bg-[#4b6e4f]/15 text-[var(--text-primary)]'
              : 'border-[#c96258]/50 bg-[#c96258]/15 text-[#e8a69f]'
          }`}
        >
          {statusMessage.text}
        </div>
      )}

      {/* Appearance & Audio */}
      <div className="flex flex-col gap-3 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5">
        <h3 className="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
          Preferences
        </h3>

        <div className="flex items-center justify-between py-1">
          <div className="flex items-center gap-3">
            {settings.theme === 'dark' ? (
              <Moon className="h-4 w-4 text-[#c5a059]" />
            ) : (
              <Sun className="h-4 w-4 text-[#c5a059]" />
            )}
            <div>
              <div className="text-sm font-medium text-[var(--text-primary)]">Appearance</div>
              <div className="text-xs text-[var(--text-muted)]">
                Cozy charcoal dark mode or warm paper light mode
              </div>
            </div>
          </div>
          <button
            onClick={() =>
              void updateSettings({ theme: settings.theme === 'dark' ? 'light' : 'dark' })
            }
            className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-base)] px-3.5 py-1.5 text-xs font-semibold text-[var(--text-primary)]"
          >
            {settings.theme === 'dark' ? 'Switch to Light' : 'Switch to Dark'}
          </button>
        </div>

        <div className="h-px bg-[var(--border-subtle)]" />

        <div className="flex items-center justify-between py-1">
          <div className="flex items-center gap-3">
            {settings.soundEnabled ? (
              <Volume2 className="h-4 w-4 text-[#739e78]" />
            ) : (
              <VolumeX className="h-4 w-4 text-[var(--text-muted)]" />
            )}
            <div>
              <div className="text-sm font-medium text-[var(--text-primary)]">
                Synthesized Web Audio Chimes
              </div>
              <div className="text-xs text-[var(--text-muted)]">
                Zero-latency soft chimes on session completion
              </div>
            </div>
          </div>
          <button
            onClick={() => void updateSettings({ soundEnabled: !settings.soundEnabled })}
            className={`rounded-xl px-3.5 py-1.5 text-xs font-semibold ${
              settings.soundEnabled
                ? 'bg-[#4b6e4f] text-white'
                : 'border border-[var(--border-subtle)] bg-[var(--bg-base)] text-[var(--text-secondary)]'
            }`}
          >
            {settings.soundEnabled ? 'Enabled' : 'Muted'}
          </button>
        </div>
      </div>

      {/* Data Portability */}
      <div className="flex flex-col gap-4 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5">
        <h3 className="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
          Data Backup & Restore
        </h3>

        <div className="grid gap-3 sm:grid-cols-2">
          <button
            onClick={() => void handleExportJson()}
            className="flex items-center justify-center gap-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-base)] px-4 py-3 text-sm font-medium text-[var(--text-primary)] transition hover:border-[#4b6e4f]"
          >
            <Download className="h-4 w-4 text-[#739e78]" />
            Export JSON (Full Backup)
          </button>

          <button
            onClick={() => void handleExportCsv()}
            className="flex items-center justify-center gap-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-base)] px-4 py-3 text-sm font-medium text-[var(--text-primary)] transition hover:border-[#c5a059]"
          >
            <FileSpreadsheet className="h-4 w-4 text-[#c5a059]" />
            Export CSV (Sessions)
          </button>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-base)] p-4">
          <div className="flex items-center gap-2">
            <span className="text-xs font-medium text-[var(--text-secondary)]">Import Mode:</span>
            <div className="flex rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-0.5">
              {(['merge', 'overwrite'] as const).map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => setImportMode(m)}
                  className={`rounded-md px-2.5 py-1 text-xs font-semibold capitalize ${
                    importMode === m
                      ? 'bg-[#4b6e4f] text-white'
                      : 'text-[var(--text-muted)]'
                  }`}
                >
                  {m}
                </button>
              ))}
            </div>
          </div>

          <div>
            <input
              ref={fileInputRef}
              type="file"
              accept="application/json,.json"
              onChange={(e) => void handleImportFile(e)}
              className="hidden"
            />
            <button
              onClick={() => fileInputRef.current?.click()}
              className="flex items-center gap-2 rounded-xl bg-[#4b6e4f] px-4 py-2 text-xs font-semibold text-white hover:bg-[#5c8561]"
            >
              <Upload className="h-3.5 w-3.5" />
              Import JSON Backup
            </button>
          </div>
        </div>
      </div>

      {/* Google Sign-In Cloud Sync Placeholder */}
      <div className="flex flex-col gap-3 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <Cloud className="h-5 w-5 text-[#c5a059]" />
            <div>
              <h3 className="text-sm font-semibold text-[var(--text-primary)]">
                Google Sign-In Cloud Sync
              </h3>
              <span className="text-[11px] font-medium uppercase tracking-wider text-[#c5a059]">
                Feature-Flagged Architecture Ready
              </span>
            </div>
          </div>

          <button
            type="button"
            role="switch"
            aria-checked={settings.cloudSyncEnabled}
            onClick={() => void updateSettings({ cloudSyncEnabled: !settings.cloudSyncEnabled })}
            className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full transition-colors ${
              settings.cloudSyncEnabled ? 'bg-[#4b6e4f]' : 'bg-[var(--border-subtle)]'
            }`}
          >
            <span
              className={`inline-block h-5 w-5 translate-y-0.5 rounded-full bg-white transition-transform ${
                settings.cloudSyncEnabled ? 'translate-x-5.5' : 'translate-x-0.5'
              }`}
            />
          </button>
        </div>

        <p className="text-xs leading-relaxed text-[var(--text-secondary)]">
          Every local entity in Sylvan&apos;s IndexedDB (categories, sessions, goals, and
          reflections) already uses string UUIDs, <code className="text-[#c5a059]">updatedAt</code>{' '}
          timestamps, and soft-delete <code className="text-[#c5a059]">deletedAt</code> tombstones.
          When connected to Firebase Auth + Firestore or Supabase Auth + Postgres, delta sync
          pushes records changed since the last cursor and resolves conflicts via Last-Write-Wins on{' '}
          <code className="text-[#c5a059]">updatedAt</code>.
        </p>

        {settings.cloudSyncEnabled && (
          <div className="rounded-xl border border-[#c5a059]/40 bg-[#c5a059]/10 p-3 text-xs text-[var(--text-primary)]">
            Cloud Sync preview flag enabled. Add your Firebase/Supabase credentials in{' '}
            <code>src/services/sync.ts</code> to activate Google OAuth sign-in.
          </div>
        )}
      </div>
    </div>
  );
}
