import { useRef, useState } from 'react';
import type { ChangeEvent, FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { addComplaint } from '../lib/register';
import { compressPhoto, readPosition } from '../lib/photo';
import type { Position } from '../lib/photo';
import type { HazardType, Severity } from '../lib/types';
import {
  DISTRICTS,
  HAZARD_LABEL,
  HAZARD_ORDER,
  SEED_ROADS,
  SEVERITY_HINT,
  SEVERITY_LABEL,
  SEVERITY_ORDER,
} from '../lib/types';

interface FormState {
  reporterName: string;
  reporterPhone: string;
  district: string;
  road: string;
  landmark: string;
  hazardType: HazardType;
  severity: Severity;
  description: string;
  lat: string;
  lng: string;
  accuracy: string;
}

type Field = 'reporterName' | 'reporterPhone' | 'road' | 'description';

const EMPTY: FormState = {
  reporterName: '',
  reporterPhone: '',
  district: 'Colombo',
  road: '',
  landmark: '',
  hazardType: 'pothole',
  severity: 'medium',
  description: '',
  lat: '',
  lng: '',
  accuracy: '',
};

export default function ReportPage() {
  const navigate = useNavigate();
  const fileRef = useRef<HTMLInputElement>(null);
  const [form, setForm] = useState<FormState>(EMPTY);
  const [photo, setPhoto] = useState<string | null>(null);
  const [photoBusy, setPhotoBusy] = useState(false);
  const [locating, setLocating] = useState(false);
  const [errors, setErrors] = useState<Partial<Record<Field, string>>>({});
  const [message, setMessage] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  function set<K extends keyof FormState>(key: K, value: FormState[K]) {
    setForm((prev) => ({ ...prev, [key]: value }));
    if (key in errors) setErrors((prev) => ({ ...prev, [key]: undefined }));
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
      const position: Position = await readPosition();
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
    const next: Partial<Record<Field, string>> = {};
    if (form.reporterName.trim().length < 2) next.reporterName = 'Add the name of the person filing this.';
    const digits = form.reporterPhone.replace(/\D/g, '');
    if (digits.length < 7) next.reporterPhone = 'Add a phone number the council can call back.';
    if (!form.road.trim()) next.road = 'Which road is it on?';
    if (form.description.trim().length < 12) next.description = 'Describe the hazard in at least 12 characters.';
    setErrors(next);
    return Object.keys(next).length === 0;
  }

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    if (!validate()) return;
    setSubmitting(true);
    try {
      const lat = Number.parseFloat(form.lat);
      const lng = Number.parseFloat(form.lng);
      const accuracy = Number.parseFloat(form.accuracy);
      const row = await addComplaint({
        reporterName: form.reporterName.trim(),
        reporterPhone: form.reporterPhone.trim(),
        district: form.district,
        road: form.road.trim(),
        landmark: form.landmark.trim(),
        hazardType: form.hazardType,
        severity: form.severity,
        description: form.description.trim(),
        lat: Number.isFinite(lat) ? lat : null,
        lng: Number.isFinite(lng) ? lng : null,
        accuracy: Number.isFinite(accuracy) ? Math.round(accuracy) : null,
        photo,
      });
      navigate(`/c/${row.id}`);
    } catch {
      setMessage('Could not save the complaint in this browser.');
      setSubmitting(false);
    }
  }

  const now = new Date();

  return (
    <>
      <div className="page-head">
        <div>
          <div className="page-kicker">New complaint</div>
          <h1 className="page-title">File a pothole complaint</h1>
          <p className="page-sub">
            Every answer becomes a column in the register: your name and number, the road and landmark, the exact time, the
            hazard, and GPS coordinates if you allow location.
          </p>
        </div>
      </div>

      <form className="form-panel" onSubmit={onSubmit} noValidate>
        <div className="form-grid">
          <div className={`field${errors.reporterName ? ' invalid' : ''}`}>
            <label htmlFor="name">
              Your name <span>*</span>
            </label>
            <input
              id="name"
              value={form.reporterName}
              onChange={(event) => set('reporterName', event.target.value)}
              placeholder="e.g. Nadia Perera"
              autoComplete="name"
            />
            {errors.reporterName ? <span className="hint">{errors.reporterName}</span> : <span className="hint">Shown in the register so the council knows who filed it.</span>}
          </div>

          <div className={`field${errors.reporterPhone ? ' invalid' : ''}`}>
            <label htmlFor="phone">
              Phone number <span>*</span>
            </label>
            <input
              id="phone"
              value={form.reporterPhone}
              onChange={(event) => set('reporterPhone', event.target.value)}
              placeholder="07X XXX XXXX"
              inputMode="tel"
              autoComplete="tel"
            />
            {errors.reporterPhone ? <span className="hint">{errors.reporterPhone}</span> : <span className="hint">Used for callbacks about this repair.</span>}
          </div>

          <div className="field">
            <label htmlFor="district">District</label>
            <select id="district" value={form.district} onChange={(event) => set('district', event.target.value)}>
              {DISTRICTS.map((district) => (
                <option key={district} value={district}>
                  {district}
                </option>
              ))}
            </select>
          </div>

          <div className={`field${errors.road ? ' invalid' : ''}`}>
            <label htmlFor="road">
              Road <span>*</span>
            </label>
            <input
              id="road"
              list="known-roads"
              value={form.road}
              onChange={(event) => set('road', event.target.value)}
              placeholder="Start typing a road name"
            />
            <datalist id="known-roads">
              {SEED_ROADS.map((road) => (
                <option key={road} value={road} />
              ))}
            </datalist>
            {errors.road ? <span className="hint">{errors.road}</span> : <span className="hint">Pick a suggestion or type any road.</span>}
          </div>

          <div className="field">
            <label htmlFor="landmark">Nearest landmark / address</label>
            <input
              id="landmark"
              value={form.landmark}
              onChange={(event) => set('landmark', event.target.value)}
              placeholder="e.g. opposite Kollupitiya police station"
            />
            <span className="hint">The detail that actually lets a crew find it.</span>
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
                  {SEVERITY_LABEL[severity]} — {SEVERITY_HINT[severity]}
                </option>
              ))}
            </select>
            <span className="hint">{SEVERITY_HINT[form.severity]}</span>
          </div>

          <div className="field wide">
            <label htmlFor="description">
              What is wrong? <span>*</span>
            </label>
            <textarea
              id="description"
              value={form.description}
              onChange={(event) => set('description', event.target.value)}
              placeholder="Size, lane, how deep, what it damages — anything a crew or a lawyer would need."
              maxLength={700}
            />
            <span className="hint">
              {errors.description || `${form.description.length}/700 characters. The time is recorded automatically: ${now.toLocaleString('en-GB')}.`}
            </span>
          </div>

          <div className="field wide">
            <label>Photo evidence</label>
            <div className="photo-box">
              <div className="photo-preview">
                {photo ? <img src={photo} alt="Complaint evidence preview" /> : photoBusy ? 'Compressing…' : 'No photo yet'}
              </div>
              <div className="photo-controls">
                <input
                  ref={fileRef}
                  id="photo"
                  type="file"
                  accept="image/*"
                  capture="environment"
                  className="visually-hidden"
                  onChange={onPhoto}
                />
                <div className="actions">
                  <button className="btn small" type="button" onClick={() => fileRef.current?.click()} disabled={photoBusy}>
                    {photo ? 'Replace photo' : 'Add photo / take one'}
                  </button>
                  {photo && (
                    <button className="btn small ghost" type="button" onClick={() => setPhoto(null)}>
                      Remove
                    </button>
                  )}
                </div>
                <span className="hint">Optional but persuasive. Photos are shrunk to 1280 px and kept in this browser.</span>
              </div>
            </div>
          </div>

          <div className="field wide">
            <label>GPS location</label>
            <div className="gps-row">
              <input
                aria-label="Latitude"
                className="input"
                placeholder="Latitude"
                value={form.lat}
                onChange={(event) => set('lat', event.target.value)}
                style={{ maxWidth: 160 }}
              />
              <input
                aria-label="Longitude"
                className="input"
                placeholder="Longitude"
                value={form.lng}
                onChange={(event) => set('lng', event.target.value)}
                style={{ maxWidth: 160 }}
              />
              <button className="btn small" type="button" onClick={() => void onLocate()} disabled={locating}>
                {locating ? 'Finding you…' : 'Use my location'}
              </button>
              {form.accuracy && <span className="gps-read">±{form.accuracy} m</span>}
            </div>
            <span className="hint">Optional. Allow location for an exact pin, or type coordinates you copied from a map.</span>
          </div>
        </div>

        {message && <div className="form-error">{message}</div>}

        <div className="form-actions">
          <button className="btn primary" type="submit" disabled={submitting}>
            {submitting ? 'Saving…' : 'Save complaint'}
          </button>
          <Link className="btn ghost" to="/">
            Cancel
          </Link>
          <span className="hint">Saved instantly in this browser and added to the register.</span>
        </div>
      </form>

      <div className="note" style={{ marginTop: 14 }}>
        <span>
          <strong>Where does it go?</strong> Straight into this browser's register — no account, no server, nothing to pay for.
          Export the CSV from the register to send the whole sheet to a municipal office or open it in Google Sheets.
        </span>
      </div>
    </>
  );
}
