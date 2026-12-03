import type { Complaint, Severity, Status } from './types';
import { HAZARD_ORDER, HAZARD_LABEL, SEVERITY_LABEL, SEVERITY_ORDER, STATUS_LABEL, STATUS_ORDER } from './types';

export function formatDateTime(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '—';
  return date.toLocaleString('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function formatDate(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '—';
  return date.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
}

export function timeAgo(iso: string): string {
  const diff = Date.now() - new Date(iso).getTime();
  if (!Number.isFinite(diff)) return '—';
  const mins = Math.max(1, Math.round(diff / 60_000));
  if (mins < 60) return `${mins} min ago`;
  const hours = Math.round(mins / 60);
  if (hours < 24) return `${hours} hr${hours === 1 ? '' : 's'} ago`;
  const days = Math.round(hours / 24);
  if (days < 30) return `${days} day${days === 1 ? '' : 's'} ago`;
  const months = Math.round(days / 30);
  return `${months} month${months === 1 ? '' : 's'} ago`;
}

export function dayCount(iso: string): number {
  return Math.max(0, Math.round((Date.now() - new Date(iso).getTime()) / 86_400_000));
}

export function mapsLink(row: Complaint): string | null {
  if (row.lat === null || row.lng === null) return null;
  return `https://www.google.com/maps/search/?api=1&query=${row.lat},${row.lng}`;
}

export function coords(row: Complaint): string {
  if (row.lat === null || row.lng === null) return '—';
  const lat = `${Math.abs(row.lat).toFixed(5)}° ${row.lat >= 0 ? 'N' : 'S'}`;
  const lng = `${Math.abs(row.lng).toFixed(5)}° ${row.lng >= 0 ? 'E' : 'W'}`;
  return `${lat}, ${lng}`;
}

/* ------------------------------- CSV ------------------------------- */

const CSV_COLUMNS: { label: string; get: (row: Complaint) => string }[] = [
  { label: 'Ref', get: (row) => row.ref },
  { label: 'Reported at', get: (row) => row.createdAt },
  { label: 'Reporter', get: (row) => row.reporterName },
  { label: 'Phone', get: (row) => row.reporterPhone },
  { label: 'District', get: (row) => row.district },
  { label: 'Road', get: (row) => row.road },
  { label: 'Landmark', get: (row) => row.landmark },
  { label: 'Hazard type', get: (row) => HAZARD_LABEL[row.hazardType] },
  { label: 'Severity', get: (row) => SEVERITY_LABEL[row.severity] },
  { label: 'Status', get: (row) => STATUS_LABEL[row.status] },
  { label: 'Description', get: (row) => row.description },
  { label: 'Latitude', get: (row) => (row.lat === null ? '' : String(row.lat)) },
  { label: 'Longitude', get: (row) => (row.lng === null ? '' : String(row.lng)) },
  { label: 'GPS accuracy (m)', get: (row) => (row.accuracy === null ? '' : String(row.accuracy)) },
  { label: 'Photo', get: (row) => (row.photo ? 'yes' : 'no') },
  { label: 'Notes', get: (row) => row.notes },
  { label: 'Updated at', get: (row) => row.updatedAt },
];

export const CSV_HEADERS = CSV_COLUMNS.map((column) => column.label);

function escapeCell(value: string): string {
  if (/[",\n\r]/.test(value)) return `"${value.replace(/"/g, '""')}"`;
  return value;
}

export function toCsv(rows: Complaint[]): string {
  const head = CSV_HEADERS.join(',');
  const body = rows.map((row) => CSV_COLUMNS.map((column) => escapeCell(column.get(row))).join(','));
  return [head, ...body].join('\r\n');
}

export function toJson(rows: Complaint[]): string {
  return JSON.stringify({ app: 'potholewatch', version: 2, exportedAt: new Date().toISOString(), rows }, null, 2);
}

export function download(filename: string, content: string, type: string): void {
  const blob = new Blob([content], { type: `${type};charset=utf-8` });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.append(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function stamp(): string {
  return new Date().toISOString().slice(0, 10);
}

/** Quote-aware CSV parser (handles "" escapes, CRLF, BOM). */
export function parseCsv(text: string): string[][] {
  const clean = text.replace(/^\uFEFF/, '');
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = '';
  let quoted = false;

  for (let i = 0; i < clean.length; i += 1) {
    const char = clean[i];
    if (quoted) {
      if (char === '"') {
        if (clean[i + 1] === '"') {
          cell += '"';
          i += 1;
        } else {
          quoted = false;
        }
      } else {
        cell += char;
      }
    } else if (char === '"') {
      quoted = true;
    } else if (char === ',') {
      row.push(cell);
      cell = '';
    } else if (char === '\n') {
      row.push(cell);
      rows.push(row);
      row = [];
      cell = '';
    } else if (char !== '\r') {
      cell += char;
    }
  }
  if (cell !== '' || row.length > 0) {
    row.push(cell);
    rows.push(row);
  }
  return rows.filter((line) => line.some((value) => value.trim() !== ''));
}

function matchSeverity(text: string): Severity | null {
  const needle = text.trim().toLowerCase();
  return SEVERITY_ORDER.find((value) => value === needle || SEVERITY_LABEL[value].toLowerCase() === needle) ?? null;
}

function matchStatus(text: string): Status | null {
  const needle = text.trim().toLowerCase().replace(/[\s-]+/g, '_');
  return STATUS_ORDER.find((value) => value === needle || STATUS_LABEL[value].toLowerCase() === needle) ?? null;
}

function matchHazard(text: string): Complaint['hazardType'] {
  const needle = text.trim().toLowerCase();
  const found = HAZARD_ORDER.find(
    (value) => value === needle || HAZARD_LABEL[value].toLowerCase() === needle || HAZARD_LABEL[value].toLowerCase().includes(needle),
  );
  return found ?? 'pothole';
}

const HEADER_ALIASES: Record<string, string> = {
  ref: 'ref',
  reference: 'ref',
  'reported at': 'createdAt',
  'date reported': 'createdAt',
  date: 'createdAt',
  reporter: 'reporterName',
  name: 'reporterName',
  'reporter name': 'reporterName',
  phone: 'reporterPhone',
  'phone number': 'reporterPhone',
  contact: 'reporterPhone',
  district: 'district',
  road: 'road',
  landmark: 'landmark',
  address: 'landmark',
  'hazard type': 'hazardType',
  type: 'hazardType',
  severity: 'severity',
  status: 'status',
  description: 'description',
  details: 'description',
  latitude: 'lat',
  lat: 'lat',
  longitude: 'lng',
  lng: 'lng',
  'gps accuracy (m)': 'accuracy',
  accuracy: 'accuracy',
  notes: 'notes',
};

export interface ImportResult {
  rows: Complaint[];
  skipped: number;
}

/** Build rows from a CSV dropped into the app. Existing refs are kept unique. */
export function parseImportCsv(text: string): ImportResult {
  const table = parseCsv(text);
  if (table.length === 0) return { rows: [], skipped: 0 };
  const header = table[0].map((cell) => HEADER_ALIASES[cell.trim().toLowerCase()] ?? '');
  const dataLines = table.slice(1);
  const rows: Complaint[] = [];
  let skipped = 0;

  dataLines.forEach((line, index) => {
    const draft: Record<string, string> = {};
    header.forEach((key, column) => {
      if (key) draft[key] = (line[column] ?? '').trim();
    });
    const reporterName = draft.reporterName || 'Imported';
    const description = draft.description || '';
    if (!description && !reporterName) {
      skipped += 1;
      return;
    }
    const created = draft.createdAt ? new Date(draft.createdAt) : new Date();
    const createdAt = Number.isNaN(created.getTime()) ? new Date().toISOString() : created.toISOString();
    const lat = Number.parseFloat(draft.lat ?? '');
    const lng = Number.parseFloat(draft.lng ?? '');
    const accuracy = Number.parseFloat(draft.accuracy ?? '');
    rows.push({
      id: `import_${Date.now().toString(36)}_${index}`,
      ref: draft.ref || `IMP-${String(index + 1).padStart(4, '0')}`,
      createdAt,
      updatedAt: createdAt,
      reporterName,
      reporterPhone: draft.reporterPhone || '',
      district: draft.district || 'Colombo',
      road: draft.road || 'Unspecified road',
      landmark: draft.landmark || '',
      hazardType: matchHazard(draft.hazardType || ''),
      severity: matchSeverity(draft.severity || '') ?? 'medium',
      description: description || 'Imported from spreadsheet.',
      lat: Number.isFinite(lat) ? lat : null,
      lng: Number.isFinite(lng) ? lng : null,
      accuracy: Number.isFinite(accuracy) ? accuracy : null,
      photo: null,
      status: matchStatus(draft.status || '') ?? 'new',
      notes: draft.notes || '',
    });
  });

  return { rows, skipped };
}
