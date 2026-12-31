import React, { useEffect, useState, useCallback } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Loader2, AlertTriangle, RefreshCw } from 'lucide-react';
import type { Campaign, CampaignDashboardData, NavSection, ThemeId } from './types';
import { api } from './api';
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
import { AICommandCentre3D } from './components/three/AICommandCentre3D';
import { BudgetVisualisation3D } from './components/three/BudgetVisualisation3D';
import { PerformanceReallocation3D } from './components/three/PerformanceReallocation3D';

export function App() {
  const [activeSection, setActiveSection] = useState<NavSection>('overview');
  const [campaigns, setCampaigns] = useState<Campaign[]>([]);
  const [selectedCampaignId, setSelectedCampaignId] = useState<number | null>(null);
  const [dashboard, setDashboard] = useState<CampaignDashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [copilotOpen, setCopilotOpen] = useState(false);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [theme, setTheme] = useState<ThemeId>('emerald-gold');

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
  }, [theme]);

  const loadAll = useCallback(async (targetId?: number) => {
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
  }, [selectedCampaignId]);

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

  const flaggedCount =
    dashboard?.recommendations.filter((r) => r.risk_level === 'high').length ?? 0;
  const pendingReallocation =
    dashboard?.reallocation_proposals.some((p) => p.status === 'pending') ?? false;

  const budget3DNode = dashboard ? (
    <BudgetVisualisation3D
      totalBudget={dashboard.campaign.total_budget}
      initialPct={dashboard.campaign.initial_tranche_pct}
      spentBudget={dashboard.campaign.spent_budget}
    />
  ) : null;

  return (
    <div className="h-screen w-screen overflow-hidden flex bg-[#050814] text-slate-100">
      {/* Desktop Sidebar */}
      <div className="hidden lg:flex">
        <Sidebar
          activeSection={activeSection}
          onSelect={setActiveSection}
          flaggedCount={flaggedCount}
          pendingReallocation={pendingReallocation}
        />
      </div>

      {/* Mobile Sidebar Overlay */}
      {mobileNavOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div className="relative z-10">
            <Sidebar
              activeSection={activeSection}
              onSelect={(s) => {
                setActiveSection(s);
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
          onNavigate={setActiveSection}
          onRefresh={() => loadAll()}
          loading={loading}
          onToggleCopilot={() => setCopilotOpen((v) => !v)}
          copilotOpen={copilotOpen}
          onToggleMobileNav={() => setMobileNavOpen((v) => !v)}
          theme={theme}
          onChangeTheme={setTheme}
        />

        <div className="flex-1 flex overflow-hidden">
          <main className="flex-1 overflow-y-auto p-4 lg:p-6">
            {loading && !dashboard ? (
              <div className="h-full flex flex-col items-center justify-center gap-3 text-slate-400">
                <Loader2 className="w-8 h-8 animate-spin text-cyan-400" />
                <p className="text-sm">Loading TrancheWise intelligence & ML models...</p>
              </div>
            ) : error && !dashboard ? (
              <div className="h-full flex flex-col items-center justify-center gap-4 text-center max-w-md mx-auto">
                <AlertTriangle className="w-10 h-10 text-amber-400" />
                <div className="text-base font-semibold text-white">Backend Connection Error</div>
                <p className="text-xs text-slate-400">{error}</p>
                <button
                  onClick={() => loadAll()}
                  className="px-4 py-2 rounded-xl bg-purple-600 text-white text-xs font-semibold flex items-center gap-2"
                >
                  <RefreshCw className="w-3.5 h-3.5" /> Retry Connection
                </button>
              </div>
            ) : (
              <AnimatePresence mode="wait">
                <motion.div
                  key={activeSection}
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -6 }}
                  transition={{ duration: 0.18 }}
                  className="max-w-7xl mx-auto"
                >
                  {activeSection === 'create' && (
                    <CreateCampaignSection
                      onCampaignCreated={(newId) => {
                        loadAll(newId);
                        setActiveSection('overview');
                      }}
                    />
                  )}

                  {dashboard && activeSection === 'overview' && (
                    <OverviewSection
                      data={dashboard}
                      campaigns={campaigns}
                      onNavigate={setActiveSection}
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
                      command3D={(statuses) => <AICommandCentre3D statuses={statuses} />}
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
                        <PerformanceReallocation3D
                          recommendations={dashboard.recommendations}
                          performanceLogs={dashboard.performance_logs}
                          latestProposal={dashboard.reallocation_proposals[0] || null}
                        />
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
                        setActiveSection('overview');
                      }}
                    />
                  )}
                </motion.div>
              </AnimatePresence>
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
