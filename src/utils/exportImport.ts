import {
  db,
  type AppSettings,
  type Category,
  type DailyGoal,
  type DailyReflection,
  type FocusSession,
} from '../db/schema';

export interface SylvanBackupPayload {
  version: 1;
  exportedAt: string;
  data: {
    categories: Category[];
    sessions: FocusSession[];
    dailyGoals: DailyGoal[];
    dailyReflections: DailyReflection[];
    settings: AppSettings[];
  };
}

export async function exportDatabaseToJson(): Promise<string> {
  const [categories, sessions, dailyGoals, dailyReflections, settings] = await Promise.all([
    db.categories.toArray(),
    db.sessions.toArray(),
    db.dailyGoals.toArray(),
    db.dailyReflections.toArray(),
    db.settings.toArray(),
  ]);

  const payload: SylvanBackupPayload = {
    version: 1,
    exportedAt: new Date().toISOString(),
    data: {
      categories,
      sessions,
      dailyGoals,
      dailyReflections,
      settings,
    },
  };

  return JSON.stringify(payload, null, 2);
}

export async function exportSessionsToCsv(): Promise<string> {
  const [sessions, categories] = await Promise.all([
    db.sessions.filter((s) => s.deletedAt === null).toArray(),
    db.categories.toArray(),
  ]);

  const categoryMap = new Map(categories.map((c) => [c.id, c]));

  const escapeCsv = (val: string | number | undefined): string => {
    const str = val === undefined ? '' : String(val);
    if (str.includes(',') || str.includes('"') || str.includes('\n')) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  };

  const header = [
    'id',
    'date',
    'start_time',
    'end_time',
    'duration_min',
    'status',
    'plant_variant',
    'category',
    'parent_category',
    'note',
  ].join(',');

  const sorted = [...sessions].sort((a, b) => b.startTime - a.startTime);

  const rows = sorted.map((s) => {
    const cat = categoryMap.get(s.categoryId);
    const parent = cat?.parentId ? categoryMap.get(cat.parentId) : undefined;
    const startIso = new Date(s.startTime).toISOString();
    const endIso = new Date(s.endTime).toISOString();
    const dateStr = startIso.slice(0, 10);

    return [
      escapeCsv(s.id),
      escapeCsv(dateStr),
      escapeCsv(startIso),
      escapeCsv(endIso),
      escapeCsv(s.durationMin),
      escapeCsv(s.status),
      escapeCsv(s.plantVariant),
      escapeCsv(cat?.name ?? 'Uncategorized'),
      escapeCsv(parent?.name ?? ''),
      escapeCsv(s.note ?? ''),
    ].join(',');
  });

  return [header, ...rows].join('\n');
}

function isObject(v: unknown): v is Record<string, unknown> {
  return typeof v === 'object' && v !== null && !Array.isArray(v);
}

export function validateBackupPayload(raw: unknown): SylvanBackupPayload {
  if (!isObject(raw)) {
    throw new Error('Backup file must be a JSON object.');
  }
  if (raw.version !== 1) {
    throw new Error('Unsupported backup version.');
  }
  if (!isObject(raw.data)) {
    throw new Error('Missing "data" section in backup file.');
  }

  const { categories, sessions, dailyGoals, dailyReflections, settings } = raw.data;

  if (
    !Array.isArray(categories) ||
    !Array.isArray(sessions) ||
    !Array.isArray(dailyGoals) ||
    !Array.isArray(dailyReflections) ||
    !Array.isArray(settings)
  ) {
    throw new Error('Backup "data" arrays are malformed.');
  }

  for (const c of categories) {
    if (!isObject(c) || typeof c.id !== 'string' || typeof c.name !== 'string') {
      throw new Error('Invalid category record in backup.');
    }
  }

  for (const s of sessions) {
    if (
      !isObject(s) ||
      typeof s.id !== 'string' ||
      typeof s.categoryId !== 'string' ||
      typeof s.startTime !== 'number' ||
      typeof s.durationMin !== 'number'
    ) {
      throw new Error('Invalid session record in backup.');
    }
  }

  for (const g of dailyGoals) {
    if (!isObject(g) || typeof g.date !== 'string' || typeof g.targetMinutes !== 'number') {
      throw new Error('Invalid daily goal record in backup.');
    }
  }

  for (const r of dailyReflections) {
    if (!isObject(r) || typeof r.date !== 'string') {
      throw new Error('Invalid daily reflection record in backup.');
    }
  }

  return raw as unknown as SylvanBackupPayload;
}

export async function importBackupJson(
  rawText: string,
  mode: 'merge' | 'overwrite'
): Promise<{ importedCounts: Record<string, number> }> {
  const parsed: unknown = JSON.parse(rawText);
  const payload = validateBackupPayload(parsed);

  await db.transaction(
    'rw',
    [db.categories, db.sessions, db.dailyGoals, db.dailyReflections, db.settings],
    async () => {
      if (mode === 'overwrite') {
        await Promise.all([
          db.categories.clear(),
          db.sessions.clear(),
          db.dailyGoals.clear(),
          db.dailyReflections.clear(),
          db.settings.clear(),
        ]);
      }

      if (payload.data.categories.length > 0) {
        await db.categories.bulkPut(payload.data.categories);
      }
      if (payload.data.sessions.length > 0) {
        await db.sessions.bulkPut(payload.data.sessions);
      }
      if (payload.data.dailyGoals.length > 0) {
        await db.dailyGoals.bulkPut(payload.data.dailyGoals);
      }
      if (payload.data.dailyReflections.length > 0) {
        await db.dailyReflections.bulkPut(payload.data.dailyReflections);
      }
      if (payload.data.settings.length > 0) {
        await db.settings.bulkPut(payload.data.settings);
      }
    }
  );

  return {
    importedCounts: {
      categories: payload.data.categories.length,
      sessions: payload.data.sessions.length,
      dailyGoals: payload.data.dailyGoals.length,
      dailyReflections: payload.data.dailyReflections.length,
    },
  };
}

export function triggerFileDownload(content: string, filename: string, mimeType: string): void {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
