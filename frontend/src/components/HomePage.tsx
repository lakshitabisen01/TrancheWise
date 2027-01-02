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
  accent: string;
}[] = [
  {
    title: 'Campaign Overview',
    desc: 'Track your total budget, Tranche 1 commitments, expected reach, and recent decisions in one calm workspace.',
    icon: LayoutDashboard,
    section: 'overview',
    accent: 'bg-[#EEF2FF] text-[#4F46E5] border-[#C7D2FE]',
  },
  {
    title: 'Natural-Language Campaign Builder',
    desc: 'Describe your launch in plain English to extract budget, audience, category, and target platforms.',
    icon: PlusCircle,
    section: 'create',
    accent: 'bg-[#ECFDF5] text-[#059669] border-[#A7F3D0]',
  },
  {
    title: 'Creators & Audience Fit',
    desc: 'Compare real creators side by side with predicted view ranges, pricing, and clear risk explanations.',
    icon: Users,
    section: 'creators',
    accent: 'bg-[#EEF2FF] text-[#4F46E5] border-[#C7D2FE]',
  },
  {
    title: 'AI Insights & Risk Audit',
    desc: 'Trend Scout, Influencer Intel, and Campaign Auditor explain why each creator fits or carries risk.',
    icon: Cpu,
    section: 'agents',
    accent: 'bg-[#F1F5F9] text-[#0F172A] border-[#CBD5E1]',
  },
  {
    title: 'Tranche Budget Control',
    desc: 'Invest ~30% in initial creator tests while keeping ~70% safely reserved until real results arrive.',
    icon: PieChart,
    section: 'budget',
    accent: 'bg-[#FFFBEB] text-[#D97706] border-[#FDE68A]',
  },
  {
    title: 'Test Results & Reallocation',
    desc: 'Log actual post outcomes and approve evidence-backed Tranche 2 shifts toward proven performers.',
    icon: GitBranch,
    section: 'reallocation',
    accent: 'bg-[#ECFDF5] text-[#059669] border-[#A7F3D0]',
  },
];

const STEPS = [
  {
    step: '01',
    title: 'Define Your Goal & Vet Creators',
    detail:
      'Share your product, audience, and budget. Our three AI specialists score trend fit, forecast reach ranges, and flag risky metrics.',
    tag: 'Predict',
    tagCls: 'bg-[#EEF2FF] text-[#4338CA]',
  },
  {
    step: '02',
    title: 'Test Small with Tranche 1 (30%)',
    detail:
      'Fund only vetted creators from your initial testing pool while holding 70% of your budget safely in reserve.',
    tag: 'Protect',
    tagCls: 'bg-[#FFFBEB] text-[#B45309]',
  },
  {
    step: '03',
    title: 'Verify Results & Scale Winners',
    detail:
      'Record real test-post views and engagement. Review how predictions compared and approve Tranche 2 shifts with full control.',
    tag: 'Scale',
    tagCls: 'bg-[#ECFDF5] text-[#047857]',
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
    <div className="min-h-screen bg-[#F8FAFC] text-[#0F172A] flex flex-col">
      {/* Header */}
      <header ref={headerRef} className="sticky top-0 z-30 border-b border-[#E2E8F0] bg-white/90 backdrop-blur-md">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
          <div className="flex items-center gap-2.5 shrink-0">
            <div className="w-8 h-8 rounded-lg bg-[#4F46E5] flex items-center justify-center shadow-xs">
              <ShieldCheck className="w-4 h-4 text-white" />
            </div>
            <span className="font-display font-semibold text-base tracking-tight text-[#0F172A]">
              TrancheWise
            </span>
          </div>

          <nav className="hidden lg:flex items-center gap-6 text-sm text-[#475569]">
            <a href="#features" className="hover:text-[#0F172A] font-medium transition whitespace-nowrap">
              Features
            </a>
            <a href="#how-it-works" className="hover:text-[#0F172A] font-medium transition whitespace-nowrap">
              How It Works
            </a>
            <button
              onClick={() => onOpenDashboard('history')}
              className="hover:text-[#0F172A] font-medium transition whitespace-nowrap"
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
              className="p-2 rounded-xl border border-[#CBD5E1] bg-white text-[#0F172A] transition"
            >
              {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>

        {/* Mobile / Tablet Dropdown Menu */}
        {mobileMenuOpen && (
          <div className="lg:hidden border-t border-[#E2E8F0] bg-white px-4 py-4 space-y-2 animate-fade-up">
            <a
              href="#features"
              onClick={() => setMobileMenuOpen(false)}
              className="block px-3 py-2.5 rounded-xl text-sm text-[#475569] hover:text-[#0F172A] hover:bg-[#F8FAFC] transition"
            >
              Features
            </a>
            <a
              href="#how-it-works"
              onClick={() => setMobileMenuOpen(false)}
              className="block px-3 py-2.5 rounded-xl text-sm text-[#475569] hover:text-[#0F172A] hover:bg-[#F8FAFC] transition"
            >
              How It Works
            </a>
            <button
              onClick={() => {
                setMobileMenuOpen(false);
                onOpenDashboard('history');
              }}
              className="w-full text-left px-3 py-2.5 rounded-xl text-sm text-[#475569] hover:text-[#0F172A] hover:bg-[#F8FAFC] transition"
            >
              Campaigns ({campaignCount})
            </button>
            <div className="pt-2 border-t border-[#E2E8F0] flex flex-col sm:flex-row gap-2">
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
          <div className="max-w-6xl mx-auto px-4 sm:px-6 pt-12 pb-14 lg:pt-20 lg:pb-20 grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
            <div className="lg:col-span-7 space-y-6">
              <div className="animate-fade-up inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-[#EEF2FF] border border-[#C7D2FE] text-xs font-medium text-[#4338CA]">
                <span className="w-2 h-2 rounded-full bg-[#4F46E5]" />
                <span>Intelligent Influencer Capital Allocation</span>
              </div>

              <h1 className="animate-fade-up-delay-1 font-display text-3xl sm:text-5xl lg:text-[3.15rem] font-semibold tracking-tight text-[#0F172A] leading-[1.12]">
                Invest creator budgets in{' '}
                <span className="text-[#4F46E5]">verified tranches</span>, not guesswork.
              </h1>

              <p className="animate-fade-up-delay-2 text-base sm:text-lg text-[#475569] leading-relaxed max-w-2xl">
                Instead of paying influencers upfront and hoping for results, TrancheWise helps you
                predict performance, test with a controlled 30% tranche, verify real outcomes, and
                scale proven creators with your approval.
              </p>

              <div className="animate-fade-up-delay-2 flex flex-col sm:flex-row sm:flex-wrap sm:items-center gap-3 pt-1">
                <button
                  onClick={() => onOpenDashboard('overview')}
                  className="px-6 py-3.5 rounded-xl text-sm btn-primary inline-flex items-center justify-center gap-2"
                >
                  <span>Launch Dashboard</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
                <button
                  onClick={() => onOpenDashboard('create')}
                  className="px-5 py-3.5 rounded-xl text-sm btn-secondary inline-flex items-center justify-center gap-2"
                >
                  <PlusCircle className="w-4 h-4 text-[#4F46E5]" />
                  <span>Create Campaign Brief</span>
                </button>
                <button
                  onClick={() => onOpenDashboard('reallocation')}
                  className="px-4 py-3 rounded-xl text-sm text-[#475569] hover:text-[#0F172A] font-medium transition inline-flex items-center justify-center gap-1.5"
                >
                  <Activity className="w-4 h-4 text-[#4F46E5]" />
                  <span>Adaptive Reallocation</span>
                </button>
              </div>

              <div className="pt-3 flex flex-wrap items-center gap-x-6 gap-y-2.5 text-xs text-[#475569]">
                <span className="flex items-center gap-1.5">
                  <CheckCircle2 className="w-3.5 h-3.5 text-[#059669] shrink-0" />
                  Trained ML forecasts with confidence ranges
                </span>
                <span className="flex items-center gap-1.5">
                  <CheckCircle2 className="w-3.5 h-3.5 text-[#059669] shrink-0" />
                  Real YouTube & verified campaign metrics
                </span>
                <span className="flex items-center gap-1.5">
                  <CheckCircle2 className="w-3.5 h-3.5 text-[#059669] shrink-0" />
                  Manager approval required before releasing reserve
                </span>
              </div>
            </div>

            {/* Hero Capital Discipline Visual Card */}
            <div className="lg:col-span-5">
              <div className="surface-card rounded-3xl p-6 space-y-5">
                <div className="flex items-center justify-between border-b border-[#E2E8F0] pb-3.5">
                  <div>
                    <div className="text-[11px] font-semibold uppercase tracking-wider text-[#64748B]">
                      TrancheWise Discipline
                    </div>
                    <div className="font-display text-base font-semibold text-[#0F172A] mt-0.5">
                      Two-Stage Capital Protection
                    </div>
                  </div>
                  <span className="px-2.5 py-1 rounded-full text-[11px] font-semibold bg-[#ECFDF5] text-[#047857] border border-[#A7F3D0] whitespace-nowrap shrink-0">
                    Zero Blind Spend
                  </span>
                </div>

                <div className="space-y-3">
                  <div className="p-3.5 rounded-2xl bg-[#F8FAFC] border border-[#E2E8F0] flex items-center justify-between gap-3">
                    <div>
                      <div className="text-xs font-semibold text-[#0F172A]">Tranche 1 • Initial Testing</div>
                      <div className="text-[11px] text-[#475569] mt-0.5">
                        Deploy to vetted, low-risk creators first
                      </div>
                    </div>
                    <span className="font-display text-lg font-bold text-[#4F46E5] tabular-nums">30%</span>
                  </div>

                  <div className="p-3.5 rounded-2xl bg-[#F8FAFC] border border-[#E2E8F0] flex items-center justify-between gap-3">
                    <div>
                      <div className="text-xs font-semibold text-[#0F172A]">Tranche 2 • Protected Reserve</div>
                      <div className="text-[11px] text-[#475569] mt-0.5">
                        Held safely until test-post results arrive
                      </div>
                    </div>
                    <span className="font-display text-lg font-bold text-[#0F172A] tabular-nums">70%</span>
                  </div>
                </div>

                <div className="p-3.5 rounded-2xl bg-[#0F172A] text-white flex items-center justify-between gap-3">
                  <div className="text-xs leading-relaxed">
                    <span className="font-semibold text-[#A5B4FC]">Human-in-the-loop:</span>{' '}
                    <span className="text-[#CBD5E1]">
                      You review every score shift before reserved funds are released.
                    </span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Features Grid */}
        <section id="features" className="border-t border-[#E2E8F0] bg-white py-14 lg:py-20">
          <div className="max-w-6xl mx-auto px-4 sm:px-6 space-y-8">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
              <div>
                <h2 className="font-display text-2xl font-semibold text-[#0F172A]">
                  Everything You Need in One Workspace
                </h2>
                <p className="text-sm text-[#475569] mt-1">
                  Select any card to jump directly into that part of your campaign.
                </p>
              </div>
              <button
                onClick={() => onOpenDashboard('history')}
                className="text-xs text-[#4F46E5] hover:text-[#4338CA] inline-flex items-center gap-1 font-semibold"
              >
                <History className="w-3.5 h-3.5" /> View Campaign History
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
              {FEATURES.map((f) => {
                const Icon = f.icon;
                return (
                  <button
                    key={f.section}
                    onClick={() => onOpenDashboard(f.section)}
                    className="surface-card surface-card-hover rounded-2xl p-5 text-left flex flex-col justify-between gap-4 group"
                  >
                    <div className="space-y-3">
                      <div className={`w-10 h-10 rounded-xl border flex items-center justify-center ${f.accent}`}>
                        <Icon className="w-4 h-4" />
                      </div>
                      <div>
                        <h3 className="font-display text-base font-semibold text-[#0F172A] group-hover:text-[#4F46E5] transition">
                          {f.title}
                        </h3>
                        <p className="text-xs text-[#475569] leading-relaxed mt-1">{f.desc}</p>
                      </div>
                    </div>
                    <div className="text-xs font-semibold text-[#4F46E5] inline-flex items-center gap-1">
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
        <section id="how-it-works" className="border-t border-[#E2E8F0] py-14 lg:py-20">
          <div className="max-w-6xl mx-auto px-4 sm:px-6 space-y-8">
            <div>
              <h2 className="font-display text-2xl font-semibold text-[#0F172A]">How TrancheWise Works</h2>
              <p className="text-sm text-[#475569] mt-1">
                A disciplined three-stage workflow built to protect your marketing budget.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
              {STEPS.map((st) => (
                <div key={st.step} className="surface-card rounded-2xl p-6 space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-[#4F46E5] tabular-nums">
                      STEP {st.step}
                    </span>
                    <span className={`px-2 py-0.5 rounded-md text-[10px] font-semibold uppercase ${st.tagCls}`}>
                      {st.tag}
                    </span>
                  </div>
                  <h3 className="font-display text-base font-semibold text-[#0F172A]">{st.title}</h3>
                  <p className="text-xs text-[#475569] leading-relaxed">{st.detail}</p>
                </div>
              ))}
            </div>
          </div>
        </section>
      </main>

      {/* Footer */}
      <footer className="border-t border-[#E2E8F0] bg-white py-6">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-[#475569]">
          <div className="flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 text-[#4F46E5]" />
            <span className="font-medium text-[#0F172A]">TrancheWise</span>
            <span>• Intelligent Influencer Capital Platform</span>
          </div>
          <div className="flex items-center gap-5">
            <button onClick={() => onOpenDashboard('overview')} className="hover:text-[#0F172A] font-medium transition">
              Dashboard
            </button>
            <button onClick={() => onOpenDashboard('agents')} className="hover:text-[#0F172A] font-medium transition">
              AI Insights
            </button>
            <button onClick={() => onOpenDashboard('budget')} className="hover:text-[#0F172A] font-medium transition">
              Budget Tranches
            </button>
          </div>
        </div>
      </footer>
    </div>
  );
};
