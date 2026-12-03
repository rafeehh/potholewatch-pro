import type { Complaint, Severity, Status } from '../lib/types';
import { HAZARD_LABEL, SEVERITY_LABEL, STATUS_LABEL } from '../lib/types';

export function SeverityBadge({ severity }: { severity: Severity }) {
  return <span className={`badge badge-${severity}`}>{SEVERITY_LABEL[severity]}</span>;
}

export function StatusBadge({ status }: { status: Status }) {
  return <span className={`badge badge-${status}`}>{STATUS_LABEL[status]}</span>;
}

export function HazardLabel({ row }: { row: Complaint }) {
  return <>{HAZARD_LABEL[row.hazardType]}</>;
}

export function PhotoCell({ row }: { row: Complaint }) {
  if (!row.photo) return <span className="thumb-empty">none</span>;
  return <img className="thumb" src={row.photo} alt={`Evidence for ${row.ref}`} loading="lazy" />;
}
