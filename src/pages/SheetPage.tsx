import { useMemo, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { PhotoCell, SeverityBadge } from '../components/badges';
import { replaceAll, resetToDemo, updateComplaint } from '../lib/register';
import { useRegister } from '../lib/useRegister';
import {
  CSV_HEADERS,
  download,
  formatDateTime,
  parseImportCsv,
  stamp,
  timeAgo,
  toCsv,
  toJson,
} from '../lib/sheet';
import type { Complaint, HazardType, Severity, Status } from '../lib/types';
import {
  HAZARD_LABEL,
  HAZARD_ORDER,
  SEVERITY_LABEL,
  SEVERITY_ORDER,
  STATUS_LABEL,
  STATUS_ORDER,
} from '../lib/types';

type SortKey = 'ref' | 'createdAt' | 'reporterName' | 'district' | 'road' | 'severity' | 'status';

const SEVERITY_RANK: Record<Severity, number> = { critical: 0, medium: 1, low: 2 };
const STATUS_RANK: Record<Status, number> = { new: 0, verified: 1, in_progress: 2, repaired: 3, rejected: 4 };

const COLUMNS: { key: SortKey; label: string }[] = [
  { key: 'ref', label: 'Ref' },
  { key: 'createdAt', label: 'Reported' },
  { key: 'reporterName', label: 'Reporter' },
  { key: 'district', label: 'District' },
  { key: 'road', label: 'Road / landmark' },
  { key: 'severity', label: 'Severity' },
  { key: 'status', label: 'Status' },
];

function normalizeJsonRows(list: unknown[]): Complaint[] {
  const out: Complaint[] = [];
  list.forEach((value, index) => {
    if (!value || typeof value !== 'object') return;
    const v = value as Record<string, unknown>;
    const str = (key: string, fallback = '') => (typeof v[key] === 'string' ? (v[key] as string) : fallback);
    const num = (key: string) => {
      const n = Number(v[key]);
      return Number.isFinite(n) ? n : null;
    };
    const reporterName = str('reporterName');
    const description = str('description');
    if (!reporterName && !description) return;
    const createdRaw = str('createdAt');
    const created = createdRaw ? new Date(createdRaw) : new Date();
    const createdAt = Number.isNaN(created.getTime()) ? new Date().toISOString() : created.toISOString();
    const severity = SEVERITY_ORDER.find((s) => s === str('severity')) ?? 'medium';
    const status = STATUS_ORDER.find((s) => s === str('status')) ?? 'new';
    const hazardType = HAZARD_ORDER.find((h) => h === str('hazardType')) ?? 'pothole';
    out.push({
      id: str('id') || `json_${Date.now().toString(36)}_${index}`,
      ref: str('ref') || `IMP-${String(index + 1).padStart(4, '0')}`,
      createdAt,
      updatedAt: str('updatedAt') || createdAt,
      reporterName: reporterName || 'Imported',
      reporterPhone: str('reporterPhone'),
      district: str('district', 'Colombo'),
      road: str('road', 'Unspecified road'),
      landmark: str('landmark'),
      hazardType: hazardType as HazardType,
      severity: severity as Severity,
      description: description || 'Imported from backup.',
      lat: num('lat'),
      lng: num('lng'),
      accuracy: num('accuracy'),
      photo: typeof v.photo === 'string' ? v.photo : null,
      status: status as Status,
      notes: str('notes'),
    });
  });
  return out;
}

export default function SheetPage() {
  const { rows, loading, error } = useRegister();
  const navigate = useNavigate();
  const fileRef = useRef<HTMLInputElement>(null);
  const [query, setQuery] = useState('');
  const [status, setStatus] = useState<'all' | Status>('all');
  const [severity, setSeverity] = useState<'all' | Severity>('all');
  const [sort, setSort] = useState<{ key: SortKey; desc: boolean }>({ key: 'createdAt', desc: true });
  const [toast, setToast] = useState<string | null>(null);

  function flash(message: string) {
    setToast(message);
    window.setTimeout(() => setToast(null), 3600);
  }

  const filtered = useMemo(() => {
    const needle = query.trim().toLowerCase();
    const list = rows.filter((row) => {
      if (status !== 'all' && row.status !== status) return false;
      if (severity !== 'all' && row.severity !== severity) return false;
      if (!needle) return true;
      return [row.ref, row.reporterName, row.reporterPhone, row.district, row.road, row.landmark, row.description, HAZARD_LABEL[row.hazardType], row.notes]
        .join(' ')
        .toLowerCase()
        .includes(needle);
    });

    const direction = sort.desc ? -1 : 1;
    return list.sort((a, b) => {
      let result = 0;
      switch (sort.key) {
        case 'severity':
          result = SEVERITY_RANK[a.severity] - SEVERITY_RANK[b.severity];
          break;
        case 'status':
          result = STATUS_RANK[a.status] - STATUS_RANK[b.status];
          break;
        case 'createdAt':
          result = a.createdAt.localeCompare(b.createdAt);
          break;
        default:
          result = String(a[sort.key]).localeCompare(String(b[sort.key]));
      }
      return result * direction;
    });
  }, [rows, query, status, severity, sort]);

  const counts = useMemo(() => {
    const open = rows.filter((row) => row.status === 'new' || row.status === 'verified' || row.status === 'in_progress');
    return {
      total: rows.length,
      open: open.length,
      critical: open.filter((row) => row.severity === 'critical').length,
      repaired: rows.filter((row) => row.status === 'repaired').length,
      reporters: new Set(rows.map((row) => row.reporterName.toLowerCase())).size,
    };
  }, [rows]);

  function toggleSort(key: SortKey) {
    setSort((prev) => (prev.key === key ? { key, desc: !prev.desc } : { key, desc: key === 'createdAt' || key === 'severity' }));
  }

  function exportCsv() {
    download(`potholewatch-${stamp()}.csv`, `\uFEFF${toCsv(filtered)}`, 'text/csv');
    flash(`Exported ${filtered.length} rows as CSV — opens in Excel or Google Sheets.`);
  }

  function exportJson() {
    download(`potholewatch-backup-${stamp()}.json`, toJson(rows), 'application/json');
    flash('Backup downloaded, photos included.');
  }

  async function importFile(file: File) {
    try {
      const text = await file.text();
      const trimmed = text.trimStart();
      const isJson = file.name.toLowerCase().endsWith('.json') || trimmed.startsWith('{') || trimmed.startsWith('[');
      let incoming: Complaint[] = [];
      if (isJson) {
        const parsed: unknown = JSON.parse(text);
        const list = Array.isArray(parsed) ? parsed : (parsed as { rows?: unknown }).rows;
        incoming = Array.isArray(list) ? normalizeJsonRows(list) : [];
      } else {
        incoming = parseImportCsv(text).rows;
      }
      if (incoming.length === 0) {
        flash('No rows found in that file.');
        return;
      }
      const existing = new Set(rows.map((row) => row.ref.toLowerCase()));
      const fresh = incoming.filter((row) => !existing.has(row.ref.toLowerCase()));
      const ids = new Set(rows.map((row) => row.id));
      const next = [...rows, ...fresh].map((row) => {
        if (!ids.has(row.id)) {
          ids.add(row.id);
          return row;
        }
        const unique = `${row.id}_copy`;
        ids.add(unique);
        return { ...row, id: unique };
      });
      await replaceAll(next);
      flash(`Imported ${fresh.length} rows${incoming.length - fresh.length ? `, skipped ${incoming.length - fresh.length} duplicates` : ''}.`);
    } catch {
      flash('That file could not be read. Use a PotholeWatch CSV or JSON export.');
    }
  }

  const arrow = (key: SortKey) => (sort.key === key ? <span className="arrow">{sort.desc ? '↓' : '↑'}</span> : null);

  return (
    <>
      <div className="page-head">
        <div>
          <div className="page-kicker">Complaint register</div>
          <h1 className="page-title">Every pothole, one spreadsheet</h1>
          <p className="page-sub">
            Who reported it, where, when, how bad, and with a photo — all in one table. Filter it, sort it, print it, or export
            it straight into Excel or Google Sheets.
          </p>
        </div>
        <div className="actions">
          <Link className="btn primary" to="/report">
            + File a complaint
          </Link>
        </div>
      </div>

      <div className="stats">
        <div className="stat">
          <div className="stat-label">Complaints</div>
          <div className="stat-value">{counts.total}</div>
          <div className="stat-note">{counts.reporters} reporters</div>
        </div>
        <div className="stat accent">
          <div className="stat-label">Still open</div>
          <div className="stat-value">{counts.open}</div>
          <div className="stat-note">Waiting on the council</div>
        </div>
        <div className="stat red">
          <div className="stat-label">Critical open</div>
          <div className="stat-value">{counts.critical}</div>
          <div className="stat-note">Dangerous right now</div>
        </div>
        <div className="stat green">
          <div className="stat-label">Repaired</div>
          <div className="stat-value">{counts.repaired}</div>
          <div className="stat-note">Closed out</div>
        </div>
      </div>

      {error && <div className="form-error">Storage problem: {error} New complaints will not survive a refresh.</div>}

      <section className="panel" aria-label="Complaint spreadsheet">
        <div className="toolbar">
          <div className="search">
            <input
              type="search"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Search name, road, landmark, phone…"
              aria-label="Search complaints"
            />
          </div>
          <select value={status} onChange={(event) => setStatus(event.target.value as 'all' | Status)} aria-label="Filter by status">
            <option value="all">All statuses</option>
            {STATUS_ORDER.map((value) => (
              <option key={value} value={value}>
                {STATUS_LABEL[value]}
              </option>
            ))}
          </select>
          <select
            value={severity}
            onChange={(event) => setSeverity(event.target.value as 'all' | Severity)}
            aria-label="Filter by severity"
          >
            <option value="all">All severities</option>
            {SEVERITY_ORDER.map((value) => (
              <option key={value} value={value}>
                {SEVERITY_LABEL[value]}
              </option>
            ))}
          </select>
          <span className="spacer" />
          <button className="btn small" type="button" onClick={exportCsv}>
            Export CSV
          </button>
          <button className="btn small" type="button" onClick={() => fileRef.current?.click()}>
            Import
          </button>
          <button className="btn small ghost" type="button" onClick={exportJson}>
            Backup JSON
          </button>
          <button className="btn small ghost" type="button" onClick={() => window.print()}>
            Print
          </button>
          <input
            ref={fileRef}
            type="file"
            accept=".csv,text/csv,.json,application/json"
            hidden
            onChange={(event) => {
              const file = event.target.files?.[0];
              if (file) void importFile(file);
              event.target.value = '';
            }}
          />
        </div>

        {loading ? (
          <div className="loading">Opening the register…</div>
        ) : filtered.length === 0 ? (
          <div className="empty">
            <h3>{rows.length === 0 ? 'The register is empty' : 'No complaints match those filters'}</h3>
            <p>
              {rows.length === 0
                ? 'File the first complaint and it will appear here with the reporter name, place, time and photo.'
                : 'Clear the search box or pick a different status.'}
            </p>
            <Link className="btn primary" to="/report">
              + File a complaint
            </Link>
          </div>
        ) : (
          <div className="table-wrap">
            <table className="sheet">
              <thead>
                <tr>
                  {COLUMNS.map((column) => (
                    <th key={column.key} scope="col" onClick={() => toggleSort(column.key)}>
                      {column.label}
                      {arrow(column.key)}
                    </th>
                  ))}
                  <th scope="col" onClick={() => toggleSort('reporterName')}>
                    Phone
                  </th>
                  <th scope="col">Type</th>
                  <th scope="col">Photo</th>
                  <th scope="col">Update status</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((row) => (
                  <tr
                    key={row.id}
                    onClick={() => navigate(`/c/${row.id}`)}
                    tabIndex={0}
                    onKeyDown={(event) => {
                      if (event.key === 'Enter') navigate(`/c/${row.id}`);
                    }}
                  >
                    <td>
                      <span className="ref">{row.ref}</span>
                    </td>
                    <td title={formatDateTime(row.createdAt)}>
                      <span className="cell-strong">{timeAgo(row.createdAt)}</span>
                      <span className="mono" style={{ display: 'block' }}>
                        {formatDateTime(row.createdAt)}
                      </span>
                    </td>
                    <td>
                      <span className="cell-strong">{row.reporterName}</span>
                    </td>
                    <td>{row.district}</td>
                    <td>
                      <span className="cell-strong">{row.road}</span>
                      <span className="cell-trunc mono" title={row.landmark}>
                        {row.landmark || '—'}
                      </span>
                    </td>
                    <td>
                      <SeverityBadge severity={row.severity} />
                    </td>
                    <td>{STATUS_LABEL[row.status]}</td>
                    <td className="mono">{row.reporterPhone || '—'}</td>
                    <td>{HAZARD_LABEL[row.hazardType]}</td>
                    <td>
                      <PhotoCell row={row} />
                    </td>
                    <td onClick={(event) => event.stopPropagation()}>
                      <select
                        className="status-select"
                        value={row.status}
                        aria-label={`Status for ${row.ref}`}
                        onChange={(event) => void updateComplaint(row.id, { status: event.target.value as Status })}
                      >
                        {STATUS_ORDER.map((value) => (
                          <option key={value} value={value}>
                            {STATUS_LABEL[value]}
                          </option>
                        ))}
                      </select>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        <div className="table-foot">
          <span>
            {filtered.length} of {rows.length} complaints
          </span>
          <span>·</span>
          <span>Columns: {CSV_HEADERS.length} in the CSV export</span>
          <span className="spacer" />
          <button
            className="btn small ghost"
            type="button"
            onClick={() => {
              if (window.confirm('Replace everything in this browser with the demo register?')) {
                void resetToDemo();
                flash('Demo register restored.');
              }
            }}
          >
            Reset demo data
          </button>
        </div>
      </section>

      <div className="note" style={{ marginTop: 14 }}>
        <span>
          <strong>No server, no bill.</strong> This page is a static GitHub Pages site. Complaints are saved in this browser
          (IndexedDB) — export CSV to hand the sheet to a council office, or share the JSON backup with a neighbour and import it
          on their phone.
        </span>
      </div>

      {toast && <div className="toast">{toast}</div>}
    </>
  );
}
