import { useEffect, useMemo, useRef, useState } from 'react';
import type { ChangeEvent, FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { api, HAZARD_LABEL, HAZARD_ORDER, SEVERITY_LABEL, SEVERITY_ORDER, track } from '../lib/api';
import type { HazardType, Severity } from '../lib/api';
import { compressPhoto, readPosition } from '../lib/photo';
import { DISTRICT_NAMES, taluksFor, townsFor } from '../lib/places';
import { useSession } from '../lib/session';

interface FormState {
  reporterName: string;
  district: string;
  taluk: string;
  place: string;
  road: string;
  hazardType: HazardType;
  severity: Severity;
  description: string;
  lat: string;
  lng: string;
  accuracy: string;
}

export default function ReportPage() {
  const { user, token } = useSession();
  const navigate = useNavigate();
  const fileRef = useRef<HTMLInputElement>(null);
  const [form, setForm] = useState<FormState>(() => ({
    reporterName: user?.name ?? '',
    district: 'Ernakulam',
    taluk: '',
    place: '',
    road: '',
    hazardType: 'pothole',
    severity: 'medium',
    description: '',
    lat: '',
    lng: '',
    accuracy: '',
  }));
  const [photo, setPhoto] = useState<string | null>(null);
  const [photoBusy, setPhotoBusy] = useState(false);
  const [locating, setLocating] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [message, setMessage] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const taluks = useMemo(() => taluksFor(form.district), [form.district]);
  const towns = useMemo(() => townsFor(form.district), [form.district]);

  useEffect(() => {
    track('report.open', token ?? undefined);
  }, [token]);

  function set<K extends keyof FormState>(key: K, value: FormState[K]) {
    setForm((prev) => {
      if (key === 'district') return { ...prev, district: String(value), taluk: '', place: '' };
      return { ...prev, [key]: value };
    });
    setErrors((prev) => ({ ...prev, [key]: '' }));
  }

  async function onPhoto(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    setPhotoBusy(true);
    setMessage(null);
    try {
      setPhoto(await compressPhoto(file));
    } catch (err) {
      setMessage(err instanceof Error ? err.message : 'Could not read that photo.');
    } finally {
      setPhotoBusy(false);
    }
  }

  async function onLocate() {
    setLocating(true);
    setMessage(null);
    try {
      const position = await readPosition();
      setForm((prev) => ({
        ...prev,
        lat: String(position.lat),
        lng: String(position.lng),
        accuracy: String(position.accuracy),
      }));
    } catch (err) {
      setMessage(err instanceof Error ? err.message : 'Could not read the GPS position.');
    } finally {
      setLocating(false);
    }
  }

  function validate(): boolean {
    const next: Record<string, string> = {};
    if (form.reporterName.trim().length < 2) next.reporterName = 'Add your name.';
    if (!DISTRICT_NAMES.includes(form.district)) next.district = 'Choose a Kerala district.';
    if (!taluks.includes(form.taluk)) next.taluk = 'Choose the taluk (sub-district).';
    if (form.place.trim().length < 2) next.place = 'Name the town or locality.';
    if (form.description.trim().length < 15) next.description = 'Describe the hazard in at least 15 characters.';
    if (!photo) next.photo = 'A live photo is required — it is how the AI check proves the hazard is real.';
    setErrors(next);
    return Object.keys(next).length === 0;
  }

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    if (!validate() || !token) return;
    setSubmitting(true);
    setMessage(null);
    try {
      const lat = Number.parseFloat(form.lat);
      const lng = Number.parseFloat(form.lng);
      const accuracy = Number.parseFloat(form.accuracy);
      const result = await api.create(token, {
        reporterName: form.reporterName.trim(),
        district: form.district,
        taluk: form.taluk,
        place: form.place.trim(),
        road: form.road.trim(),
        hazardType: form.hazardType,
        severity: form.severity,
        description: form.description.trim(),
        lat: Number.isFinite(lat) ? lat : null,
        lng: Number.isFinite(lng) ? lng : null,
        accuracy: Number.isFinite(accuracy) ? Math.round(accuracy) : null,
        photo: photo!,
      });
      navigate(`/post/${result.post.id}`);
    } catch (err) {
      setMessage(err instanceof Error ? err.message : 'Could not file the report.');
      setSubmitting(false);
    }
  }

  if (!user) {
    return (
      <div className="auth-wrap">
        <section className="auth-card">
          <div className="page-kicker">Sign in required</div>
          <h1 className="page-title">Verify your email to report</h1>
          <p className="page-sub">
            Reports carry a real person's name and a real photo, so every submission needs a verified email. It takes one code and
            about thirty seconds.
          </p>
          <div className="actions" style={{ marginTop: 16 }}>
            <Link className="btn primary" to="/login">
              Sign in with email
            </Link>
            <Link className="btn ghost" to="/">
              Back to the feed
            </Link>
          </div>
        </section>
      </div>
    );
  }

  return (
    <>
      <div className="page-head">
        <div>
          <div className="page-kicker">New report · Kerala</div>
          <h1 className="page-title">Report a road hazard</h1>
          <p className="page-sub">
            One photo, the exact place and what is wrong. The AI check runs before your report appears, and moderators can still
            reject anything fake or duplicated.
          </p>
        </div>
      </div>

      <form className="form-panel" onSubmit={onSubmit} noValidate>
        <div className="form-grid">
          <div className={`field${errors.reporterName ? ' invalid' : ''}`}>
            <label htmlFor="name">
              Your name <span>*</span>
            </label>
            <input id="name" value={form.reporterName} onChange={(event) => set('reporterName', event.target.value)} autoComplete="name" />
            {errors.reporterName ? <span className="hint">{errors.reporterName}</span> : <span className="hint">Shown publicly with the report.</span>}
          </div>

          <div className="field">
            <label>Signed in as</label>
            <input value={user.email} readOnly aria-readonly="true" />
            <span className="hint">Verified email — never shown on the public feed.</span>
          </div>

          <div className={`field${errors.district ? ' invalid' : ''}`}>
            <label htmlFor="district">
              District <span>*</span>
            </label>
            <select id="district" value={form.district} onChange={(event) => set('district', event.target.value)}>
              {DISTRICT_NAMES.map((district) => (
                <option key={district} value={district}>
                  {district}
                </option>
              ))}
            </select>
          </div>

          <div className={`field${errors.taluk ? ' invalid' : ''}`}>
            <label htmlFor="taluk">
              Taluk (sub-district) <span>*</span>
            </label>
            <select id="taluk" value={form.taluk} onChange={(event) => set('taluk', event.target.value)}>
              <option value="">Choose a taluk</option>
              {taluks.map((taluk) => (
                <option key={taluk} value={taluk}>
                  {taluk}
                </option>
              ))}
            </select>
            {errors.taluk && <span className="hint">{errors.taluk}</span>}
          </div>

          <div className={`field${errors.place ? ' invalid' : ''}`}>
            <label htmlFor="place">
              Town / locality <span>*</span>
            </label>
            <input
              id="place"
              list="towns"
              value={form.place}
              onChange={(event) => set('place', event.target.value)}
              placeholder="Start typing, or name the locality"
            />
            <datalist id="towns">
              {towns.map((town) => (
                <option key={town} value={town} />
              ))}
            </datalist>
            {errors.place && <span className="hint">{errors.place}</span>}
          </div>

          <div className="field">
            <label htmlFor="road">Road / junction</label>
            <input
              id="road"
              value={form.road}
              onChange={(event) => set('road', event.target.value)}
              placeholder="e.g. MG Road near Kaloor junction"
            />
          </div>

          <div className="field">
            <label htmlFor="type">Hazard type</label>
            <select id="type" value={form.hazardType} onChange={(event) => set('hazardType', event.target.value as HazardType)}>
              {HAZARD_ORDER.map((type) => (
                <option key={type} value={type}>
                  {HAZARD_LABEL[type]}
                </option>
              ))}
            </select>
          </div>

          <div className="field">
            <label htmlFor="severity">Severity</label>
            <select id="severity" value={form.severity} onChange={(event) => set('severity', event.target.value as Severity)}>
              {SEVERITY_ORDER.map((severity) => (
                <option key={severity} value={severity}>
                  {SEVERITY_LABEL[severity]}
                </option>
              ))}
            </select>
          </div>

          <div className={`field wide${errors.description ? ' invalid' : ''}`}>
            <label htmlFor="description">
              What is wrong? <span>*</span>
            </label>
            <textarea
              id="description"
              value={form.description}
              onChange={(event) => set('description', event.target.value)}
              placeholder="How big, which lane, how deep, what it damages."
              maxLength={700}
            />
            <span className="hint">{errors.description || `${form.description.length}/700 characters`}</span>
          </div>

          <div className={`field wide${errors.photo ? ' invalid' : ''}`}>
            <label>
              Live photo <span>*</span>
            </label>
            <div className="photo-box">
              <div className="photo-preview">
                {photo ? <img src={photo} alt="Report preview" /> : photoBusy ? 'Compressing…' : 'No photo yet'}
              </div>
              <div className="photo-controls">
                <input ref={fileRef} id="photo" type="file" accept="image/*" capture="environment" hidden onChange={onPhoto} />
                <div className="actions">
                  <button className="btn small" type="button" onClick={() => fileRef.current?.click()} disabled={photoBusy}>
                    {photo ? 'Replace photo' : 'Take / choose photo'}
                  </button>
                  {photo && (
                    <button className="btn small ghost" type="button" onClick={() => setPhoto(null)}>
                      Remove
                    </button>
                  )}
                </div>
                <span className="hint">
                  Photos are downscaled to 1280 px in your browser, then checked by AI for signs of AI generation, screenshots or
                  stock pictures. Screenshots are rejected.
                </span>
              </div>
            </div>
            {errors.photo && <span className="hint">{errors.photo}</span>}
          </div>

          <div className="field wide">
            <label>GPS pin</label>
            <div className="gps-row">
              <input aria-label="Latitude" className="input" placeholder="Latitude" value={form.lat} onChange={(event) => set('lat', event.target.value)} style={{ maxWidth: 150 }} />
              <input aria-label="Longitude" className="input" placeholder="Longitude" value={form.lng} onChange={(event) => set('lng', event.target.value)} style={{ maxWidth: 150 }} />
              <button className="btn small" type="button" onClick={() => void onLocate()} disabled={locating}>
                {locating ? 'Finding you…' : 'Use my location'}
              </button>
              {form.accuracy && <span className="gps-read">±{form.accuracy} m</span>}
            </div>
            <span className="hint">Optional, but a pin inside Kerala makes verification much faster.</span>
          </div>
        </div>

        {message && <div className="form-error">{message}</div>}

        <div className="form-actions">
          <button className="btn primary" type="submit" disabled={submitting}>
            {submitting ? 'Checking photo and filing…' : 'Submit report'}
          </button>
          <Link className="btn ghost" to="/">
            Cancel
          </Link>
          <span className="hint">The photo check takes a few seconds.</span>
        </div>
      </form>
    </>
  );
}
