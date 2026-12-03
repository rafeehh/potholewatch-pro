import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { SeverityBadge, StatusBadge } from '../components/badges';
import { deleteComplaint, updateComplaint } from '../lib/register';
import { useRegister } from '../lib/useRegister';
import { coords, formatDateTime, mapsLink, timeAgo } from '../lib/sheet';
import type { Status } from '../lib/types';
import { HAZARD_LABEL, SEVERITY_HINT, SEVERITY_LABEL, STATUS_LABEL, STATUS_ORDER } from '../lib/types';

export default function ComplaintPage() {
  const { id } = useParams<{ id: string }>();
  const { rows, loading } = useRegister();
  const navigate = useNavigate();
  const row = rows.find((item) => item.id === id);
  const [notes, setNotes] = useState('');
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    setNotes(row?.notes ?? '');
  }, [row?.id, row?.notes]);

  if (loading) return <div className="loading">Opening the register…</div>;

  if (!row) {
    return (
      <div className="empty">
        <h3>That complaint is not in this browser</h3>
        <p>The register only holds rows saved on this device. Import a backup or open a complaint from the register.</p>
        <Link className="btn primary" to="/">
          Back to the register
        </Link>
      </div>
    );
  }

  const maps = mapsLink(row);

  async function onStatus(status: Status) {
    await updateComplaint(row!.id, { status });
    setSaved(true);
    window.setTimeout(() => setSaved(false), 2000);
  }

  async function copySummary() {
    const text = [
      `${row!.ref} · ${HAZARD_LABEL[row!.hazardType]} · ${SEVERITY_LABEL[row!.severity]}`,
      `${row!.road}${row!.landmark ? ` (${row!.landmark})` : ''}, ${row!.district}`,
      `Reported by ${row!.reporterName}${row!.reporterPhone ? ` · ${row!.reporterPhone}` : ''} on ${formatDateTime(row!.createdAt)}`,
      coords(row!),
      row!.description,
    ].join('\n');
    try {
      await navigator.clipboard.writeText(text);
      setSaved(true);
      window.setTimeout(() => setSaved(false), 2000);
    } catch {
      window.alert('Copy is blocked in this browser. Select the text and copy it manually.');
    }
  }

  return (
    <>
      <div className="breadcrumb">
        <Link to="/">Register</Link> / <span>{row.ref}</span>
      </div>

      <div className="page-head">
        <div>
          <div className="page-kicker">
            {HAZARD_LABEL[row.hazardType]} · {timeAgo(row.createdAt)}
          </div>
          <h1 className="page-title">
            {row.road} <span style={{ color: 'var(--muted-2)', fontSize: '0.55em' }}>{row.ref}</span>
          </h1>
          <div className="actions" style={{ marginTop: 10 }}>
            <SeverityBadge severity={row.severity} />
            <StatusBadge status={row.status} />
            <span className="hint">{SEVERITY_HINT[row.severity]}</span>
          </div>
        </div>
        <div className="actions">
          <button className="btn small" type="button" onClick={() => void copySummary()}>
            Copy details
          </button>
          <Link className="btn small ghost" to="/">
            Back to register
          </Link>
        </div>
      </div>

      <div className="detail-grid">
        <section className="card">
          {row.photo ? (
            <img className="detail-photo" src={row.photo} alt={`Evidence for ${row.ref}`} />
          ) : (
            <div className="detail-photo-empty">No photo was attached to this complaint.</div>
          )}

          <h2 className="section-title">Complaint</h2>
          <p style={{ margin: 0, lineHeight: 1.65, color: '#dbe5f7' }}>{row.description}</p>

          <h2 className="section-title">Details</h2>
          <dl className="facts">
            <div>
              <dt>Reference</dt>
              <dd className="mono">{row.ref}</dd>
            </div>
            <div>
              <dt>Reported by</dt>
              <dd>{row.reporterName}</dd>
            </div>
            <div>
              <dt>Phone</dt>
              <dd className="mono">{row.reporterPhone || '—'}</dd>
            </div>
            <div>
              <dt>Reported at</dt>
              <dd>{formatDateTime(row.createdAt)}</dd>
            </div>
            <div>
              <dt>District</dt>
              <dd>{row.district}</dd>
            </div>
            <div>
              <dt>Road</dt>
              <dd>{row.road}</dd>
            </div>
            <div>
              <dt>Landmark</dt>
              <dd>{row.landmark || '—'}</dd>
            </div>
            <div>
              <dt>Hazard type</dt>
              <dd>{HAZARD_LABEL[row.hazardType]}</dd>
            </div>
            <div>
              <dt>Severity</dt>
              <dd>
                {SEVERITY_LABEL[row.severity]} · {SEVERITY_HINT[row.severity]}
              </dd>
            </div>
            <div>
              <dt>GPS</dt>
              <dd className="mono">{coords(row)}</dd>
            </div>
            <div>
              <dt>Last updated</dt>
              <dd>{formatDateTime(row.updatedAt)}</dd>
            </div>
            {maps && (
              <div>
                <dt>Map</dt>
                <dd>
                  <a href={maps} target="_blank" rel="noreferrer">
                    Open in Google Maps →
                  </a>
                </dd>
              </div>
            )}
          </dl>
        </section>

        <aside className="stack">
          <div className="card">
            <h2 className="section-title" style={{ marginTop: 0 }}>
              Status
            </h2>
            <div className="field">
              <select value={row.status} onChange={(event) => void onStatus(event.target.value as Status)}>
                {STATUS_ORDER.map((status) => (
                  <option key={status} value={status}>
                    {STATUS_LABEL[status]}
                  </option>
                ))}
              </select>
              <span className="hint">Move it along as the repair progresses — the change saves immediately.</span>
            </div>
          </div>

          <div className="card">
            <h2 className="section-title" style={{ marginTop: 0 }}>
              Council notes
            </h2>
            <div className="field">
              <textarea
                value={notes}
                onChange={(event) => setNotes(event.target.value)}
                placeholder="Crew assigned, patched on…, why it was rejected…"
                maxLength={700}
              />
            </div>
            <div className="actions" style={{ marginTop: 10 }}>
              <button
                className="btn small primary"
                type="button"
                onClick={() => {
                  void updateComplaint(row.id, { notes });
                  setSaved(true);
                  window.setTimeout(() => setSaved(false), 2000);
                }}
                disabled={notes === row.notes}
              >
                Save note
              </button>
              {saved && <span className="hint">Saved.</span>}
            </div>
          </div>

          <div className="card">
            <h2 className="section-title" style={{ marginTop: 0 }}>
              Danger zone
            </h2>
            <p className="hint" style={{ marginTop: 0 }}>
              Deleting removes this complaint from this browser only. Export a backup first if you need it.
            </p>
            <button
              className="btn small danger"
              type="button"
              onClick={() => {
                if (window.confirm(`Delete ${row.ref} permanently from this browser?`)) {
                  void deleteComplaint(row.id);
                  navigate('/');
                }
              }}
            >
              Delete complaint
            </button>
          </div>
        </aside>
      </div>
    </>
  );
}
