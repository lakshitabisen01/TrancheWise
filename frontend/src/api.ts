import type { Campaign, CampaignDashboardData } from './types';

const API_BASE = import.meta.env.VITE_API_URL ? `${import.meta.env.VITE_API_URL}/api` : '/api';


async function request<T>(path: string, options?: RequestInit): Promise<T> {
  const res = await fetch(`${API_BASE}${path}`, {
    headers: { 'Content-Type': 'application/json', ...(options?.headers || {}) },
    ...options,
  });
  if (!res.ok) {
    let msg = `Request failed (${res.status})`;
    try {
      const err = await res.json();
      if (err?.detail) msg = typeof err.detail === 'string' ? err.detail : JSON.stringify(err.detail);
    } catch {
      // ignore
    }
    throw new Error(msg);
  }
  return res.json();
}

export const api = {
  health: () => request<{ status: string; model_loaded: boolean }>('/health'),
  listCampaigns: () => request<Campaign[]>('/campaigns'),
  getDashboard: (campaignId: number) => request<CampaignDashboardData>(`/campaigns/${campaignId}/dashboard`),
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
  logPerformance: (
    campaignId: number,
    payload: {
      creator_id: string;
      actual_views: number;
      actual_engagement_rate: number;
      actual_conversions: number;
      actual_spend_inr: number;
      notes?: string;
    }
  ) =>
    request<{ status: string; prediction_error_pct: number }>(`/campaigns/${campaignId}/performance`, {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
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
};

export function formatINR(amount: number): string {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
  }).format(amount);
}

export function formatCompact(num: number): string {
  if (num >= 1_000_000) return `${(num / 1_000_000).toFixed(2)}M`;
  if (num >= 1_000) return `${(num / 1_000).toFixed(1)}K`;
  return num.toString();
}
