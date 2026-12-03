export type Severity = 'critical' | 'medium' | 'low';
export type Status = 'new' | 'verified' | 'in_progress' | 'repaired' | 'rejected';
export type HazardType = 'pothole' | 'manhole' | 'collapse' | 'debris' | 'waterlogging' | 'other';

/** One row of the register — everything a council needs about a complaint. */
export interface Complaint {
  id: string;
  /** Human-friendly reference, e.g. PWP-0007 */
  ref: string;
  createdAt: string;
  updatedAt: string;
  reporterName: string;
  reporterPhone: string;
  district: string;
  road: string;
  /** Nearest landmark or address, e.g. "opposite Kollupitiya police station" */
  landmark: string;
  hazardType: HazardType;
  severity: Severity;
  description: string;
  lat: number | null;
  lng: number | null;
  accuracy: number | null;
  /** Data URL for photos taken in the app, or a /demo/*.jpg path for samples. */
  photo: string | null;
  status: Status;
  notes: string;
  demo?: boolean;
}

export type NewComplaint = Omit<Complaint, 'id' | 'ref' | 'createdAt' | 'updatedAt' | 'status' | 'notes' | 'demo'> & {
  status?: Status;
  notes?: string;
};

export const SEVERITY_LABEL: Record<Severity, string> = {
  critical: 'Critical',
  medium: 'Medium',
  low: 'Low',
};

export const SEVERITY_HINT: Record<Severity, string> = {
  critical: 'Dangerous now — could damage a vehicle or injure a rider',
  medium: 'Noticeable, needs fixing this month',
  low: 'Annoying but not dangerous yet',
};

export const STATUS_LABEL: Record<Status, string> = {
  new: 'New',
  verified: 'Verified',
  in_progress: 'In progress',
  repaired: 'Repaired',
  rejected: 'Rejected',
};

export const HAZARD_LABEL: Record<HazardType, string> = {
  pothole: 'Pothole',
  manhole: 'Open manhole',
  collapse: 'Road collapse',
  debris: 'Debris / obstruction',
  waterlogging: 'Waterlogging',
  other: 'Other',
};

export const SEVERITY_ORDER: Severity[] = ['critical', 'medium', 'low'];
export const STATUS_ORDER: Status[] = ['new', 'verified', 'in_progress', 'repaired', 'rejected'];
export const HAZARD_ORDER: HazardType[] = ['pothole', 'manhole', 'collapse', 'debris', 'waterlogging', 'other'];

/** Roads offered in the form; free text is allowed too. */
export const DISTRICTS = ['Colombo', 'Gampaha', 'Kalutara', 'Kandy', 'Galle', 'Jaffna', 'Other'] as const;

export const SEED_ROADS: string[] = [
  'Galle Road',
  'Baseline Road',
  'Havelock Road',
  'Duplication Road',
  'Kotte Road',
  'High Level Road',
  'Union Place',
];
