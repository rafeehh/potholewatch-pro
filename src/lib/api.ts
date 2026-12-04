import { API_URL } from '../config';

export type Severity = 'critical' | 'medium' | 'low';
export type HazardType = 'pothole' | 'manhole' | 'collapse' | 'debris' | 'waterlogging' | 'other';
export type PostStatus = 'pending' | 'verified' | 'repaired' | 'rejected';
export type AiVerdict = 'real' | 'suspicious' | 'generated' | 'unchecked';

export interface AiCheck {
  verdict: AiVerdict;
  confidence: number;
  reason: string;
}

export interface Post {
  id: string;
  createdAt: string;
  reporterName: string;
  reporterEmail: string;
  district: string;
  taluk: string;
  place: string;
  road: string;
  hazardType: HazardType;
  severity: Severity;
  description: string;
  lat: number | null;
  lng: number | null;
  accuracy: number | null;
  photoUrl: string;
  ai: AiCheck;
  status: PostStatus;
  likes: number;
  liked: boolean;
  rank: number;
  adminNote: string;
}

export interface User {
  email: string;
  name: string;
  isAdmin: boolean;
}

export interface NewReportInput {
  reporterName: string;
  district: string;
  taluk: string;
  place: string;
  road: string;
  hazardType: HazardType;
  severity: Severity;
  description: string;
  lat: number | null;
  lng: number | null;
  accuracy: number | null;
  /** Base64 JPEG data URL, already downscaled by the browser. */
  photo: string;
}

export class ApiError extends Error {
  code: string;
  constructor(message: string, code = 'ERROR') {
    super(message);
    this.name = 'ApiError';
    this.code = code;
  }
}

async function call<T>(action: string, payload: Record<string, unknown> = {}): Promise<T> {
  if (!API_URL) {
    throw new ApiError('The service is unavailable right now. Please try again shortly.', 'NOT_CONFIGURED');
  }
  let response: Response;
  try {
    // text/plain avoids a CORS preflight that Apps Script cannot answer.
    response = await fetch(API_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify({ action, ...payload }),
      redirect: 'follow',
    });
  } catch {
    throw new ApiError('Could not reach the service. Check your connection and try again.', 'NETWORK');
  }
  const text = await response.text();
  let data: { ok?: boolean; error?: { message?: string; code?: string }; [key: string]: unknown } | null = null;
  try {
    data = JSON.parse(text);
  } catch {
    throw new ApiError('The service returned an unexpected response. Please try again.', 'BAD_RESPONSE');
  }
  if (!data || data.ok !== true) {
    throw new ApiError(data?.error?.message || 'Request failed.', data?.error?.code || 'ERROR');
  }
  return data as T;
}

export const api = {
  requestCode: (email: string, name: string) =>
    call<{ sent: boolean; devCode?: string }>('auth.request', { email, name }),

  verifyCode: (email: string, code: string) =>
    call<{ token: string; user: User }>('auth.verify', { email, code }),

  me: (token: string) => call<{ user: User }>('auth.me', { token }),

  listPosts: (token?: string) => call<{ posts: Post[]; stats: FeedStats }>('posts.list', { token: token ?? '' }),

  getPost: (id: string, token?: string) => call<{ post: Post }>('posts.get', { id, token: token ?? '' }),

  like: (id: string, token: string) => call<{ liked: boolean; likes: number }>('posts.like', { id, token }),

  create: (token: string, report: NewReportInput) =>
    call<{ post: Post; ai: AiCheck }>('posts.create', { token, report }),

  adminList: (token: string) => call<{ posts: Post[] }>('admin.list', { token }),

  adminUpdate: (token: string, id: string, status: PostStatus, adminNote: string) =>
    call<{ post: Post }>('admin.update', { token, id, status, adminNote }),

  logEvent: (event: string, token?: string, reportId?: string, detail?: string) =>
    call<{ logged: boolean }>('events.log', { event, token: token ?? '', reportId: reportId ?? '', detail: detail ?? '' }),
};

/**
 * Fire-and-forget activity ping. Nothing on screen depends on it, and a failure
 * is swallowed so a blocked request never disturbs the page.
 */
export function track(event: string, token?: string, reportId?: string, detail?: string): void {
  void api.logEvent(event, token, reportId, detail).catch(() => undefined);
}

export interface FeedStats {
  total: number;
  verified: number;
  repaired: number;
  pending: number;
  likes: number;
  districts: number;
}

export const SEVERITY_LABEL: Record<Severity, string> = {
  critical: 'Critical',
  medium: 'Medium',
  low: 'Low',
};

export const STATUS_LABEL: Record<PostStatus, string> = {
  pending: 'Pending review',
  verified: 'Verified',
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
export const HAZARD_ORDER: HazardType[] = ['pothole', 'manhole', 'collapse', 'debris', 'waterlogging', 'other'];
export const STATUS_ORDER: PostStatus[] = ['pending', 'verified', 'repaired', 'rejected'];
