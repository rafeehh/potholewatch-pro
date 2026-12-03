import seedJson from '../data/seed.json';
import * as db from './db';
import type { Complaint, NewComplaint, Status } from './types';

const SEED = seedJson as unknown as Complaint[];

let rows: Complaint[] = [];
let ready = false;
let loadError: string | null = null;
let starting: Promise<void> | null = null;
const listeners = new Set<() => void>();

function notify(): void {
  for (const listener of listeners) listener();
}

function sortRows(list: Complaint[]): Complaint[] {
  return [...list].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

export function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function getRows(): Complaint[] {
  return rows;
}

export function getError(): string | null {
  return loadError;
}

export function isReady(): boolean {
  return ready;
}

export async function init(): Promise<void> {
  if (starting) return starting;
  starting = (async () => {
    try {
      const existing = await db.readAll();
      if (existing.length === 0) {
        await db.putMany(SEED);
        rows = sortRows(SEED);
      } else {
        rows = sortRows(existing);
      }
    } catch (err) {
      loadError = err instanceof Error ? err.message : 'Could not open the local register.';
      rows = sortRows(SEED);
    } finally {
      ready = true;
      notify();
    }
  })();
  return starting;
}

function nextRef(list: Complaint[]): string {
  let max = 0;
  for (const row of list) {
    const n = Number.parseInt(row.ref.replace(/\D/g, ''), 10);
    if (Number.isFinite(n) && n > max) max = n;
  }
  return `PWP-${String(max + 1).padStart(4, '0')}`;
}

function makeId(): string {
  if (typeof crypto !== 'undefined' && 'randomUUID' in crypto) return crypto.randomUUID();
  return `c_${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`;
}

export async function addComplaint(input: NewComplaint): Promise<Complaint> {
  const now = new Date().toISOString();
  const row: Complaint = {
    ...input,
    id: makeId(),
    ref: nextRef(rows),
    createdAt: now,
    updatedAt: now,
    status: input.status ?? 'new',
    notes: input.notes ?? '',
  };
  try {
    await db.putOne(row);
  } catch {
    // Keep the UI usable even if the browser refuses to persist.
  }
  rows = sortRows([row, ...rows]);
  notify();
  return row;
}

export async function updateComplaint(id: string, patch: Partial<Pick<Complaint, 'status' | 'notes' | 'severity'>>): Promise<void> {
  const current = rows.find((row) => row.id === id);
  if (!current) return;
  const next: Complaint = { ...current, ...patch, updatedAt: new Date().toISOString() };
  rows = rows.map((row) => (row.id === id ? next : row));
  notify();
  try {
    await db.putOne(next);
  } catch {
    /* in-memory update still applies for this session */
  }
}

export async function deleteComplaint(id: string): Promise<void> {
  rows = rows.filter((row) => row.id !== id);
  notify();
  try {
    await db.removeOne(id);
  } catch {
    /* ignore */
  }
}

export async function replaceAll(next: Complaint[]): Promise<void> {
  rows = sortRows(next);
  notify();
  try {
    await db.clearAll();
    await db.putMany(rows);
  } catch {
    /* ignore */
  }
}

export async function resetToDemo(): Promise<void> {
  await replaceAll(SEED.map((row) => ({ ...row })));
}

export function statusCounts(list: Complaint[]): Record<Status, number> {
  const counts: Record<Status, number> = { new: 0, verified: 0, in_progress: 0, repaired: 0, rejected: 0 };
  for (const row of list) counts[row.status] += 1;
  return counts;
}
