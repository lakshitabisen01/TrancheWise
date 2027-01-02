export type ThemeId = 'emerald-gold' | 'cobalt-rose' | 'violet-cyan';

export type NavSection =
  | 'overview'
  | 'create'
  | 'creators'
  | 'agents'
  | 'budget'
  | 'performance'
  | 'reallocation'
  | 'history';

export type AgentStatus = 'idle' | 'analyzing' | 'completed' | 'error';

export interface Campaign {
  id: number;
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
  reserved_tranche_pct: number;
  spent_budget: number;
  status: string;
  raw_prompt?: string | null;
  plan_approved?: number;
  plan_approved_at?: string | null;
  created_at: string;
}

export interface AgentRun {
  id: number;
  campaign_id: number;
  agent_name: 'trend_scout' | 'influencer_intel' | 'campaign_auditor';
  status: AgentStatus;
  summary: string;
  output_json: Record<string, any>;
  started_at: string;
  completed_at?: string | null;
}

export interface CreatorRecommendation {
  id: number;
  campaign_id: number;
  creator_id: string;
  handle_anon: string;
  display_name: string;
  photo_url?: string;
  category: string;
  platform: string;
  followers: number;
  avg_engagement_rate: number;
  avg_views: number;
  historical_ctr: number;
  historical_roi: number;
  location_focus: string;
  simulated_cost_inr: number;
  historical_reliability: number;
  brand_safety_score: number;
  predicted_views: number;
  pred_low: number;
  pred_central: number;
  pred_high: number;
  uncertainty_pct: number;
  model_confidence: number;
  trend_relevance: number;
  brand_suitability: number;
  audience_relevance: number;
  risk_level: 'low' | 'medium' | 'high';
  risk_flags: string[];
  decision_score: number;
  recommended: number;
  allocation_tier: 'testing' | 'reserved' | 'rejected';
  initial_allocation_inr: number;
  reserved_allocation_inr: number;
  reasoning: string;
  trade_off?: string;
  source?: string;
  has_enough_data?: boolean;
}

export interface PerformanceLog {
  id: number;
  campaign_id: number;
  creator_id: string;
  handle_anon: string;
  display_name: string;
  photo_url?: string;
  platform: string;
  predicted_central: number;
  actual_views: number;
  actual_engagement_rate: number;
  actual_conversions: number;
  actual_spend_inr: number;
  prediction_error_pct: number;
  historical_avg_views: number;
  notes?: string;
  logged_at: string;
}

export interface ProposedAllocationItem {
  creator_id: string;
  handle_anon: string;
  display_name: string;
  photo_url?: string;
  simulated_cost_inr: number;
  previous_score: number;
  adjusted_score: number;
  prior_confidence?: number;
  updated_confidence?: number;
  prior_reserved_inr?: number;
  allocation_direction?: 'increased' | 'decreased' | 'unchanged';
  status_tag: string;
  explanation: string;
  has_test_data: boolean;
  recommended_reserved_inr: number;
  share_pct: number;
}

export interface AuthStatus {
  admin_configured: boolean;
  authenticated: boolean;
  username: string | null;
}

export interface ReallocationProposal {
  id: number;
  campaign_id: number;
  status: 'pending' | 'approved' | 'rejected' | 'superseded';
  summary_reason: string;
  proposed_allocations: ProposedAllocationItem[];
  created_at: string;
  applied_at?: string | null;
}

export interface ActivityLog {
  id: number;
  campaign_id?: number | null;
  action_type: string;
  description: string;
  timestamp: string;
}

export interface MLMetrics {
  model_type: string;
  training_samples: number;
  validation_samples: number;
  total_historical_posts: number;
  total_channels?: number;
  train_date_range?: string;
  test_date_range?: string;
  r2_score: number;
  r2_log_views?: number;
  cv_r2_mean?: number;
  mae_views: number;
  mdae_views?: number;
  rmse_views: number;
  interval_coverage: number;
  baseline?: {
    name: string;
    mae_views: number;
    mdae_views: number;
    rmse_views: number;
    r2_views: number;
    r2_log_views: number;
  };
  by_follower_band?: Record<
    string,
    {
      test_posts: number;
      ml_mae_views: number;
      baseline_mae_views: number;
      ml_mdae_views: number;
      baseline_mdae_views: number;
      ml_r2_log: number;
      baseline_r2_log: number;
    }
  >;
  limitations?: string[];
  feature_importances: Record<string, number>;
}

export interface CampaignDashboardData {
  campaign: Campaign;
  agent_runs: AgentRun[];
  recommendations: CreatorRecommendation[];
  performance_logs: PerformanceLog[];
  reallocation_proposals: ReallocationProposal[];
  activity_logs: ActivityLog[];
  ml_metrics: MLMetrics;
}

export interface YouTubeChannelResult {
  channel_id: string;
  title: string;
  handle: string | null;
  country: string | null;
  thumbnail_url: string;
  subscribers: number | null;
  total_views: number | null;
  video_count: number | null;
  estimated_avg_views: number | null;
  estimated_engagement_rate: number | null;
  price_inr: number | null;
  historical_ctr: number | null;
  conversions: number | null;
  provenance: string;
}
