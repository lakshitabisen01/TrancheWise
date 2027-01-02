import type { AuthStatus, Campaign, CampaignDashboardData, YouTubeChannelResult } from './types';

const API_BASE = import.meta.env.VITE_API_URL ? `${import.meta.env.VITE_API_URL}/api` : '/api';
const SESSION_KEY = 'tw_admin_session';
const RETRYABLE_STATUSES = new Set([502, 503, 504]);

type WakingListener = (waking: boolean) => void;
const wakingListeners = new Set<WakingListener>();

export function subscribeBackendWaking(listener: WakingListener): () => void {
  wakingListeners.add(listener);
  return () => {
    wakingListeners.delete(listener);
  };
}

function notifyWaking(waking: boolean): void {
  wakingListeners.forEach((fn) => fn(waking));
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export function getSessionToken(): string {
  try {
    return sessionStorage.getItem(SESSION_KEY) || '';
  } catch {
    return '';
  }
}

export function setSessionToken(token: string): void {
  try {
    sessionStorage.setItem(SESSION_KEY, token);
  } catch {
    // ignore storage errors
  }
}

export function clearSessionToken(): void {
  try {
    sessionStorage.removeItem(SESSION_KEY);
  } catch {
    // ignore storage errors
  }
}

async function request<T>(path: string, options?: RequestInit): Promise<T> {
  const token = getSessionToken();
  const authHeader: Record<string, string> = token ? { Authorization: `Bearer ${token}` } : {};
  const method = (options?.method || 'GET').toUpperCase();
  const isIdempotent = method === 'GET' || method === 'HEAD';
  const maxAttempts = isIdempotent ? 4 : 1;
  const backoffMs = [1200, 2500, 4000];

  for (let attempt = 0; attempt < maxAttempts; attempt++) {
    const controller = new AbortController();
    const timer = window.setTimeout(() => controller.abort(), 20000);
    try {
      const res = await fetch(`${API_BASE}${path}`, {
        headers: { 'Content-Type': 'application/json', ...authHeader, ...(options?.headers || {}) },
        signal: options?.signal ?? controller.signal,
        ...options,
      });
      window.clearTimeout(timer);

      if (RETRYABLE_STATUSES.has(res.status) && attempt < maxAttempts - 1) {
        notifyWaking(true);
        await sleep(backoffMs[attempt] ?? 2500);
        continue;
      }

      if (!res.ok) {
        let msg = `Request failed (${res.status})`;
        if (RETRYABLE_STATUSES.has(res.status)) {
          msg = `Backend service is waking up or temporarily unavailable (${res.status}). Please retry in a few seconds.`;
        } else {
          try {
            const err = await res.json();
            if (err?.detail) msg = typeof err.detail === 'string' ? err.detail : JSON.stringify(err.detail);
          } catch {
            // ignore
          }
        }
        notifyWaking(false);
        throw new Error(msg);
      }

      notifyWaking(false);
      return res.json();
    } catch (err: any) {
      window.clearTimeout(timer);
      const isNetworkOrTimeout =
        err?.name === 'AbortError' || err instanceof TypeError || /failed to fetch|network/i.test(err?.message || '');
      if (isNetworkOrTimeout && attempt < maxAttempts - 1) {
        notifyWaking(true);
        await sleep(backoffMs[attempt] ?? 2500);
        continue;
      }
      notifyWaking(false);
      if (isNetworkOrTimeout) {
        throw new Error('Unable to reach TrancheWise backend (network timeout or server waking up). Please retry.');
      }
      throw err;
    }
  }
  notifyWaking(false);
  throw new Error('Backend request failed after retries.');
}

export const api = {
  health: () => request<{ status: string; model_loaded: boolean }>('/health'),
  authStatus: () => request<AuthStatus>('/auth/status'),
  authSetup: async (username: string, password: string) => {
    const res = await request<{ username: string; token: string; expires_at: string }>('/auth/setup', {
      method: 'POST',
      body: JSON.stringify({ username, password }),
    });
    setSessionToken(res.token);
    return res;
  },
  authLogin: async (username: string, password: string) => {
    const res = await request<{ username: string; token: string; expires_at: string }>('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ username, password }),
    });
    setSessionToken(res.token);
    return res;
  },
  authLogout: async () => {
    try {
      await request<{ status: string }>('/auth/logout', { method: 'POST' });
    } finally {
      clearSessionToken();
    }
  },
  listCampaigns: (includeSample = false) =>
    request<Campaign[]>(`/campaigns?include_sample=${includeSample}`),
  getDashboard: (campaignId: number, includeSample = false) =>
    request<CampaignDashboardData>(`/campaigns/${campaignId}/dashboard?include_sample=${includeSample}`),
  parsePrompt: (prompt: string) =>
    request<{
      name: string;
      brand: string;
      objective: string;
      target_audience: string;
      category: string;
      target_location: string;
      total_budget: number;
      duration_days: number;
      platforms: string[];
      raw_prompt: string;
    }>('/campaigns/parse-prompt', {
      method: 'POST',
      body: JSON.stringify({ prompt }),
    }),
  createCampaign: (payload: {
    name: string;
    brand: string;
    objective: string;
    target_audience: string;
    category: string;
    target_location: string;
    total_budget: number;
    duration_days: number;
    platforms: string[];
    initial_tranche_pct: number;
    raw_prompt?: string;
  }) =>
    request<{ campaign_id: number }>('/campaigns', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  updateTranche: (campaignId: number, initial_tranche_pct: number, total_budget?: number) =>
    request<{ status: string }>(`/campaigns/${campaignId}/tranche`, {
      method: 'PATCH',
      body: JSON.stringify({ initial_tranche_pct, total_budget }),
    }),
  runAgents: (campaignId: number) =>
    request<{ campaign_id: number; testing_committed_inr: number }>(`/campaigns/${campaignId}/run-agents`, {
      method: 'POST',
    }),
  approvePlan: (campaignId: number) =>
    request<{ status: string; campaign_id: number; plan_approved_at: string }>(
      `/campaigns/${campaignId}/approve-plan`,
      { method: 'POST' }
    ),
  logPerformance: (
    campaignId: number,
    payload: {
      creator_id: string;
      actual_views: number;
      actual_engagement_rate: number;
      actual_conversions: number;
      actual_spend_inr: number;
      notes?: string;
      replace_existing?: boolean;
    }
  ) =>
    request<{ status: string; prediction_error_pct: number; proposal_id?: number }>(
      `/campaigns/${campaignId}/performance`,
      {
        method: 'POST',
        body: JSON.stringify(payload),
      }
    ),
  proposeReallocation: (campaignId: number) =>
    request<any>(`/campaigns/${campaignId}/reallocation/propose`, { method: 'POST' }),
  approveReallocation: (campaignId: number, proposalId: number) =>
    request<{ status: string; reserved_committed_inr: number }>(
      `/campaigns/${campaignId}/reallocation/${proposalId}/approve`,
      { method: 'POST' }
    ),
  rejectReallocation: (campaignId: number, proposalId: number) =>
    request<{ status: string }>(`/campaigns/${campaignId}/reallocation/${proposalId}/reject`, {
      method: 'POST',
    }),
  retrainModel: () => request<{ status: string; metrics: any }>('/ml/retrain', { method: 'POST' }),
  getCreatorPosts: (creatorId: string) =>
    request<{ post_date: string; views: number; engagement_rate: number; roas: number }[]>(
      `/creators/${creatorId}/posts`
    ),
  overrideCreatorTier: (campaignId: number, creatorId: string, allocation_tier: 'testing' | 'reserved' | 'rejected') =>
    request<{ status: string; allocation_tier: string; initial_allocation_inr: number }>(
      `/campaigns/${campaignId}/creators/${creatorId}/override`,
      {
        method: 'POST',
        body: JSON.stringify({ allocation_tier }),
      }
    ),
  copilot: (campaignId: number | null, message: string) =>
    request<{
      reply: string;
      action_taken: string | null;
      state_changed: boolean;
      campaign_id?: number;
    }>('/copilot', {
      method: 'POST',
      body: JSON.stringify({ campaign_id: campaignId, message }),
    }),
  searchYouTube: (q: string, maxResults = 5) =>
    request<{ query: string; results: YouTubeChannelResult[]; cached_ttl_sec: number }>(
      `/youtube/search?q=${encodeURIComponent(q)}&max_results=${maxResults}`
    ),
  importYouTubeCreator: (payload: {
    channel_id: string;
    category: string;
    location_focus: string;
    quoted_cost_inr?: number;
    campaign_id?: number;
  }) =>
    request<{ status: string; creator_id: string; title: string; agent_pipeline_ran: boolean }>(
      '/youtube/import',
      {
        method: 'POST',
        body: JSON.stringify(payload),
      }
    ),
  createManualCreator: (payload: {
    display_name: string;
    handle: string;
    platform: 'Instagram' | 'YouTube';
    category: string;
    location_focus: string;
    followers: number;
    avg_views: number;
    avg_engagement_rate: number;
    quoted_cost_inr?: number;
  }) =>
    request<{ status: string; creator_id: string; source: string }>('/creators/manual', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  updateCreatorPrice: (creatorId: string, quotedCostInr: number | null) =>
    request<{ status: string; creator_id: string; quoted_cost_inr: number }>(
      `/creators/${encodeURIComponent(creatorId)}/price`,
      {
        method: 'PATCH',
        body: JSON.stringify({ quoted_cost_inr: quotedCostInr }),
      }
    ),
  getSampleDataStatus: () =>
    request<{ has_sample_data: boolean; sample_campaigns: number; sample_creators: number }>(
      '/sample-data/status'
    ),
  loadSampleData: () =>
    request<{ status: string; campaign_id: number }>('/sample-data/load', {
      method: 'POST',
    }),
  clearSampleData: () =>
    request<{ status: string; campaigns_removed: number; creators_removed: number }>(
      '/sample-data/clear',
      {
        method: 'POST',
      }
    ),
};

export function formatINR(amount: number): string {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
  }).format(amount);
}

export function formatCompact(num: number): string {
  if (num >= 1_000_000_000) return `${(num / 1_000_000_000).toFixed(2)}B`;
  if (num >= 1_000_000) return `${(num / 1_000_000).toFixed(2)}M`;
  if (num >= 1_000) return `${(num / 1_000).toFixed(1)}K`;
  return num.toString();
}

export function youtubeThumbnailUrl(rawUrl?: string): string {
  if (!rawUrl) return '';
  if (
    rawUrl.startsWith('https://yt3.ggpht.com/') ||
    rawUrl.startsWith('https://yt3.googleusercontent.com/') ||
    rawUrl.startsWith('https://lh3.googleusercontent.com/')
  ) {
    return `${API_BASE}/youtube/thumbnail?url=${encodeURIComponent(rawUrl)}`;
  }
  return rawUrl;
}
