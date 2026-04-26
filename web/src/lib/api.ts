const BASE_URL = '/api';

function getToken(): string | null {
  return localStorage.getItem('token');
}

export function setToken(token: string): void {
  localStorage.setItem('token', token);
}

export function clearToken(): void {
  localStorage.removeItem('token');
}

export interface AuthUser {
  id: number;
  email: string;
  role: 'business' | 'creator' | 'admin';
  name: string;
}

export function getCurrentUser(): AuthUser | null {
  const raw = localStorage.getItem('user');
  return raw ? JSON.parse(raw) : null;
}

export function setCurrentUser(user: AuthUser): void {
  localStorage.setItem('user', JSON.stringify(user));
}

async function request<T>(path: string, options: RequestInit = {}): Promise<T> {
  const token = getToken();
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...(options.headers as Record<string, string>),
  };
  if (token) headers['Authorization'] = `Bearer ${token}`;

  const res = await fetch(`${BASE_URL}${path}`, { ...options, headers });
  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    throw new Error(body.error || `HTTP ${res.status}`);
  }
  return res.json() as Promise<T>;
}

export const api = {
  login: (email: string, password: string) =>
    request<{ token: string; user: AuthUser }>('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    }),
  overview: () =>
    request<{
      totals: {
        total_campaigns: string;
        total_creators: string;
        total_redemptions: string;
        total_scans: string;
        repeat_visits: string;
      };
      daily: { day: string; redemptions: string }[];
    }>('/analytics/overview'),
  campaigns: () =>
    request<Array<{
      id: number;
      name: string;
      description: string;
      venue_name: string | null;
      creator_count: string;
      redemption_count: string;
      reward_description: string;
      ends_at: string | null;
    }>>('/campaigns'),
  campaign: (id: number) =>
    request<{ id: number; name: string; description: string; venue_name: string | null }>(
      `/campaigns/${id}`
    ),
  funnel: (id: number) =>
    request<{ scans: string; redemptions: string; repeat_visits: string }>(
      `/analytics/campaigns/${id}/funnel`
    ),
  campaignCreators: (id: number) =>
    request<Array<{
      creator_id: number;
      handle: string;
      platform: string;
      follower_count: number;
      name: string;
      scans: string;
      redemptions: string;
      repeat_visits: string;
    }>>(`/analytics/campaigns/${id}/creators`),
  recentRedemptions: () =>
    request<Array<{
      id: number;
      redeemed_at: string;
      is_repeat_visit: boolean;
      campaign_name: string;
      creator_handle: string;
      creator_name: string;
      venue_name: string | null;
    }>>('/analytics/recent-redemptions'),
  redeem: (token: string, customer_fingerprint?: string) =>
    request<{ redemption: any; is_repeat_visit: boolean }>('/redemptions/redeem', {
      method: 'POST',
      body: JSON.stringify({ token, customer_fingerprint }),
    }),
};
