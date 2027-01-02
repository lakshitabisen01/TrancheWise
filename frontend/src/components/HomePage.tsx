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
    title: 'Executive Overview',
    desc: 'Monitor total campaign capital, Tranche 1 commitments, expected reach ranges, and live audit posture.',
    icon: LayoutDashboard,
    section: 'overview',
    accent: 'bg-[#DDE7E1] text-[#1E4D3B] border-[#B6CEC0]',
  },
  {
    title: 'Campaign Brief Builder',
    desc: 'Describe your launch in plain English to extract budget, audience, category, and target platforms.',
    icon: PlusCircle,
    section: 'create',
    accent: 'bg-[#ECE7DD] text-[#1C2420] border-[#CFC8BA]',
  },
  {
    title: 'Creator & Fit Gallery',
    desc: 'Filter real creators by category, risk, and tier with ML view ranges, pricing, and clear explanations.',
    icon: Users,
    section: 'creators',
    accent: 'bg-[#DDE7E1] text-[#1E4D3B] border-[#B6CEC0]',
  },
  {
    title: 'AI Insights & Risk Audit',
    desc: 'Trend Scout, Influencer Intel, and Campaign Auditor explain why each creator fits or carries risk.',
    icon: Cpu,
    section: 'agents',
    accent: 'bg-[#ECE7DD] text-[#1C2420] border-[#CFC8BA]',
  },
  {
    title: 'Tranche Budget Control',
    desc: 'Deploy ~30% in initial creator tests while holding ~70% safely in reserve until real results arrive.',
    icon: PieChart,
    section: 'budget',
    accent: 'bg-[#C98A2B]/15 text-[#8B5A12] border-[#C98A2B]/40',
  },
  {
    title: 'Adaptive Reallocation',
    desc: 'Log verified test-post outcomes and approve evidence-backed Tranche 2 shifts toward proven winners.',
    icon: GitBranch,
    section: 'reallocation',
    accent: 'bg-[#C45D3E]/12 text-[#9F3E22] border-[#C45D3E]/35',
  },
];

const WORKFLOW_STEPS = [
  {
    step: '01',
    title: 'Campaign Setup',
    detail: 'Define your product, target audience, and total budget in plain English or structured fields.',
    section: 'create' as NavSection,
    tag: 'Brief',
  },
  {
    step: '02',
    title: 'Creator Selection',
    detail: 'Three AI specialists score trend alignment, predict reach intervals, and audit historical reliability.',
    section: 'creators' as NavSection,
    tag: 'Vetting',
  },
  {
    step: '03',
    title: 'Tranche Allocation',
    detail: 'Commit ~30% to initial creator testing while protecting ~70% in a gated reserve pool.',
    section: 'budget' as NavSection,
    tag: '30 / 70 Split',
  },
  {
    step: '04',
    title: 'Review & Confirmation',
    detail: 'Compare actual test results against ML forecasts and explicitly approve Tranche 2 capital shifts.',
    section: 'reallocation' as NavSection,
    tag: 'Approval',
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
    <div className="min-h-screen bg-[#F6F3EC] text-[#1C2420] flex flex-col">
      {/* Header */}
      <header ref={headerRef} className="sticky top-0 z-30 border-b border-[#DED8CC] bg-[#F6F3EC]/95 backdrop-blur-md">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
          <div className="flex items-center gap-2.5 shrink-0">
            <div className="w-8 h-8 rounded-lg bg-[#1E4D3B] flex items-center justify-center shadow-xs">
              <ShieldCheck className="w-4 h-4 text-[#FCFBF8]" />
            </div>
            <span className="font-display font-bold text-xl tracking-wide uppercase text-[#1C2420]">
              TrancheWise
            </span>
          </div>

          <nav className="hidden lg:flex items-center gap-6 text-sm text-[#5C645E]">
            <a href="#features" className="hover:text-[#1C2420] font-medium transition whitespace-nowrap">
              Capabilities
            </a>
            <a href="#how-it-works" className="hover:text-[#1C2420] font-medium transition whitespace-nowrap">
              4-Step Workflow
            </a>
            <button
              onClick={() => onOpenDashboard('history')}
              className="hover:text-[#1C2420] font-medium transition whitespace-nowrap"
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
              className="p-2 rounded-xl border border-[#CFC8BA] bg-[#FCFBF8] text-[#1C2420] transition"
            >
              {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>

        {/* Mobile / Tablet Dropdown Menu */}
        {mobileMenuOpen && (
          <div className="lg:hidden border-t border-[#DED8CC] bg-[#FCFBF8] px-4 py-4 space-y-2 animate-fade-up">
            <a
              href="#features"
              onClick={() => setMobileMenuOpen(false)}
              className="block px-3 py-2.5 rounded-xl text-sm text-[#5C645E] hover:text-[#1C2420] hover:bg-[#F6F3EC] transition"
            >
              Capabilities
            </a>
            <a
              href="#how-it-works"
              onClick={() => setMobileMenuOpen(false)}
              className="block px-3 py-2.5 rounded-xl text-sm text-[#5C645E] hover:text-[#1C2420] hover:bg-[#F6F3EC] transition"
            >
              4-Step Workflow
            </a>
            <button
              onClick={() => {
                setMobileMenuOpen(false);
                onOpenDashboard('history');
              }}
              className="w-full text-left px-3 py-2.5 rounded-xl text-sm text-[#5C645E] hover:text-[#1C2420] hover:bg-[#F6F3EC] transition"
            >
              Campaigns ({campaignCount})
            </button>
            <div className="pt-2 border-t border-[#DED8CC] flex flex-col sm:flex-row gap-2">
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

      {/* Bold Type-Led Editorial Hero */}
      <main className="flex-1">
        <section className="relative overflow-hidden">
          <div className="max-w-6xl mx-auto px-4 sm:px-6 pt-12 pb-14 lg:pt-20 lg:pb-20 grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
            <div className="lg:col-span-7 space-y-6">
              <div className="animate-fade-up inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-[#ECE7DD] border border-[#CFC8BA] text-xs font-semibold text-[#1C2420]">
                <span className="w-2 h-2 rounded-full bg-[#1E4D3B]" />
                <span>Evidence-Gated Influencer Capital Platform</span>
              </div>

              <h1 className="animate-fade-up-delay-1 font-display text-4xl sm:text-6xl lg:text-[4.1rem] font-bold uppercase tracking-tight text-[#1C2420] leading-[0.98]">
                Invest creator capital in{' '}
                <span className="text-[#1E4D3B]">verified tranches</span>, not guesswork.
              </h1>

              <p className="animate-fade-up-delay-2 text-base sm:text-lg text-[#5C645E] leading-relaxed max-w-2xl">
                Replace blind upfront sponsorships with disciplined capital allocation. Predict creator
                reach, test with a controlled 30% tranche, verify real post outcomes, and release
                reserved funds only with Brand Manager approval.
              </p>

              <div className="animate-fade-up-delay-2 flex flex-col sm:flex-row sm:flex-wrap sm:items-center gap-3 pt-1">
                <button
                  onClick={() => onOpenDashboard('overview')}
                  className="px-6 py-3.5 rounded-xl text-sm btn-primary inline-flex items-center justify-center gap-2"
                >
                  <span>Launch Workspace</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
                <button
                  onClick={() => onOpenDashboard('create')}
                  className="px-5 py-3.5 rounded-xl text-sm btn-secondary inline-flex items-center justify-center gap-2"
                >
                  <PlusCircle className="w-4 h-4 text-[#1E4D3B]" />
                  <span>Create Campaign Brief</span>
                </button>
                <button
                  onClick={() => onOpenDashboard('reallocation')}
                  className="px-4 py-3 rounded-xl text-sm text-[#5C645E] hover:text-[#1C2420] font-medium transition inline-flex items-center justify-center gap-1.5"
                >
                  <Activity className="w-4 h-4 text-[#C45D3E]" />
                  <span>Adaptive Reallocation</span>
                </button>
              </div>

              <div className="pt-3 flex flex-wrap items-center gap-x-6 gap-y-2.5 text-xs text-[#5C645E]">
                <span className="flex items-center gap-1.5">
                  <CheckCircle2 className="w-3.5 h-3.5 text-[#1E4D3B] shrink-0" />
                  Trained ML quantile intervals
                </span>
                <span className="flex items-center gap-1.5">
                  <CheckCircle2 className="w-3.5 h-3.5 text-[#1E4D3B] shrink-0" />
                  Real YouTube &amp; verified metrics
                </span>
                <span className="flex items-center gap-1.5">
                  <CheckCircle2 className="w-3.5 h-3.5 text-[#1E4D3B] shrink-0" />
                  Mandatory manager approval
                </span>
              </div>
            </div>

            {/* Capital Discipline Editorial Card */}
            <div className="lg:col-span-5">
              <div className="surface-card rounded-3xl p-6 space-y-5">
                <div className="flex items-center justify-between border-b border-[#DED8CC] pb-3.5 gap-2">
                  <div>
                    <div className="text-[11px] font-semibold uppercase tracking-wider text-[#7D847E]">
                      Capital Discipline
                    </div>
                    <div className="font-display text-xl font-bold uppercase tracking-wide text-[#1C2420] mt-0.5">
                      Two-Stage Tranche Architecture
                    </div>
                  </div>
                  <span className="px-2.5 py-1 rounded-full text-[11px] font-semibold bg-[#DDE7E1] text-[#1E4D3B] border border-[#B6CEC0] whitespace-nowrap shrink-0">
                    Zero Blind Spend
                  </span>
                </div>

                <div className="space-y-3">
                  <div className="p-4 rounded-2xl bg-[#F6F3EC] border border-[#DED8CC] flex items-center justify-between gap-3">
                    <div>
                      <div className="text-xs font-semibold text-[#1C2420]">Tranche 1 • Initial Testing</div>
                      <div className="text-[11px] text-[#5C645E] mt-0.5">
                        Deploy to vetted, low-risk creators first
                      </div>
                    </div>
                    <span className="font-display text-2xl font-bold text-[#1E4D3B] tabular-nums">30%</span>
                  </div>

                  <div className="p-4 rounded-2xl bg-[#F6F3EC] border border-[#DED8CC] flex items-center justify-between gap-3">
                    <div>
                      <div className="text-xs font-semibold text-[#1C2420]">Tranche 2 • Protected Reserve</div>
                      <div className="text-[11px] text-[#5C645E] mt-0.5">
                        Held safely until test-post results arrive
                      </div>
                    </div>
                    <span className="font-display text-2xl font-bold text-[#1C2420] tabular-nums">70%</span>
                  </div>
                </div>

                <div className="p-4 rounded-2xl bg-[#1C2420] text-[#FCFBF8] flex items-center justify-between gap-3">
                  <div className="text-xs leading-relaxed">
                    <span className="font-semibold text-[#C98A2B]">Human-in-the-loop:</span>{' '}
                    <span className="text-[#D4D7D2]">
                      Every reallocation proposal requires explicit Brand Manager sign-off.
                    </span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Interactive Capabilities Gallery */}
        <section id="features" className="border-t border-[#DED8CC] bg-[#FCFBF8] py-14 lg:py-20">
          <div className="max-w-6xl mx-auto px-4 sm:px-6 space-y-8">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
              <div>
                <div className="text-[11px] font-semibold uppercase tracking-widest text-[#1E4D3B] mb-1">
                  Platform Architecture
                </div>
                <h2 className="font-display text-3xl sm:text-4xl font-bold uppercase tracking-tight text-[#1C2420]">
                  Designed for Capital Stewardship
                </h2>
                <p className="text-sm text-[#5C645E] mt-1">
                  Select any module to open that workspace directly.
                </p>
              </div>
              <button
                onClick={() => onOpenDashboard('history')}
                className="text-xs text-[#1E4D3B] hover:text-[#163B2D] inline-flex items-center gap-1 font-semibold"
              >
                <History className="w-3.5 h-3.5" /> View Campaign Audit Trail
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
                        <h3 className="font-display text-xl font-semibold uppercase tracking-wide text-[#1C2420] group-hover:text-[#1E4D3B] transition">
                          {f.title}
                        </h3>
                        <p className="text-xs text-[#5C645E] leading-relaxed mt-1">{f.desc}</p>
                      </div>
                    </div>
                    <div className="text-xs font-semibold text-[#1E4D3B] inline-flex items-center gap-1">
                      <span>Open module</span>
                      <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-0.5 transition-transform" />
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </section>

        {/* 4-Step Campaign Funding Workflow */}
        <section id="how-it-works" className="border-t border-[#DED8CC] py-14 lg:py-20">
          <div className="max-w-6xl mx-auto px-4 sm:px-6 space-y-8">
            <div>
              <div className="text-[11px] font-semibold uppercase tracking-widest text-[#C45D3E] mb-1">
                Four-Step Funding Discipline
              </div>
              <h2 className="font-display text-3xl sm:text-4xl font-bold uppercase tracking-tight text-[#1C2420]">
                From Brief to Verified Scale
              </h2>
              <p className="text-sm text-[#5C645E] mt-1">
                A clear four-step workflow that keeps your marketing capital protected at every stage.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
              {WORKFLOW_STEPS.map((st) => (
                <button
                  key={st.step}
                  onClick={() => onOpenDashboard(st.section)}
                  className="surface-card surface-card-hover rounded-2xl p-5 text-left space-y-3 group"
                >
                  <div className="flex items-center justify-between">
                    <span className="font-display text-lg font-bold text-[#1E4D3B] tabular-nums">
                      {st.step}
                    </span>
                    <span className="px-2 py-0.5 rounded-md text-[10px] font-semibold uppercase bg-[#ECE7DD] text-[#1C2420]">
                      {st.tag}
                    </span>
                  </div>
                  <h3 className="font-display text-xl font-semibold uppercase tracking-wide text-[#1C2420] group-hover:text-[#1E4D3B] transition">
                    {st.title}
                  </h3>
                  <p className="text-xs text-[#5C645E] leading-relaxed">{st.detail}</p>
                </button>
              ))}
            </div>
          </div>
        </section>
      </main>

      {/* Footer */}
      <footer className="border-t border-[#DED8CC] bg-[#FCFBF8] py-6">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-[#5C645E]">
          <div className="flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 text-[#1E4D3B]" />
            <span className="font-display text-sm font-bold uppercase tracking-wide text-[#1C2420]">
              TrancheWise
            </span>
            <span>• Intelligent Influencer Capital Platform</span>
          </div>
          <div className="flex items-center gap-5">
            <button onClick={() => onOpenDashboard('overview')} className="hover:text-[#1C2420] font-medium transition">
              Dashboard
            </button>
            <button onClick={() => onOpenDashboard('agents')} className="hover:text-[#1C2420] font-medium transition">
              AI Insights
            </button>
            <button onClick={() => onOpenDashboard('budget')} className="hover:text-[#1C2420] font-medium transition">
              Budget Tranches
            </button>
          </div>
        </div>
      </footer>
    </div>
  );
};
