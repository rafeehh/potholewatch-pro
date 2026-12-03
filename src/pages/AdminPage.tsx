import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { api, HAZARD_LABEL, SEVERITY_LABEL, STATUS_ORDER, STATUS_LABEL } from '../lib/api';
import type { Post, PostStatus } from '../lib/api';
import { formatDateTime } from '../lib/format';
import { useSession } from '../lib/session';

const CSV_HEADERS = [
  'ID', 'Reported at', 'Reporter', 'Email', 'District', 'Taluk', 'Place', 'Road', 'Hazard', 'Severity',
  'Description', 'Latitude', 'Longitude', 'AI verdict', 'AI confidence', 'AI reason', 'Status', 'Backings', 'Moderator note',
];

function csvCell(value: string): string {
  return /[",\n\r]/.test(value) ? `"${value.replace(/"/g, '""')}"` : value;
}

export default function AdminPage() {
  const { user, token } = useSession();
  const [posts, setPosts] = useState<Post[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [filter, setFilter] = useState<'all' | PostStatus>('all');
  const [query, setQuery] = useState('');
  const [savingId, setSavingId] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!token) return;
    try {
      const data = await api.adminList(token);
      setPosts(data.posts);
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not load the register.');
    } finally {
      setLoading(false);
    }
  }, [token]);

  useEffect(() => {
    void load();
  }, [load]);

  const filtered = useMemo(() => {
    const needle = query.trim().toLowerCase();
    return posts.filter((post) => {
      if (filter !== 'all' && post.status !== filter) return false;
      if (!needle) return true;
      return [post.id, post.place, post.road, post.district, post.reporterName, post.reporterEmail, post.description].join(' ').toLowerCase().includes(needle);
    });
  }, [posts, filter, query]);

  async function update(post: Post, status: PostStatus, note: string) {
    if (!token) return;
    setSavingId(post.id);
    try {
      const result = await api.adminUpdate(token, post.id, status, note);
      setPosts((prev) => prev.map((item) => (item.id === post.id ? result.post : item)));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save that change.');
    } finally {
      setSavingId(null);
    }
  }

  function exportCsv() {
    const rows = filtered.map((post) => [
      post.id, post.createdAt, post.reporterName, post.reporterEmail, post.district, post.taluk, post.place, post.road,
      HAZARD_LABEL[post.hazardType], SEVERITY_LABEL[post.severity], post.description,
      post.lat === null ? '' : String(post.lat), post.lng === null ? '' : String(post.lng),
      post.ai.verdict, String(post.ai.confidence), post.ai.reason, STATUS_LABEL[post.status], String(post.likes), post.adminNote,
    ]);
    const csv = [CSV_HEADERS, ...rows].map((row) => row.map(csvCell).join(',')).join('\r\n');
    const blob = new Blob([`\uFEFF${csv}`], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `potholewatch-kerala-${new Date().toISOString().slice(0, 10)}.csv`;
    link.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  if (!user) {
    return (
      <div className="auth-wrap">
        <section className="auth-card">
          <div className="page-kicker">Authenticator</div>
          <h1 className="page-title">Moderator sign in</h1>
          <p className="page-sub">This spreadsheet view is limited to the admin emails configured in Apps Script.</p>
          <Link className="btn primary" to="/login" style={{ marginTop: 14 }}>
            Sign in
          </Link>
        </section>
      </div>
    );
  }

  if (!user.isAdmin) {
    return (
      <div className="empty">
        <h3>Not a moderator account</h3>
        <p>
          {user.email} can file and back reports but cannot open the register. Add the address to <code>ADMIN_EMAILS</code> in the
          Apps Script project settings to grant access.
        </p>
        <Link className="btn primary" to="/">
          Back to the feed
        </Link>
      </div>
    );
  }

  return (
    <>
      <div className="page-head">
        <div>
          <div className="page-kicker">Authenticator · moderators only</div>
          <h1 className="page-title">Complaint register</h1>
          <p className="page-sub">
            The same rows your Google Sheet holds, with the AI verdict and the reporter's email. Verify, repair or reject, and the
            public feed updates on its next refresh.
          </p>
        </div>
        <div className="actions">
          <button className="btn small" type="button" onClick={exportCsv}>
            Export CSV
          </button>
          <button className="btn small ghost" type="button" onClick={() => void load()}>
            Refresh
          </button>
        </div>
      </div>

      {error && <div className="form-error">{error}</div>}

      <div className="toolbar filters">
        <div className="search">
          <input
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Search place, email, reporter…"
            aria-label="Search register"
          />
        </div>
        <select value={filter} onChange={(event) => setFilter(event.target.value as 'all' | PostStatus)} aria-label="Filter by status">
          <option value="all">All statuses</option>
          {STATUS_ORDER.map((status) => (
            <option key={status} value={status}>
              {STATUS_LABEL[status]}
            </option>
          ))}
        </select>
      </div>

      <section className="panel">
        {loading ? (
          <div className="loading">Loading the register…</div>
        ) : filtered.length === 0 ? (
          <div className="empty">
            <h3>Nothing here yet</h3>
            <p>Reports appear here the moment someone files one.</p>
          </div>
        ) : (
          <div className="table-wrap">
            <table className="sheet">
              <thead>
                <tr>
                  <th>ID</th>
                  <th>Reported</th>
                  <th>Reporter</th>
                  <th>Place</th>
                  <th>District / taluk</th>
                  <th>Severity</th>
                  <th>AI</th>
                  <th>Backings</th>
                  <th>Status</th>
                  <th>Note</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((post) => (
                  <tr key={post.id}>
                    <td>
                      <Link className="ref" to={`/post/${post.id}`}>
                        {post.id}
                      </Link>
                    </td>
                    <td className="mono">{formatDateTime(post.createdAt)}</td>
                    <td>
                      <span className="cell-strong">{post.reporterName}</span>
                      <span className="mono" style={{ display: 'block' }}>
                        {post.reporterEmail}
                      </span>
                    </td>
                    <td>
                      <span className="cell-strong">{post.place}</span>
                      <span className="mono" style={{ display: 'block' }}>
                        {post.road}
                      </span>
                    </td>
                    <td>
                      {post.district}
                      <span className="mono" style={{ display: 'block' }}>
                        {post.taluk}
                      </span>
                    </td>
                    <td>
                      <span className={`badge badge-${post.severity}`}>{SEVERITY_LABEL[post.severity]}</span>
                    </td>
                    <td>
                      <span className={`ai-chip ai-${post.ai.verdict}`} title={post.ai.reason}>
                        {post.ai.verdict}
                      </span>
                      <span className="mono" style={{ display: 'block' }}>
                        {Math.round(post.ai.confidence * 100)}%
                      </span>
                    </td>
                    <td className="mono">{post.likes}</td>
                    <td>
                      <select
                        className="status-select"
                        value={post.status}
                        disabled={savingId === post.id}
                        onChange={(event) => void update(post, event.target.value as PostStatus, post.adminNote)}
                        aria-label={`Status for ${post.id}`}
                      >
                        {STATUS_ORDER.map((status) => (
                          <option key={status} value={status}>
                            {STATUS_LABEL[status]}
                          </option>
                        ))}
                      </select>
                    </td>
                    <td>
                      <input
                        className="input"
                        style={{ minWidth: 150 }}
                        defaultValue={post.adminNote}
                        placeholder="Add a note"
                        aria-label={`Note for ${post.id}`}
                        onBlur={(event) => {
                          if (event.target.value !== post.adminNote) void update(post, post.status, event.target.value);
                        }}
                      />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <div className="table-foot">
          <span>
            {filtered.length} of {posts.length} reports
          </span>
          <span>·</span>
          <span>Everything here is also in your Google Sheet</span>
        </div>
      </section>
    </>
  );
}
