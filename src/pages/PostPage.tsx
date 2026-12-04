import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { api, HAZARD_LABEL, SEVERITY_LABEL, STATUS_LABEL, track } from '../lib/api';
import type { Post } from '../lib/api';
import { coords, formatDateTime, timeAgo } from '../lib/format';
import { useSession } from '../lib/session';

const AI_TEXT: Record<Post['ai']['verdict'], string> = {
  real: 'The AI check found a real, camera-taken photo of a road hazard.',
  suspicious: 'The AI could not confirm this is a live camera photo, so a moderator reviews it.',
  generated: 'The AI flagged this image as generated, edited or a screenshot. It is not shown on the feed.',
  unchecked: 'The AI check could not run for this report.',
};

export default function PostPage() {
  const { id } = useParams<{ id: string }>();
  const { token } = useSession();
  const [post, setPost] = useState<Post | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const viewed = useRef<string | null>(null);

  const load = useCallback(async () => {
    if (!id) return;
    try {
      const data = await api.getPost(id, token ?? undefined);
      setPost(data.post);
      setError(null);
      if (viewed.current !== id) {
        viewed.current = id;
        track('post.view', token ?? undefined, id);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not load this report.');
    } finally {
      setLoading(false);
    }
  }, [id, token]);

  useEffect(() => {
    void load();
  }, [load]);

  async function like() {
    if (!post) return;
    if (!token) return;
    setBusy(true);
    try {
      const result = await api.like(post.id, token);
      setPost({ ...post, likes: result.likes, liked: result.liked });
    } finally {
      setBusy(false);
    }
  }

  if (loading) return <div className="loading">Loading report…</div>;
  if (error || !post) {
    return (
      <div className="empty">
        <h3>Report not available</h3>
        <p>{error ?? 'This report may have been removed.'}</p>
        <Link className="btn primary" to="/">
          Back to the feed
        </Link>
      </div>
    );
  }

  const maps = post.lat !== null && post.lng !== null ? `https://www.google.com/maps/search/?api=1&query=${post.lat},${post.lng}` : null;

  return (
    <>
      <div className="breadcrumb">
        <Link to="/">Feed</Link> / <span>{post.place}, {post.district}</span>
      </div>

      <div className="detail-grid">
        <section className="card">
          <img className="detail-photo" src={post.photoUrl} alt={`${HAZARD_LABEL[post.hazardType]} at ${post.place}`} />
          <div className="row-between" style={{ marginTop: 14 }}>
            <div className="actions">
              <span className={`badge badge-${post.severity}`}>{SEVERITY_LABEL[post.severity]}</span>
              <span className={`badge badge-${post.status === 'repaired' ? 'repaired' : post.status === 'verified' ? 'verified' : post.status === 'pending' ? 'new' : 'rejected'}`}>
                {STATUS_LABEL[post.status]}
              </span>
              <span className="post-time">{timeAgo(post.createdAt)}</span>
            </div>
            <button
              className={`like-button${post.liked ? ' liked' : ''}`}
              type="button"
              onClick={() => (token ? void like() : (window.location.hash = '#/login'))}
              disabled={busy}
            >
              {post.liked ? '♥' : '♡'} {post.likes} {post.likes === 1 ? 'person backs this' : 'people back this'}
            </button>
          </div>

          <h1 className="page-title" style={{ marginTop: 16, fontSize: '1.7rem' }}>
            {HAZARD_LABEL[post.hazardType]} at {post.place}
          </h1>
          <p className="post-where" style={{ marginTop: 6 }}>
            {post.road ? `${post.road} · ` : ''}
            {post.taluk}, {post.district}, Kerala
          </p>
          <p style={{ lineHeight: 1.7, marginTop: 14 }}>{post.description}</p>

          <dl className="facts" style={{ marginTop: 20 }}>
            <div>
              <dt>Reported by</dt>
              <dd>{post.reporterName}</dd>
            </div>
            <div>
              <dt>Reported at</dt>
              <dd>{formatDateTime(post.createdAt)}</dd>
            </div>
            <div>
              <dt>District / taluk</dt>
              <dd>{post.district} · {post.taluk}</dd>
            </div>
            <div>
              <dt>Coordinates</dt>
              <dd className="mono">{coords(post.lat, post.lng)}</dd>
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
          <div className={`card ai-card ai-${post.ai.verdict}`}>
            <h2 className="section-title" style={{ marginTop: 0 }}>
              AI photo check
            </h2>
            <div className="ai-verdict">
              {post.ai.verdict === 'real' ? '✓ Real photo' : post.ai.verdict === 'generated' ? '✕ Rejected' : post.ai.verdict === 'suspicious' ? '? Needs review' : '— Not checked'}
            </div>
            <p className="hint" style={{ marginTop: 6 }}>
              Confidence {Math.round(post.ai.confidence * 100)}%
            </p>
            <p style={{ fontSize: '0.86rem', lineHeight: 1.6, color: '#cfdaf0' }}>{post.ai.reason || AI_TEXT[post.ai.verdict]}</p>
            <p className="hint">AI checks are advisory: a moderator makes the final call.</p>
          </div>

          {post.adminNote && (
            <div className="card">
              <h2 className="section-title" style={{ marginTop: 0 }}>
                Moderator note
              </h2>
              <p style={{ fontSize: '0.88rem', color: '#cfdaf0' }}>{post.adminNote}</p>
            </div>
          )}

          <div className="card">
            <h2 className="section-title" style={{ marginTop: 0 }}>
              Seen this too?
            </h2>
            <p className="hint" style={{ marginTop: 0 }}>
              Sign in and back the report. Reports with more backings rise to the top of the feed and into the council queue.
            </p>
            <Link className="btn small" to={token ? '/report' : '/login'}>
              {token ? 'Report another hazard' : 'Sign in to back it'}
            </Link>
          </div>
        </aside>
      </div>
    </>
  );
}
