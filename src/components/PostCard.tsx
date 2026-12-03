import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { api, HAZARD_LABEL, SEVERITY_LABEL } from '../lib/api';
import type { Post } from '../lib/api';
import { useSession } from '../lib/session';
import { timeAgo } from '../lib/format';

const AI_LABEL: Record<Post['ai']['verdict'], string> = {
  real: 'Photo verified',
  suspicious: 'Photo unconfirmed',
  generated: 'Photo rejected by AI',
  unchecked: 'Photo not checked',
};

export default function PostCard({ post, rank, onLike }: { post: Post; rank?: number; onLike: (id: string, likes: number, liked: boolean) => void }) {
  const { token } = useSession();
  const navigate = useNavigate();
  const [busy, setBusy] = useState(false);

  async function like() {
    if (!token) {
      navigate('/login');
      return;
    }
    setBusy(true);
    try {
      const result = await api.like(post.id, token);
      onLike(post.id, result.likes, result.liked);
    } catch {
      /* leave the count as-is */
    } finally {
      setBusy(false);
    }
  }

  return (
    <article className="post-card">
      <div className="post-media">
        <img src={post.photoUrl} alt={`${HAZARD_LABEL[post.hazardType]} reported at ${post.place}, ${post.district}`} loading="lazy" />
        {typeof rank === 'number' && <span className="rank-chip">#{rank}</span>}
        <button
          className={`like-chip${post.liked ? ' liked' : ''}`}
          type="button"
          onClick={like}
          disabled={busy}
          aria-pressed={post.liked}
          aria-label={post.liked ? 'Remove your support' : 'I face this too'}
        >
          <span aria-hidden="true">{post.liked ? '♥' : '♡'}</span> {post.likes}
        </button>
        <span className={`ai-chip ai-${post.ai.verdict}`} title={post.ai.reason || AI_LABEL[post.ai.verdict]}>
          {post.ai.verdict === 'real' ? 'AI ✓' : post.ai.verdict === 'generated' ? 'AI ✕' : 'AI ?'}
        </span>
      </div>
      <div className="post-body">
        <div className="post-badges">
          <span className={`badge badge-${post.severity}`}>{SEVERITY_LABEL[post.severity]}</span>
          {post.status === 'repaired' ? (
            <span className="badge badge-repaired">Repaired</span>
          ) : post.status === 'verified' ? (
            <span className="badge badge-verified">Verified</span>
          ) : post.status === 'pending' ? (
            <span className="badge badge-new">Pending</span>
          ) : (
            <span className="badge badge-rejected">Rejected</span>
          )}
          <span className="post-time">{timeAgo(post.createdAt)}</span>
        </div>
        <h3 className="post-title">
          <Link to={`/post/${post.id}`}>
            {HAZARD_LABEL[post.hazardType]} at {post.place || post.road}
          </Link>
        </h3>
        <p className="post-where">
          {post.road ? `${post.road} · ` : ''}
          {post.taluk}, {post.district}
        </p>
        <p className="post-desc">{post.description}</p>
        <div className="post-foot">
          <span>{post.reporterName}</span>
          <span aria-hidden="true">·</span>
          <span>{AI_LABEL[post.ai.verdict]}</span>
        </div>
      </div>
    </article>
  );
}
