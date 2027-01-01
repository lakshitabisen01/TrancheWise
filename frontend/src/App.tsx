import React, { Suspense, lazy, useEffect, useState, useCallback } from 'react';
import { Loader2, AlertTriangle, RefreshCw } from 'lucide-react';
import type { Campaign, CampaignDashboardData, NavSection } from './types';
import { api } from './api';
import { HomePage } from './components/HomePage';
import { Sidebar } from './components/Sidebar';
import { TopBar } from './components/TopBar';
import { CopilotDrawer } from './components/CopilotDrawer';
import { OverviewSection } from './components/OverviewSection';
import { CreateCampaignSection } from './components/CreateCampaignSection';
import { CreatorIntelligenceSection } from './components/CreatorIntelligenceSection';
import { AgentCentreSection } from './components/AgentCentreSection';
import { BudgetAllocationSection } from './components/BudgetAllocationSection';
import { PerformanceTrackingSection } from './components/PerformanceTrackingSection';
import { AdaptiveReallocationSection } from './components/AdaptiveReallocationSection';
import { CampaignHistorySection } from './components/CampaignHistorySection';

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
  <div className="w-full h-full flex items-center justify-center text-xs text-[#9ca3af] gap-2">
    <Loader2 className="w-4 h-4 animate-spin text-green-400" />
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
    async (targetId?: number) => {
      setLoading(true);
      setError(null);
      try {
        const list = await api.listCampaigns();
        setCampaigns(list);
        const cid = targetId ?? selectedCampaignId ?? list[0]?.id ?? null;
        if (cid !== null) {
          setSelectedCampaignId(cid);
          const dash = await api.getDashboard(cid);
          setDashboard(dash);
        } else {
          setDashboard(null);
        }
      } catch (err: any) {
        setError(err.message || 'Unable to connect to TrancheWise backend.');
      } finally {
        setLoading(false);
      }
    },
    [selectedCampaignId]
  );

  useEffect(() => {
    loadAll();
  }, []);

  const handleSelectCampaign = async (id: number) => {
    setSelectedCampaignId(id);
    setLoading(true);
    try {
      const dash = await api.getDashboard(id);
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
    <div className="h-screen w-screen overflow-hidden flex bg-[#0c0f14] text-[#f3f4f6]">
      {/* Desktop Sidebar */}
      <div className="hidden lg:flex">
        <Sidebar
          activeSection={activeSection}
          onSelect={(s) => navigateToDashboard(s)}
          onGoHome={navigateHome}
          flaggedCount={flaggedCount}
          pendingReallocation={pendingReallocation}
        />
      </div>

      {/* Mobile Sidebar Overlay */}
      {mobileNavOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div className="relative z-10 flex">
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
          </div>
          <div
            className="flex-1 bg-black/60 backdrop-blur-sm"
            onClick={() => setMobileNavOpen(false)}
          />
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0 overflow-hidden">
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
        />

        <div className="flex-1 flex overflow-hidden">
          <main className="flex-1 overflow-y-auto p-4 lg:p-6">
            {loading && !dashboard ? (
              <div className="h-full flex flex-col items-center justify-center gap-3 text-[#9ca3af]">
                <Loader2 className="w-7 h-7 animate-spin text-green-400" />
                <p className="text-sm">Loading TrancheWise intelligence & ML models...</p>
              </div>
            ) : error && !dashboard ? (
              <div className="h-full flex flex-col items-center justify-center gap-4 text-center max-w-md mx-auto">
                <AlertTriangle className="w-10 h-10 text-amber-400" />
                <div className="text-base font-semibold text-white">Backend Connection Error</div>
                <p className="text-xs text-[#9ca3af]">{error}</p>
                <button
                  onClick={() => loadAll()}
                  className="px-4 py-2 rounded-xl btn-primary text-xs inline-flex items-center gap-2"
                >
                  <RefreshCw className="w-3.5 h-3.5" /> Retry Connection
                </button>
              </div>
            ) : (
              <div className="max-w-7xl mx-auto">
                {activeSection === 'create' && (
                  <CreateCampaignSection
                    onCampaignCreated={(newId) => {
                      loadAll(newId);
                      navigateToDashboard('overview');
                    }}
                  />
                )}

                {dashboard && activeSection === 'overview' && (
                  <OverviewSection
                    data={dashboard}
                    campaigns={campaigns}
                    onNavigate={(s) => navigateToDashboard(s)}
                    budget3D={budget3DNode}
                  />
                )}

                {dashboard && activeSection === 'creators' && (
                  <CreatorIntelligenceSection
                    campaignId={dashboard.campaign.id}
                    recommendations={dashboard.recommendations}
                    onUpdated={() => loadAll(dashboard.campaign.id)}
                  />
                )}

                {dashboard && activeSection === 'agents' && (
                  <AgentCentreSection
                    campaignId={dashboard.campaign.id}
                    agentRuns={dashboard.agent_runs}
                    mlMetrics={dashboard.ml_metrics}
                    onAgentsCompleted={() => loadAll(dashboard.campaign.id)}
                    command3D={(statuses) => (
                      <Suspense fallback={ThreeFallback}>
                        <AICommandCentre3D statuses={statuses} />
                      </Suspense>
                    )}
                  />
                )}

                {dashboard && activeSection === 'budget' && (
                  <BudgetAllocationSection
                    campaign={dashboard.campaign}
                    recommendations={dashboard.recommendations}
                    onUpdated={() => loadAll(dashboard.campaign.id)}
                    budget3D={budget3DNode}
                  />
                )}

                {dashboard && activeSection === 'performance' && (
                  <PerformanceTrackingSection
                    campaignId={dashboard.campaign.id}
                    recommendations={dashboard.recommendations}
                    performanceLogs={dashboard.performance_logs}
                    onLogged={() => loadAll(dashboard.campaign.id)}
                  />
                )}

                {dashboard && activeSection === 'reallocation' && (
                  <AdaptiveReallocationSection
                    campaignId={dashboard.campaign.id}
                    proposals={dashboard.reallocation_proposals}
                    performanceLogs={dashboard.performance_logs}
                    onUpdated={() => loadAll(dashboard.campaign.id)}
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

                {dashboard && activeSection === 'history' && (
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
              </div>
            )}
          </main>

          <CopilotDrawer
            open={copilotOpen}
            onClose={() => setCopilotOpen(false)}
            campaignId={selectedCampaignId}
            onStateChanged={() => loadAll()}
          />
        </div>
      </div>
    </div>
  );
}

export default App;
