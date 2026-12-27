import Dexie, { type EntityTable } from 'dexie';

export type SessionStatus = 'completed' | 'withered';
export type PlantVariant = 'pine' | 'oak' | 'cedar';

export interface Category {
  id: string;
  name: string;
  parentId: string | null;
  color: string;
  archived: boolean;
  updatedAt: number;
  deletedAt: number | null;
}

export interface FocusSession {
  id: string;
  categoryId: string;
  startTime: number;
  endTime: number;
  durationMin: number;
  status: SessionStatus;
  plantVariant: PlantVariant;
  note?: string;
  updatedAt: number;
  deletedAt: number | null;
}

export interface DailyGoal {
  date: string; // 'YYYY-MM-DD'
  targetMinutes: number;
  categoryTargets: Record<string, number>;
  updatedAt: number;
  deletedAt: number | null;
}

export interface DailyReflection {
  date: string; // 'YYYY-MM-DD'
  wentWell: string;
  blocker: string;
  updatedAt: number;
  deletedAt: number | null;
}

export interface AppSettings {
  id: 'singleton';
  theme: 'dark' | 'light';
  focusMinutes: number;
  breakMinutes: number;
  strictMode: boolean;
  soundEnabled: boolean;
  plantVariant: PlantVariant;
  cloudSyncEnabled: boolean;
  updatedAt: number;
}

class SylvanDatabase extends Dexie {
  categories!: EntityTable<Category, 'id'>;
  sessions!: EntityTable<FocusSession, 'id'>;
  dailyGoals!: EntityTable<DailyGoal, 'date'>;
  dailyReflections!: EntityTable<DailyReflection, 'date'>;
  settings!: EntityTable<AppSettings, 'id'>;

  constructor() {
    super('sylvan-db');

    this.version(1).stores({
      categories: 'id, parentId, archived, updatedAt, deletedAt',
      sessions: 'id, categoryId, startTime, endTime, status, updatedAt, deletedAt',
      dailyGoals: 'date, updatedAt, deletedAt',
      dailyReflections: 'date, updatedAt, deletedAt',
      settings: 'id, updatedAt',
    });
  }
}

export const db = new SylvanDatabase();

export function createUuid(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    const v = c === 'x' ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}
