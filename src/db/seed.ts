import { db, createUuid, type AppSettings, type Category, type DailyGoal } from './schema';
import { toDateKey } from '../utils/date';

export const DEFAULT_SETTINGS: AppSettings = {
  id: 'singleton',
  theme: 'dark',
  focusMinutes: 25,
  breakMinutes: 5,
  strictMode: true,
  soundEnabled: true,
  plantVariant: 'pine',
  cloudSyncEnabled: false,
  updatedAt: Date.now(),
};

export async function initializeDatabase(): Promise<void> {
  const existingSettings = await db.settings.get('singleton');
  if (!existingSettings) {
    await db.settings.put({ ...DEFAULT_SETTINGS, updatedAt: Date.now() });
  }

  const categoryCount = await db.categories.count();
  if (categoryCount === 0) {
    const now = Date.now();
    const deepWorkId = createUuid();
    const learningId = createUuid();
    const creativeId = createUuid();

    const seedCategories: Category[] = [
      {
        id: deepWorkId,
        name: 'Deep Work',
        parentId: null,
        color: '#4b6e4f',
        archived: false,
        updatedAt: now,
        deletedAt: null,
      },
      {
        id: createUuid(),
        name: 'Architecture & Code',
        parentId: deepWorkId,
        color: '#5f8a64',
        archived: false,
        updatedAt: now,
        deletedAt: null,
      },
      {
        id: createUuid(),
        name: 'Code Review',
        parentId: deepWorkId,
        color: '#739e78',
        archived: false,
        updatedAt: now,
        deletedAt: null,
      },
      {
        id: learningId,
        name: 'Study & Research',
        parentId: null,
        color: '#c5a059',
        archived: false,
        updatedAt: now,
        deletedAt: null,
      },
      {
        id: createUuid(),
        name: 'Reading Papers',
        parentId: learningId,
        color: '#d4b26f',
        archived: false,
        updatedAt: now,
        deletedAt: null,
      },
      {
        id: creativeId,
        name: 'Writing & Design',
        parentId: null,
        color: '#d49b4b',
        archived: false,
        updatedAt: now,
        deletedAt: null,
      },
    ];

    await db.categories.bulkPut(seedCategories);

    const todayKey = toDateKey();
    const existingGoal = await db.dailyGoals.get(todayKey);
    if (!existingGoal) {
      const defaultGoal: DailyGoal = {
        date: todayKey,
        targetMinutes: 120,
        categoryTargets: {
          [deepWorkId]: 75,
          [learningId]: 45,
        },
        updatedAt: now,
        deletedAt: null,
      };
      await db.dailyGoals.put(defaultGoal);
    }
  }
}
