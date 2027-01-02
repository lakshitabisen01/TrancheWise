import React, { Suspense, lazy, useEffect, useState, useCallback } from 'react';
import { Loader2, AlertTriangle, RefreshCw, PlusCircle, Database } from 'lucide-react';
import type { AuthStatus, Campaign, CampaignDashboardData, NavSection } from './types';
import { api, subscribeBackendWaking } from './api';
import { HomePage } from './components/HomePage';

const Sidebar = lazy(() =>
  import('./components/Sidebar').then((m) => ({ default: m.Sidebar }))
);
const TopBar = lazy(() =>
  import('./components/TopBar').then((m) => ({ default: m.TopBar }))
);

const AllocationSummaryDrawer = lazy(() =>
  import('./components/AllocationSummaryDrawer').then((m) => ({ default: m.AllocationSummaryDrawer }))
);
const AuthModal = lazy(() =>
  import('./components/AuthModal').then((m) => ({ default: m.AuthModal }))
);
const CopilotDrawer = lazy(() =>
  import('./components/CopilotDrawer').then((m) => ({ default: m.CopilotDrawer }))
);
const OverviewSection = lazy(() =>
  import('./components/OverviewSection').then((m) => ({ default: m.OverviewSection }))
);
const CreateCampaignSection = lazy(() =>
  import('./components/CreateCampaignSection').then((m) => ({ default: m.CreateCampaignSection }))
);
const CreatorIntelligenceSection = lazy(() =>
  import('./components/CreatorIntelligenceSection').then((m) => ({ default: m.CreatorIntelligenceSection }))
);
const AgentCentreSection = lazy(() =>
  import('./components/AgentCentreSection').then((m) => ({ default: m.AgentCentreSection }))
);
const BudgetAllocationSection = lazy(() =>
  import('./components/BudgetAllocationSection').then((m) => ({ default: m.BudgetAllocationSection }))
);
const PerformanceTrackingSection = lazy(() =>
  import('./components/PerformanceTrackingSection').then((m) => ({ default: m.PerformanceTrackingSection }))
);
const AdaptiveReallocationSection = lazy(() =>
  import('./components/AdaptiveReallocationSection').then((m) => ({ default: m.AdaptiveReallocationSection }))
);
const CampaignHistorySection = lazy(() =>
  import('./components/CampaignHistorySection').then((m) => ({ default: m.CampaignHistorySection }))
);

const AICommandCentre3D = lazy(() =>
  import('./components/three/AICommandCentre3D').then((m) => ({ default: m.AICommandCentre3D }))
);
const BudgetVisualisation3D = lazy(() =>
  import('./components/three/BudgetVisualisation3D').then((m) => ({ default: m.BudgetVisualisation3D }))
);
const PerformanceReallocation3D = lazy(() =>
  import('./components/three/PerformanceReallocation3D').then((m) => ({
    default: m.PerformanceReallocation3D,
  }))
);

const ThreeFallback = (
  <div className="w-full h-full flex items-center justify-center text-xs text-[#5C645E] gap-2 bg-[#1C2420] text-[#F6F3EC]">
    <Loader2 className="w-4 h-4 animate-spin text-[#1E4D3B]" />
    <span>Loading 3D view...</span>
  </div>
);

function parseInitialRoute(): { view: 'home' | 'dashboard'; section: NavSection } {
  const hash = window.location.hash.replace('#', '');
  const valid: NavSection[] = [
    'overview',
    'create',
    'creators',
    'agents',
    'budget',
    'performance',
    'reallocation',
    'history',
  ];
  if (hash.startsWith('dashboard/')) {
    const sec = hash.replace('dashboard/', '') as NavSection;
    if (valid.includes(sec)) return { view: 'dashboard', section: sec };
    return { view: 'dashboard', section: 'overview' };
  }
  if (hash === 'dashboard') return { view: 'dashboard', section: 'overview' };
  return { view: 'home', section: 'overview' };
}

export function App() {
  const initial = parseInitialRoute();
  const [view, setView] = useState<'home' | 'dashboard'>(initial.view);
  const [activeSection, setActiveSection] = useState<NavSection>(initial.section);
  const [campaigns, setCampaigns] = useState<Campaign[]>([]);
  const [selectedCampaignId, setSelectedCampaignId] = useState<number | null>(null);
  const [dashboard, setDashboard] = useState<CampaignDashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [copilotOpen, setCopilotOpen] = useState(false);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [includeSample, setIncludeSample] = useState(false);
  const [samplePromptOpen, setSamplePromptOpen] = useState(false);
  const [sampleLoading, setSampleLoading] = useState(false);
  const [sampleError, setSampleError] = useState<string | null>(null);
  const [authStatus, setAuthStatus] = useState<AuthStatus>({
    admin_configured: true,
    authenticated: false,
    username: null,
  });
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [ledgerOpen, setLedgerOpen] = useState(false);
  const [backendWaking, setBackendWaking] = useState(false);

  useEffect(() => {
    return subscribeBackendWaking(setBackendWaking);
  }, []);

  const refreshAuth = useCallback(async () => {
    try {
      const st = await api.authStatus();
      setAuthStatus(st);
    } catch {
      // ignore if backend unavailable
    }
  }, []);

  const navigateToDashboard = (section: NavSection = 'overview') => {
    setView('dashboard');
    setActiveSection(section);
    window.location.hash = `dashboard/${section}`;
  };

  const navigateHome = () => {
    setView('home');
    window.location.hash = '';
  };

  useEffect(() => {
    const onHashChange = () => {
      const parsed = parseInitialRoute();
      setView(parsed.view);
      setActiveSection(parsed.section);
    };
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);

  useEffect(() => {
    if (!mobileNavOpen && !copilotOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setMobileNavOpen(false);
        setCopilotOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [mobileNavOpen, copilotOpen]);

  const loadAll = useCallback(
    async (targetId?: number, sampleOverride?: boolean) => {
      const useSample = sampleOverride ?? includeSample;
      setLoading(true);
      setError(null);
      try {
        const list = await api.listCampaigns(useSample);
        setCampaigns(list);
        const cid = targetId ?? (list.some((c) => c.id === selectedCampaignId) ? selectedCampaignId : null) ?? list[0]?.id ?? null;
        if (cid !== null) {
          setSelectedCampaignId(cid);
          const dash = await api.getDashboard(cid, useSample);
          setDashboard(dash);
        } else {
          setSelectedCampaignId(null);
          setDashboard(null);
        }
      } catch (err: any) {
        setError(err.message || 'Unable to connect to TrancheWise backend.');
      } finally {
        setLoading(false);
      }
    },
    [selectedCampaignId, includeSample]
  );

  const handleToggleSample = async (enable: boolean) => {
    if (!authStatus.authenticated) {
      setAuthModalOpen(true);
      return;
    }
    setSampleLoading(true);
    setSampleError(null);
    try {
      if (enable) {
        const res = await api.loadSampleData();
        setIncludeSample(true);
        setSamplePromptOpen(false);
        await loadAll(res.campaign_id, true);
      } else {
        await api.clearSampleData();
        setIncludeSample(false);
        setSamplePromptOpen(false);
        await loadAll(undefined, false);
      }
    } catch (err: any) {
      setSampleError(err.message || 'Failed to update sample data.');
    } finally {
      setSampleLoading(false);
    }
  };

  useEffect(() => {
    api.health().catch(() => {});
    loadAll();
    refreshAuth();
  }, []);

  const handleSelectCampaign = async (id: number) => {
    setSelectedCampaignId(id);
    setLoading(true);
    try {
      const dash = await api.getDashboard(id, includeSample);
      setDashboard(dash);
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  if (view === 'home') {
    return (
      <HomePage
        onOpenDashboard={(sec) => navigateToDashboard(sec || 'overview')}
        campaignCount={campaigns.length}
      />
    );
  }

  const flaggedCount =
    dashboard?.recommendations.filter((r) => r.risk_level === 'high').length ?? 0;
  const pendingReallocation =
    dashboard?.reallocation_proposals.some((p) => p.status === 'pending') ?? false;

  const budget3DNode = dashboard ? (
    <Suspense fallback={ThreeFallback}>
      <BudgetVisualisation3D
        totalBudget={dashboard.campaign.total_budget}
        initialPct={dashboard.campaign.initial_tranche_pct}
        spentBudget={dashboard.campaign.spent_budget}
      />
    </Suspense>
  ) : null;

  return (
    <div className="h-screen w-screen overflow-hidden flex bg-[#F6F3EC] text-[#1C2420]">
      {/* Desktop Sidebar */}
      <div className="hidden lg:flex">
        <Suspense fallback={<div className="w-60 shrink-0 bg-[#1C2420]" />}>
          <Sidebar
            activeSection={activeSection}
            onSelect={(s) => navigateToDashboard(s)}
            onGoHome={navigateHome}
            flaggedCount={flaggedCount}
            pendingReallocation={pendingReallocation}
          />
        </Suspense>
      </div>

      {/* Mobile Sidebar Overlay */}
      {mobileNavOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div className="relative z-10 flex">
            <Suspense fallback={<div className="w-60 shrink-0 bg-[#1C2420]" />}>
              <Sidebar
                activeSection={activeSection}
                onSelect={(s) => {
                  navigateToDashboard(s);
                  setMobileNavOpen(false);
                }}
                onGoHome={() => {
                  navigateHome();
                  setMobileNavOpen(false);
                }}
                flaggedCount={flaggedCount}
                pendingReallocation={pendingReallocation}
              />
            </Suspense>
          </div>
          <div
            className="flex-1 bg-[#1C2420]/40 backdrop-blur-sm"
            onClick={() => setMobileNavOpen(false)}
          />
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0 overflow-hidden">
        <Suspense fallback={<div className="h-15 border-b border-[#DED8CC] bg-[#FCFBF8]" />}>
          <TopBar
            campaigns={campaigns}
            selectedCampaignId={selectedCampaignId}
            dashboard={dashboard}
            onSelectCampaign={handleSelectCampaign}
            onNavigate={(s) => navigateToDashboard(s)}
            onRefresh={() => loadAll()}
            loading={loading}
            onToggleCopilot={() => setCopilotOpen((v) => !v)}
            copilotOpen={copilotOpen}
            onToggleMobileNav={() => setMobileNavOpen((v) => !v)}
            includeSample={includeSample}
            onOpenSampleModal={() => {
              setSampleError(null);
              setSamplePromptOpen((v) => !v);
            }}
            authStatus={authStatus}
            onOpenAuthModal={() => setAuthModalOpen(true)}
            onOpenLedger={() => setLedgerOpen(true)}
          />
        </Suspense>

        <div className="flex-1 flex overflow-hidden">
          <main className="flex-1 overflow-y-auto p-4 lg:p-6">
            {loading && !dashboard ? (
              <div className="h-full flex flex-col items-center justify-center gap-3 text-[#5C645E]">
                <Loader2 className="w-7 h-7 animate-spin text-[#1E4D3B]" />
                <p className="text-sm">
                  {backendWaking
                    ? 'Waking up TrancheWise backend server (retrying automatically)...'
                    : 'Loading your TrancheWise workspace...'}
                </p>
              </div>
            ) : error && !dashboard ? (
              <div className="h-full flex flex-col items-center justify-center gap-4 text-center max-w-md mx-auto">
                <AlertTriangle className="w-10 h-10 text-[#9E3E22]" />
                <div className="text-base font-semibold text-[#1C2420]">Unable to Reach Backend</div>
                <p className="text-xs text-[#5C645E]">{error}</p>
                <button
                  onClick={() => loadAll()}
                  className="px-4 py-2 rounded-xl btn-primary text-xs inline-flex items-center gap-2"
                >
                  <RefreshCw className="w-3.5 h-3.5" /> Retry Connection
                </button>
              </div>
            ) : (
              <div className="max-w-7xl mx-auto">
                {samplePromptOpen && (
                  <div className="mb-6 surface-card rounded-2xl p-4 border-[#C98A2B]/60 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="space-y-1">
                      <div className="flex items-center gap-2 text-xs font-semibold text-[#1C2420]">
                        <Database className="w-4 h-4 text-[#1E4D3B]" />
                        <span>Sample data (off by default)</span>
                      </div>
                      <p className="text-[11px] text-[#5C645E]">
                        {includeSample
                          ? 'Sample data is currently shown. Clearing removes only sample data and keeps your real imported/manual creators.'
                          : 'Load the sample Sunscreen campaign and creators to explore the workflow.'}
                      </p>
                      {sampleError && <p className="text-[11px] text-[#8A3319]">{sampleError}</p>}
                    </div>
                    <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 shrink-0">
                      <button
                        onClick={() => handleToggleSample(!includeSample)}
                        disabled={sampleLoading}
                        className="px-3.5 py-1.5 rounded-xl text-xs btn-primary whitespace-nowrap disabled:opacity-50"
                      >
                        {sampleLoading
                          ? 'Updating...'
                          : !authStatus.authenticated
                          ? 'Sign In to Manage Sample Data'
                          : includeSample
                          ? 'Clear Sample Data'
                          : 'Load Sample Data'}
                      </button>
                    </div>
                  </div>
                )}

                {activeSection === 'create' && (
                  <Suspense fallback={ThreeFallback}>
                    <CreateCampaignSection
                      onCampaignCreated={(newId) => {
                        loadAll(newId);
                        navigateToDashboard('overview');
                      }}
                    />
                  </Suspense>
                )}

                {!dashboard && activeSection !== 'create' && (
                  <div className="surface-card rounded-2xl p-8 text-center max-w-lg mx-auto my-10 space-y-4">
                    <h2 className="font-display text-xl font-semibold text-[#1C2420]">No active campaigns yet</h2>
                    <p className="text-xs text-[#5C645E] leading-relaxed">
                      Create your first campaign to discover YouTube creators, add Instagram creators, and plan your testing & reserved budget tranches.
                    </p>
                    <div className="flex flex-col sm:flex-row items-center justify-center gap-3 pt-1">
                      <button
                        onClick={() => navigateToDashboard('create')}
                        className="w-full sm:w-auto px-5 py-2.5 rounded-xl text-xs btn-primary inline-flex items-center justify-center gap-2"
                      >
                        <PlusCircle className="w-4 h-4" />
                        <span>Create Campaign</span>
                      </button>
                      <button
                        onClick={() => setSamplePromptOpen(true)}
                        className="w-full sm:w-auto px-4 py-2.5 rounded-xl text-xs btn-secondary inline-flex items-center justify-center gap-2"
                      >
                        <Database className="w-4 h-4 text-[#1E4D3B]" />
                        <span>Sample data</span>
                      </button>
                    </div>
                  </div>
                )}

                {dashboard && (
                  <Suspense fallback={ThreeFallback}>
                    {activeSection === 'overview' && (
                      <OverviewSection
                        data={dashboard}
                        campaigns={campaigns}
                        onNavigate={(s) => navigateToDashboard(s)}
                        onUpdated={() => loadAll(dashboard.campaign.id)}
                        budget3D={budget3DNode}
                      />
                    )}

                    {activeSection === 'creators' && (
                      <CreatorIntelligenceSection
                        campaignId={dashboard.campaign.id}
                        recommendations={dashboard.recommendations}
                        onUpdated={() => loadAll(dashboard.campaign.id)}
                        isAuthenticated={authStatus.authenticated}
                        onRequireAuth={() => setAuthModalOpen(true)}
                      />
                    )}

                    {activeSection === 'agents' && (
                      <AgentCentreSection
                        campaignId={dashboard.campaign.id}
                        agentRuns={dashboard.agent_runs}
                        mlMetrics={dashboard.ml_metrics}
                        onAgentsCompleted={() => loadAll(dashboard.campaign.id)}
                        onRequireAuth={() => setAuthModalOpen(true)}
                        command3D={(statuses) => (
                          <Suspense fallback={ThreeFallback}>
                            <AICommandCentre3D statuses={statuses} />
                          </Suspense>
                        )}
                      />
                    )}

                    {activeSection === 'budget' && (
                      <BudgetAllocationSection
                        campaign={dashboard.campaign}
                        recommendations={dashboard.recommendations}
                        onUpdated={() => loadAll(dashboard.campaign.id)}
                        budget3D={budget3DNode}
                      />
                    )}

                    {activeSection === 'performance' && (
                      <PerformanceTrackingSection
                        campaignId={dashboard.campaign.id}
                        recommendations={dashboard.recommendations}
                        performanceLogs={dashboard.performance_logs}
                        onLogged={() => loadAll(dashboard.campaign.id)}
                        onNavigate={(s) => navigateToDashboard(s)}
                      />
                    )}

                    {activeSection === 'reallocation' && (
                      <AdaptiveReallocationSection
                        campaignId={dashboard.campaign.id}
                        recommendations={dashboard.recommendations}
                        proposals={dashboard.reallocation_proposals}
                        performanceLogs={dashboard.performance_logs}
                        onUpdated={() => loadAll(dashboard.campaign.id)}
                        onNavigate={(s) => navigateToDashboard(s)}
                        performance3D={
                          <Suspense fallback={ThreeFallback}>
                            <PerformanceReallocation3D
                              recommendations={dashboard.recommendations}
                              performanceLogs={dashboard.performance_logs}
                              latestProposal={dashboard.reallocation_proposals[0] || null}
                            />
                          </Suspense>
                        }
                      />
                    )}

                    {activeSection === 'history' && (
                      <CampaignHistorySection
                        campaigns={campaigns}
                        proposals={dashboard.reallocation_proposals}
                        activityLogs={dashboard.activity_logs}
                        onSelectCampaign={(id) => {
                          handleSelectCampaign(id);
                          navigateToDashboard('overview');
                        }}
                      />
                    )}
                  </Suspense>
                )}
              </div>
            )}
          </main>

          <Suspense fallback={null}>
            <CopilotDrawer
              open={copilotOpen}
              onClose={() => setCopilotOpen(false)}
              campaignId={selectedCampaignId}
              onStateChanged={() => loadAll()}
            />
          </Suspense>
        </div>
      </div>

      <Suspense fallback={null}>
        <AuthModal
          open={authModalOpen}
          authStatus={authStatus}
          onClose={() => setAuthModalOpen(false)}
          onAuthChanged={refreshAuth}
        />

        <AllocationSummaryDrawer
          open={ledgerOpen}
          onClose={() => setLedgerOpen(false)}
          dashboard={dashboard}
          onNavigate={(s) => navigateToDashboard(s)}
          onUpdated={() => selectedCampaignId && loadAll(selectedCampaignId)}
        />
      </Suspense>
    </div>
  );
}

export default App;
