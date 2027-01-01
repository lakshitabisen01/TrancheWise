import React, { useState, useEffect, useRef } from 'react';
import {
  ShieldCheck,
  ArrowRight,
  Cpu,
  Users,
  PieChart,
  Activity,
  GitBranch,
  PlusCircle,
  History,
  LayoutDashboard,
  CheckCircle2,
  Menu,
  X,
} from 'lucide-react';
import type { NavSection } from '../types';

interface HomePageProps {
  onOpenDashboard: (section?: NavSection) => void;
  campaignCount: number;
}

const FEATURES: {
  title: string;
  desc: string;
  icon: React.ComponentType<{ className?: string }>;
  section: NavSection;
}[] = [
  {
    title: 'Overview & KPI Control',
    desc: 'Track active budgets, Tranche 1 commitments, ML reach ranges, and live campaign activity.',
    icon: LayoutDashboard,
    section: 'overview',
  },
  {
    title: 'Natural-Language Campaign Builder',
    desc: 'Describe your launch in plain English to extract budget, audience, category, and platforms.',
    icon: PlusCircle,
    section: 'create',
  },
  {
    title: 'Creator Intelligence & Vetting',
    desc: 'Compare creators with 12-post history sparklines, ML view intervals, and risk flags.',
    icon: Users,
    section: 'creators',
  },
  {
    title: '3-Agent AI Command Centre',
    desc: 'Trend Scout, Influencer Intel (Scikit-Learn), and Campaign Auditor work in one pipeline.',
    icon: Cpu,
    section: 'agents',
  },
  {
    title: 'Tranche Budget Allocation',
    desc: 'Split capital into 30% upfront testing and 70% reserved pools with live 2D & 3D views.',
    icon: PieChart,
    section: 'budget',
  },
  {
    title: 'Performance & Reallocation',
    desc: 'Log actual test-post results and approve evidence-weighted Tranche 2 reallocations.',
    icon: GitBranch,
    section: 'reallocation',
  },
];

const STEPS = [
  {
    step: '01',
    title: 'Define Campaign & Run 3 AI Agents',
    detail:
      'Enter a structured or plain-English brief. Trend Scout, Influencer Intel (GBR ML), and Campaign Auditor score and vet every creator.',
  },
  {
    step: '02',
    title: 'Deploy Tranche 1 (30% Testing)',
    detail:
      'Fund only vetted, low-risk creators from the initial testing pool while holding 70% of capital safely in reserve.',
  },
  {
    step: '03',
    title: 'Verify Results & Reallocate Reserve',
    detail:
      'Log actual test-post views and engagement. Review ML error and approve adaptive Tranche 2 capital shifts toward proven performers.',
  },
];

export const HomePage: React.FC<HomePageProps> = ({ onOpenDashboard, campaignCount }) => {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const headerRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    if (!mobileMenuOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMobileMenuOpen(false);
    };
    const onClickOutside = (e: MouseEvent) => {
      if (headerRef.current && !headerRef.current.contains(e.target as Node)) {
        setMobileMenuOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    document.addEventListener('mousedown', onClickOutside);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      document.removeEventListener('mousedown', onClickOutside);
    };
  }, [mobileMenuOpen]);

  return (
    <div className="min-h-screen bg-[#0c0f14] text-[#f3f4f6] flex flex-col">
      {/* Branded Navbar */}
      <header ref={headerRef} className="sticky top-0 z-30 border-b border-[#232936] bg-[#0c0f14]/90 backdrop-blur-md">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
          <div className="flex items-center gap-2.5 shrink-0">
            <div className="w-8 h-8 rounded-lg bg-green-500/15 border border-green-500/30 flex items-center justify-center">
              <ShieldCheck className="w-4 h-4 text-green-400" />
            </div>
            <span className="font-display font-semibold text-base tracking-tight text-white">
              TrancheWise
            </span>
          </div>

          <nav className="hidden lg:flex items-center gap-6 text-sm text-[#9ca3af]">
            <a href="#features" className="hover:text-white transition whitespace-nowrap">
              Features
            </a>
            <a href="#how-it-works" className="hover:text-white transition whitespace-nowrap">
              How It Works
            </a>
            <button
              onClick={() => onOpenDashboard('history')}
              className="hover:text-white transition whitespace-nowrap"
            >
              Campaigns ({campaignCount})
            </button>
          </nav>

          <div className="hidden lg:flex items-center gap-2.5 shrink-0">
            <button
              onClick={() => onOpenDashboard('create')}
              className="px-3.5 py-2 rounded-xl text-xs btn-secondary whitespace-nowrap"
            >
              New Campaign
            </button>
            <button
              onClick={() => onOpenDashboard('overview')}
              className="px-4 py-2 rounded-xl text-xs btn-primary inline-flex items-center gap-1.5 whitespace-nowrap"
            >
              <span>Open Dashboard</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="flex lg:hidden items-center gap-2">
            <button
              onClick={() => onOpenDashboard('overview')}
              className="px-3 py-2 rounded-xl text-xs btn-primary inline-flex items-center gap-1 whitespace-nowrap"
            >
              <span>Dashboard</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
            <button
              onClick={() => setMobileMenuOpen((v) => !v)}
              aria-label={mobileMenuOpen ? 'Close navigation menu' : 'Open navigation menu'}
              aria-expanded={mobileMenuOpen}
              className="p-2 rounded-xl border border-[#232936] bg-[#131720] text-[#d1d5db] hover:text-white hover:border-[#333c4f] transition"
            >
              {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>

        {/* Mobile / Tablet Dropdown Menu */}
        {mobileMenuOpen && (
          <div className="lg:hidden border-t border-[#232936] bg-[#0c0f14]/98 px-4 py-4 space-y-2 animate-fade-up">
            <a
              href="#features"
              onClick={() => setMobileMenuOpen(false)}
              className="block px-3 py-2.5 rounded-xl text-sm text-[#d1d5db] hover:text-white hover:bg-[#131720] transition"
            >
              Features
            </a>
            <a
              href="#how-it-works"
              onClick={() => setMobileMenuOpen(false)}
              className="block px-3 py-2.5 rounded-xl text-sm text-[#d1d5db] hover:text-white hover:bg-[#131720] transition"
            >
              How It Works
            </a>
            <button
              onClick={() => {
                setMobileMenuOpen(false);
                onOpenDashboard('history');
              }}
              className="w-full text-left px-3 py-2.5 rounded-xl text-sm text-[#d1d5db] hover:text-white hover:bg-[#131720] transition"
            >
              Campaigns ({campaignCount})
            </button>
            <div className="pt-2 border-t border-[#232936] flex flex-col sm:flex-row gap-2">
              <button
                onClick={() => {
                  setMobileMenuOpen(false);
                  onOpenDashboard('create');
                }}
                className="w-full sm:w-auto px-4 py-2.5 rounded-xl text-xs btn-secondary text-center"
              >
                New Campaign
              </button>
              <button
                onClick={() => {
                  setMobileMenuOpen(false);
                  onOpenDashboard('overview');
                }}
                className="w-full sm:w-auto px-4 py-2.5 rounded-xl text-xs btn-primary inline-flex items-center justify-center gap-1.5"
              >
                <span>Open Dashboard</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        )}
      </header>

      {/* Hero Section */}
      <main className="flex-1">
        <section className="relative overflow-hidden">
          <div className="pointer-events-none absolute -top-24 left-1/2 -translate-x-1/2 w-[620px] h-[300px] rounded-full bg-green-500/8 blur-3xl" />
          <div className="relative max-w-6xl mx-auto px-4 sm:px-6 pt-14 pb-14 lg:pt-24 lg:pb-20">
            <div className="max-w-3xl space-y-6">
              <div className="animate-fade-up inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-[#131720] border border-[#232936] text-xs text-[#d1d5db]">
                <span className="w-2 h-2 rounded-full bg-green-500 animate-pulse" />
                <span>Evidence-Gated Influencer Capital Allocation</span>
              </div>

              <h1 className="animate-fade-up-delay-1 font-display text-3xl sm:text-5xl lg:text-[3.25rem] font-semibold tracking-tight text-white leading-[1.12]">
                Invest creator budgets in{' '}
                <span className="text-green-400">verified tranches</span>, not guesswork.
              </h1>

              <p className="animate-fade-up-delay-2 text-base sm:text-lg text-[#9ca3af] leading-relaxed max-w-2xl">
                TrancheWise pairs a trained Scikit-Learn performance model with three specialized AI
                agents to vet creators, deploy a controlled initial testing tranche, and reallocate
                reserved capital only after real post results arrive.
              </p>

              <div className="animate-fade-up-delay-2 flex flex-col sm:flex-row sm:flex-wrap sm:items-center gap-3 pt-2">
                <button
                  onClick={() => onOpenDashboard('overview')}
                  className="px-6 py-3.5 rounded-xl text-sm btn-primary inline-flex items-center justify-center gap-2 shadow-lg shadow-green-500/15"
                >
                  <span>Launch Dashboard</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
                <button
                  onClick={() => onOpenDashboard('create')}
                  className="px-5 py-3.5 rounded-xl text-sm btn-secondary inline-flex items-center justify-center gap-2"
                >
                  <PlusCircle className="w-4 h-4 text-green-400" />
                  <span>Create Campaign Brief</span>
                </button>
                <button
                  onClick={() => onOpenDashboard('reallocation')}
                  className="px-4 py-3 rounded-xl text-sm text-[#9ca3af] hover:text-white transition inline-flex items-center justify-center gap-1.5"
                >
                  <Activity className="w-4 h-4 text-green-400" />
                  <span>Review Adaptive Reallocation</span>
                </button>
              </div>

              <div className="pt-4 flex flex-wrap items-center gap-x-6 gap-y-2.5 text-xs text-[#9ca3af]">
                <span className="flex items-center gap-1.5">
                  <CheckCircle2 className="w-3.5 h-3.5 text-green-400 shrink-0" />
                  Real ML quantile intervals (Low / Central / High)
                </span>
                <span className="flex items-center gap-1.5">
                  <CheckCircle2 className="w-3.5 h-3.5 text-green-400 shrink-0" />
                  Clear Actual vs ML vs Simulated labels
                </span>
                <span className="flex items-center gap-1.5">
                  <CheckCircle2 className="w-3.5 h-3.5 text-green-400 shrink-0" />
                  Manager-approved reallocations
                </span>
              </div>
            </div>
          </div>
        </section>

        {/* Features Grid */}
        <section id="features" className="border-t border-[#232936] bg-[#0f131a]/60 py-14 lg:py-20">
          <div className="max-w-6xl mx-auto px-4 sm:px-6 space-y-8">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
              <div>
                <h2 className="font-display text-2xl font-semibold text-white">
                  Platform Capabilities
                </h2>
                <p className="text-sm text-[#9ca3af] mt-1">
                  Every card opens the live workspace in TrancheWise.
                </p>
              </div>
              <button
                onClick={() => onOpenDashboard('history')}
                className="text-xs text-green-400 hover:text-green-300 inline-flex items-center gap-1 font-medium"
              >
                <History className="w-3.5 h-3.5" /> View Campaign Audit History
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {FEATURES.map((f) => {
                const Icon = f.icon;
                return (
                  <button
                    key={f.section}
                    onClick={() => onOpenDashboard(f.section)}
                    className="surface-card surface-card-hover rounded-2xl p-5 text-left flex flex-col justify-between gap-4 group"
                  >
                    <div className="space-y-3">
                      <div className="w-9 h-9 rounded-xl bg-green-500/10 border border-green-500/25 flex items-center justify-center">
                        <Icon className="w-4 h-4 text-green-400" />
                      </div>
                      <div>
                        <h3 className="font-display text-base font-semibold text-white group-hover:text-green-400 transition">
                          {f.title}
                        </h3>
                        <p className="text-xs text-[#9ca3af] leading-relaxed mt-1">{f.desc}</p>
                      </div>
                    </div>
                    <div className="text-xs font-medium text-green-400 inline-flex items-center gap-1">
                      <span>Open workspace</span>
                      <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-0.5 transition-transform" />
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </section>

        {/* How It Works */}
        <section id="how-it-works" className="border-t border-[#232936] py-14 lg:py-20">
          <div className="max-w-6xl mx-auto px-4 sm:px-6 space-y-8">
            <div>
              <h2 className="font-display text-2xl font-semibold text-white">How TrancheWise Works</h2>
              <p className="text-sm text-[#9ca3af] mt-1">
                A disciplined three-stage workflow designed to protect campaign capital.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
              {STEPS.map((st) => (
                <div key={st.step} className="surface-card rounded-2xl p-5 space-y-3">
                  <div className="text-xs font-semibold text-green-400 tabular-nums">
                    STEP {st.step}
                  </div>
                  <h3 className="font-display text-base font-semibold text-white">{st.title}</h3>
                  <p className="text-xs text-[#9ca3af] leading-relaxed">{st.detail}</p>
                </div>
              ))}
            </div>
          </div>
        </section>
      </main>

      {/* Footer */}
      <footer className="border-t border-[#232936] py-6">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-[#6b7280]">
          <div className="flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 text-green-500" />
            <span>TrancheWise • AI-Powered Influencer Investment Platform</span>
          </div>
          <div className="flex items-center gap-4">
            <button onClick={() => onOpenDashboard('overview')} className="hover:text-white transition">
              Dashboard
            </button>
            <button onClick={() => onOpenDashboard('agents')} className="hover:text-white transition">
              AI Agents
            </button>
            <button onClick={() => onOpenDashboard('budget')} className="hover:text-white transition">
              Tranches
            </button>
          </div>
        </div>
      </footer>
    </div>
  );
};
