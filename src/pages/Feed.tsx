import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import PostCard from '../components/PostCard';
import { isConfigured } from '../config';
import { api, SEVERITY_LABEL, SEVERITY_ORDER, track } from '../lib/api';
import type { FeedStats, Post, Severity } from '../lib/api';
import { DISTRICT_NAMES } from '../lib/places';
import { useSession } from '../lib/session';

const EMPTY_STATS: FeedStats = { total: 0, verified: 0, repaired: 0, pending: 0, likes: 0, districts: 0 };

export default function Feed() {
  const { token } = useSession();
  const [posts, setPosts] = useState<Post[]>([]);
  const [stats, setStats] = useState<FeedStats>(EMPTY_STATS);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [district, setDistrict] = useState('all');
  const [severity, setSeverity] = useState<'all' | Severity>('all');
  const [query, setQuery] = useState('');

  const load = useCallback(async () => {
    if (!isConfigured()) {
      setLoading(false);
      return;
    }
    try {
      const data = await api.listPosts(token ?? undefined);
      setPosts(data.posts);
      setStats(data.stats ?? EMPTY_STATS);
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not load reports.');
    } finally {
      setLoading(false);
    }
  }, [token]);

  useEffect(() => {
    setLoading(true);
    void load();
    const timer = window.setInterval(() => void load(), 20_000);
    return () => window.clearInterval(timer);
  }, [load]);

  useEffect(() => {
    if (!isConfigured()) return;
    try {
      if (window.sessionStorage.getItem('potholewatch.seenFeed')) return;
      window.sessionStorage.setItem('potholewatch.seenFeed', '1');
    } catch {
      /* storage blocked: still log once for this render */
    }
    track('feed.open', token ?? undefined);
  }, [token]);

  const onLike = useCallback((id: string, likes: number, liked: boolean) => {
    setPosts((prev) => prev.map((post) => (post.id === id ? { ...post, likes, liked } : post)));
  }, []);

  const filtered = useMemo(() => {
    const needle = query.trim().toLowerCase();
    return posts.filter((post) => {
      if (district !== 'all' && post.district !== district) return false;
      if (severity !== 'all' && post.severity !== severity) return false;
      if (!needle) return true;
      return [post.place, post.road, post.taluk, post.district, post.description, post.reporterName].join(' ').toLowerCase().includes(needle);
    });
  }, [posts, district, severity, query]);

  const ranked = useMemo(
    () =>
      [...posts]
        .sort((a, b) => b.likes * 3 + (b.severity === 'critical' ? 3 : b.severity === 'medium' ? 2 : 1) - (a.likes * 3 + (a.severity === 'critical' ? 3 : a.severity === 'medium' ? 2 : 1)))
        .slice(0, 3),
    [posts],
  );

  return (
    <>
      <div className="hud-strip" aria-hidden="true">
        <span className="hud-live">
          <i /> live grid
        </span>
        <span>kerala · 14 sectors</span>
        <span>neural photo verify</span>
        <span>email-gated identities</span>
        <span className="hud-scan">scanning 24/7</span>
      </div>

      <section className="hero">
        <div className="hero-copy">
          <div className="page-kicker">Kerala · community verified</div>
          <h1 className="page-title">
            Report a pothole. <span className="hero-accent">Everyone sees it.</span>
          </h1>
          <p className="page-sub">
            Photo evidence, exact coordinates and a timestamp — screened by AI for authenticity, then ranked by the people who
            ride past it. One live register for all 14 districts.
          </p>
          <div className="actions" style={{ marginTop: 14 }}>
            <Link className="btn primary" to="/report">
              Report a pothole
            </Link>
            <Link className="btn ghost" to="/login">
              Sign in with email
            </Link>
          </div>
        </div>
        <div className="hero-stats">
          <div>
            <span>{stats.total}</span>
            <small>reports</small>
          </div>
          <div>
            <span>{stats.verified}</span>
            <small>verified</small>
          </div>
          <div>
            <span>{stats.districts}/14</span>
            <small>districts</small>
          </div>
          <div>
            <span>{stats.likes}</span>
            <small>backings</small>
          </div>
        </div>
      </section>

      {error && <div className="form-error">{error}</div>}


      {ranked.length > 0 && (
        <>
          <div className="section-head">
            <h2>Most backed this month</h2>
            <p>Ranked by community backings, severity and how long the hazard has stayed open.</p>
          </div>
          <div className="post-grid top-posts">
            {ranked.map((post, index) => (
              <PostCard key={post.id} post={post} rank={index + 1} onLike={onLike} />
            ))}
          </div>
        </>
      )}

      <div className="section-head">
        <h2>Latest reports</h2>
        <p>{loading ? 'Loading…' : `${filtered.length} of ${posts.length} reports`}</p>
      </div>

      <div className="toolbar filters">
        <div className="search">
          <input
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Search place, road, district…"
            aria-label="Search reports"
          />
        </div>
        <select value={district} onChange={(event) => setDistrict(event.target.value)} aria-label="Filter by district">
          <option value="all">All districts</option>
          {DISTRICT_NAMES.map((name) => (
            <option key={name} value={name}>
              {name}
            </option>
          ))}
        </select>
        <select value={severity} onChange={(event) => setSeverity(event.target.value as 'all' | Severity)} aria-label="Filter by severity">
          <option value="all">All severities</option>
          {SEVERITY_ORDER.map((value) => (
            <option key={value} value={value}>
              {SEVERITY_LABEL[value]}
            </option>
          ))}
        </select>
      </div>

      {filtered.length === 0 ? (
        <div className="empty">
          <h3>{loading ? 'Loading reports…' : posts.length === 0 ? 'No reports yet' : 'Nothing matches those filters'}</h3>
          <p>
            {posts.length === 0
              ? 'Be the first: file a pothole with a photo and it appears here after the AI and moderator check.'
              : 'Try a different district or clear the search.'}
          </p>
          <Link className="btn primary" to="/report">
            Report a pothole
          </Link>
        </div>
      ) : (
        <div className="post-grid">
          {filtered.map((post) => (
            <PostCard key={post.id} post={post} onLike={onLike} />
          ))}
        </div>
      )}
    </>
  );
}
