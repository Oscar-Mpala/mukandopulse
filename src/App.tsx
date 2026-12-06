import { useState, useMemo } from 'react';
import {
  Copy,
  Check,
  Search,
  RefreshCw,
  AlertTriangle,
  Info,
  XCircle,
  CheckCircle2,
  ArrowUpRight,
  MessageSquare,
  SlidersHorizontal,
  ShieldCheck,
  RotateCcw,
} from 'lucide-react';
import {
  runLiveCaimexAudit,
  SAMPLE_WHATSAPP_CHAT,
  SAMPLE_LEDGER_AUDIT,
  type LedgerAudit,
  type MemberEntry,
} from './lib/caimex';

const STORAGE_KEY = 'mukandopulse_last_audit_v1';

type TabView = 'overview' | 'input' | 'alerts';

function BrandMark() {
  return (
    <svg
      width="32"
      height="32"
      viewBox="0 0 32 32"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
    >
      <rect width="32" height="32" rx="9" fill="#0F6E4A" />
      <path
        d="M9.5 19.5V12.5C9.5 11.3954 10.3954 10.5 11.5 10.5C12.2 10.5 12.85 10.88 13.2 11.49L16 16.3L18.8 11.49C19.15 10.88 19.8 10.5 20.5 10.5C21.6046 10.5 22.5 11.3954 22.5 12.5V19.5"
        stroke="white"
        strokeWidth="2.3"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle cx="16" cy="21.5" r="2" fill="#86EFAC" />
    </svg>
  );
}

function ProgressRing({ percent }: { percent: number }) {
  const clamped = Math.max(0, Math.min(100, percent));
  const radius = 34;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference - (clamped / 100) * circumference;

  return (
    <div className="relative w-22 h-22 flex items-center justify-center shrink-0">
      <svg className="w-22 h-22 -rotate-90" viewBox="0 0 84 84">
        <circle
          cx="42"
          cy="42"
          r={radius}
          fill="none"
          stroke="#E5E7EB"
          strokeWidth="7"
        />
        <circle
          cx="42"
          cy="42"
          r={radius}
          fill="none"
          stroke="#0F6E4A"
          strokeWidth="7"
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={offset}
          className="transition-all duration-500"
        />
      </svg>
      <span className="absolute text-sm font-semibold tabular-nums text-neutral-900">
        {clamped}%
      </span>
    </div>
  );
}

function loadSavedAudit(): LedgerAudit {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? (JSON.parse(raw) as LedgerAudit) : SAMPLE_LEDGER_AUDIT;
  } catch {
    return SAMPLE_LEDGER_AUDIT;
  }
}

export function App() {
  const [activeTab, setActiveTab] = useState<TabView>('overview');
  const [chatInput, setChatInput] = useState(SAMPLE_WHATSAPP_CHAT);
  const [audit, setAudit] = useState<LedgerAudit>(loadSavedAudit);
  const [selectedMemberIdx, setSelectedMemberIdx] = useState<number>(0);
  const [searchQuery, setSearchQuery] = useState('');
  const [currencyFocus, setCurrencyFocus] = useState<'USD' | 'ZiG'>('USD');
  const [loading, setLoading] = useState(false);
  const [isLive, setIsLive] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  const expectedPotUsd = audit.expectedPerMemberUsd * Math.max(audit.members.length, 1);
  const verifiedPercent = Math.round(
    Math.min(100, (audit.totalUsdCollected / Math.max(expectedPotUsd, 1)) * 100)
  );

  const counts = useMemo(() => {
    return audit.members.reduce(
      (acc, m) => {
        if (m.status === 'Paid') acc.paid += 1;
        else if (m.status === 'Partial') acc.partial += 1;
        else acc.pending += 1;
        return acc;
      },
      { paid: 0, partial: 0, pending: 0 }
    );
  }, [audit.members]);

  const filteredMembers = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return audit.members;
    return audit.members.filter(
      (m) =>
        m.name.toLowerCase().includes(q) ||
        m.status.toLowerCase().includes(q) ||
        m.notes.toLowerCase().includes(q)
    );
  }, [audit.members, searchQuery]);

  const selectedMember: MemberEntry | undefined =
    filteredMembers[selectedMemberIdx] ?? filteredMembers[0];

  const parsedChatLines = useMemo(() => {
    return chatInput
      .split('\n')
      .map((line) => line.trim())
      .filter(Boolean);
  }, [chatInput]);

  async function handleRunAudit() {
    if (!chatInput.trim()) {
      setErrorMsg('Paste a WhatsApp chat log first.');
      return;
    }
    setLoading(true);
    setErrorMsg(null);

    try {
      const liveData = await runLiveCaimexAudit(chatInput);
      setAudit(liveData);
      setSelectedMemberIdx(0);
      setIsLive(true);
      localStorage.setItem(STORAGE_KEY, JSON.stringify(liveData));
      setActiveTab('overview');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to reach CAIMEx.');
    } finally {
      setLoading(false);
    }
  }

  function handleResetSample() {
    setChatInput(SAMPLE_WHATSAPP_CHAT);
    setAudit(SAMPLE_LEDGER_AUDIT);
    setSelectedMemberIdx(0);
    setIsLive(false);
    setErrorMsg(null);
    localStorage.removeItem(STORAGE_KEY);
  }

  function handleCopySummary() {
    navigator.clipboard.writeText(audit.whatsappSummary);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  }

  const initials = (name: string) =>
    name
      .split(' ')
      .slice(0, 2)
      .map((p) => p[0]?.toUpperCase() ?? '')
      .join('');

  const statusMeta = (status: MemberEntry['status']) => {
    switch (status) {
      case 'Paid':
        return { dot: 'bg-emerald-600', pill: 'bg-emerald-50 text-emerald-800' };
      case 'Partial':
        return { dot: 'bg-amber-500', pill: 'bg-amber-50 text-amber-800' };
      case 'Unverified':
        return { dot: 'bg-rose-500', pill: 'bg-rose-50 text-rose-800' };
      default:
        return { dot: 'bg-neutral-400', pill: 'bg-neutral-100 text-neutral-600' };
    }
  };

  const flagStyle = (severity: 'high' | 'medium' | 'low') => {
    if (severity === 'high') {
      return {
        bg: 'bg-[#FEF2F2]',
        iconBg: 'bg-rose-100 text-rose-600',
        Icon: XCircle,
      };
    }
    if (severity === 'medium') {
      return {
        bg: 'bg-[#FEF9E7]',
        iconBg: 'bg-amber-100 text-amber-600',
        Icon: AlertTriangle,
      };
    }
    return {
      bg: 'bg-[#EFF6FF]',
      iconBg: 'bg-blue-100 text-blue-600',
      Icon: Info,
    };
  };

  return (
    <div className="min-h-screen bg-[#F2F4F3] text-neutral-900 antialiased p-4 md:p-6">
      <div className="max-w-6xl mx-auto space-y-5">
        {/* Floating Pill Header */}
        <header className="bg-white rounded-2xl px-5 py-3 shadow-[0_1px_2px_rgba(0,0,0,0.04)] flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <BrandMark />
            <div>
              <span className="text-[15px] font-semibold tracking-tight text-neutral-900 block leading-none">
                MukandoPulse
              </span>
              <span className="text-[11px] text-neutral-400 mt-0.5 block">
                Savings Club Auditor
              </span>
            </div>
          </div>

          {/* Center Segmented Nav */}
          <nav className="flex items-center bg-[#F2F4F3] p-1 rounded-full text-xs font-medium">
            {(
              [
                ['overview', 'Overview'],
                ['input', 'WhatsApp Input'],
                ['alerts', `Audit Log (${audit.flags.length})`],
              ] as [TabView, string][]
            ).map(([id, label]) => (
              <button
                key={id}
                type="button"
                onClick={() => setActiveTab(id)}
                className={`px-4 py-1.5 rounded-full transition cursor-pointer ${
                  activeTab === id
                    ? 'bg-white text-neutral-900 shadow-xs'
                    : 'text-neutral-500 hover:text-neutral-800'
                }`}
              >
                {label}
              </button>
            ))}
          </nav>

          {/* Right Status + Primary Action */}
          <div className="flex items-center gap-2.5">
            <span
              className={`hidden sm:inline-flex items-center gap-1.5 text-xs font-medium px-3 py-1.5 rounded-full ${
                isLive
                  ? 'bg-emerald-50 text-emerald-700'
                  : 'bg-neutral-100 text-neutral-500'
              }`}
            >
              <span
                className={`w-1.5 h-1.5 rounded-full ${
                  isLive ? 'bg-emerald-600' : 'bg-neutral-400'
                }`}
              />
              {isLive ? 'CAIMEx Live' : 'Sample View'}
            </span>

            <button
              type="button"
              onClick={handleRunAudit}
              disabled={loading}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[#0F6E4A] hover:bg-[#0B5A3C] disabled:opacity-60 text-white text-xs font-medium transition cursor-pointer"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
              {loading ? 'Auditing...' : 'Run CAIMEx Audit'}
            </button>
          </div>
        </header>

        {/* Inline Error Toast (Only when needed) */}
        {errorMsg && (
          <div className="bg-[#FEF2F2] text-rose-800 rounded-xl px-4 py-2.5 text-xs flex items-center justify-between">
            <span className="flex items-center gap-2">
              <XCircle className="w-4 h-4 text-rose-600 shrink-0" />
              {errorMsg}
            </span>
            <button
              type="button"
              onClick={() => setErrorMsg(null)}
              className="text-rose-600 font-medium hover:underline cursor-pointer"
            >
              Dismiss
            </button>
          </div>
        )}

        {/* TAB 1: OVERVIEW DASHBOARD */}
        {activeTab === 'overview' && (
          <div className="space-y-5">
            {/* Top 3-Card Bento Row */}
            <div className="grid grid-cols-1 md:grid-cols-12 gap-4">
              {/* Hero Emerald Pot Card */}
              <div className="md:col-span-5 bg-[#0F6E4A] text-white rounded-2xl p-5 flex flex-col justify-between shadow-[0_2px_8px_rgba(15,110,74,0.16)]">
                <div className="flex items-center justify-between">
                  <div className="inline-flex items-center bg-white/15 rounded-full p-0.5 text-[11px] font-medium">
                    <button
                      type="button"
                      onClick={() => setCurrencyFocus('USD')}
                      className={`px-2.5 py-0.5 rounded-full cursor-pointer transition ${
                        currencyFocus === 'USD'
                          ? 'bg-white text-[#0F6E4A]'
                          : 'text-white/80 hover:text-white'
                      }`}
                    >
                      USD
                    </button>
                    <button
                      type="button"
                      onClick={() => setCurrencyFocus('ZiG')}
                      className={`px-2.5 py-0.5 rounded-full cursor-pointer transition ${
                        currencyFocus === 'ZiG'
                          ? 'bg-white text-[#0F6E4A]'
                          : 'text-white/80 hover:text-white'
                      }`}
                    >
                      ZiG
                    </button>
                  </div>
                  <span className="text-[11px] text-emerald-100/90">
                    {audit.roundTitle}
                  </span>
                </div>

                <div className="my-5">
                  <p className="text-xs text-emerald-100/80">
                    {currencyFocus === 'USD'
                      ? 'Verified USD Pool'
                      : 'Recorded ZiG Contributions'}
                  </p>
                  <p className="text-3xl font-semibold tracking-tight tabular-nums mt-1">
                    {currencyFocus === 'USD'
                      ? `$${audit.totalUsdCollected.toLocaleString()}.00`
                      : `ZiG ${audit.totalZigCollected.toLocaleString()}`}
                  </p>
                  <p className="text-xs text-emerald-100/80 mt-1 tabular-nums">
                    {currencyFocus === 'USD'
                      ? `Plus ZiG ${audit.totalZigCollected.toLocaleString()} separate • Target $${audit.expectedPerMemberUsd}/member`
                      : `Plus $${audit.totalUsdCollected.toLocaleString()} USD verified in pool`}
                  </p>
                </div>

                <div className="flex items-center justify-between pt-3 border-t border-white/15 text-xs">
                  <button
                    type="button"
                    onClick={() => setActiveTab('input')}
                    className="inline-flex items-center gap-1.5 text-white/95 hover:text-white font-medium cursor-pointer"
                  >
                    <MessageSquare className="w-3.5 h-3.5" />
                    Paste WhatsApp Chat ({parsedChatLines.length} lines)
                  </button>
                  <ArrowUpRight className="w-4 h-4 text-emerald-200" />
                </div>
              </div>

              {/* Collection Progress Ring Card */}
              <div className="md:col-span-4 bg-white rounded-2xl p-5 shadow-[0_1px_2px_rgba(0,0,0,0.04)] flex flex-col justify-between">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-medium text-neutral-500">
                    Round Completion
                  </span>
                  <span className="text-[11px] text-neutral-400 tabular-nums">
                    Goal ${expectedPotUsd}
                  </span>
                </div>

                <div className="flex items-center justify-between gap-4 my-3">
                  <div className="space-y-2 text-xs">
                    <div className="flex items-center gap-2">
                      <span className="w-2 h-2 rounded-full bg-emerald-600" />
                      <span className="text-neutral-500">Paid</span>
                      <span className="font-semibold tabular-nums text-neutral-900">
                        {counts.paid}
                      </span>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="w-2 h-2 rounded-full bg-amber-500" />
                      <span className="text-neutral-500">Partial</span>
                      <span className="font-semibold tabular-nums text-neutral-900">
                        {counts.partial}
                      </span>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="w-2 h-2 rounded-full bg-rose-500" />
                      <span className="text-neutral-500">Unverified / Missed</span>
                      <span className="font-semibold tabular-nums text-neutral-900">
                        {counts.pending}
                      </span>
                    </div>
                  </div>
                  <ProgressRing percent={verifiedPercent} />
                </div>

                <p className="text-[11px] text-neutral-400">
                  USD pool verified against {audit.members.length} tracked members
                </p>
              </div>

              {/* Risk Snapshot Card */}
              <div className="md:col-span-3 bg-white rounded-2xl p-5 shadow-[0_1px_2px_rgba(0,0,0,0.04)] flex flex-col justify-between">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-medium text-neutral-500">
                    Audit Health
                  </span>
                  <button
                    type="button"
                    onClick={() => setActiveTab('alerts')}
                    className="text-[11px] text-[#0F6E4A] font-medium hover:underline cursor-pointer"
                  >
                    See all
                  </button>
                </div>

                <div className="my-3">
                  <p className="text-3xl font-semibold tabular-nums text-neutral-900">
                    {audit.flags.length}
                  </p>
                  <p className="text-xs text-neutral-500 mt-0.5">
                    Flags needing treasurer review
                  </p>
                </div>

                <div className="bg-[#ECFDF5] text-emerald-800 rounded-xl px-3 py-2 text-[11px] flex items-center gap-2">
                  <ShieldCheck className="w-4 h-4 text-emerald-600 shrink-0" />
                  <span>Sample-safe & receipt-verified</span>
                </div>
              </div>
            </div>

            {/* Bottom Master-Detail Bento (7 / 5 split) */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
              {/* Left 7 Cols: Clean Member Ledger */}
              <section className="lg:col-span-7 bg-white rounded-2xl p-5 shadow-[0_1px_2px_rgba(0,0,0,0.04)] flex flex-col justify-between">
                <div>
                  <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
                    <div>
                      <h2 className="text-sm font-semibold text-neutral-900">
                        Member Contributions
                      </h2>
                      <p className="text-[11px] text-neutral-400">
                        Select any member to inspect full AI audit notes
                      </p>
                    </div>
                    <div className="relative">
                      <Search className="w-3.5 h-3.5 text-neutral-400 absolute left-3 top-1/2 -translate-y-1/2" />
                      <input
                        type="text"
                        value={searchQuery}
                        onChange={(e) => {
                          setSearchQuery(e.target.value);
                          setSelectedMemberIdx(0);
                        }}
                        placeholder="Search member..."
                        className="pl-8 pr-3 py-1.5 text-xs bg-[#F2F4F3] rounded-full text-neutral-800 placeholder:text-neutral-400 focus:outline-none focus:ring-2 focus:ring-[#0F6E4A]/20 w-44"
                      />
                    </div>
                  </div>

                  {/* Spacious Rows */}
                  <div className="divide-y divide-neutral-100">
                    {filteredMembers.map((member, idx) => {
                      const meta = statusMeta(member.status);
                      const active = idx === selectedMemberIdx;
                      return (
                        <button
                          key={member.name + idx}
                          type="button"
                          onClick={() => setSelectedMemberIdx(idx)}
                          className={`w-full text-left px-3 py-3 rounded-xl transition flex items-center justify-between gap-3 cursor-pointer ${
                            active ? 'bg-[#EFF6FF]/75' : 'hover:bg-neutral-50'
                          }`}
                        >
                          <div className="flex items-center gap-3 min-w-0">
                            <span
                              className={`w-8 h-8 rounded-full text-[11px] font-semibold flex items-center justify-center shrink-0 ${
                                active
                                  ? 'bg-[#0F6E4A] text-white'
                                  : 'bg-[#F2F4F3] text-neutral-700'
                              }`}
                            >
                              {initials(member.name)}
                            </span>
                            <div className="min-w-0">
                              <p className="text-xs font-semibold text-neutral-900 truncate">
                                {member.name}
                              </p>
                              <p className="text-[11px] text-neutral-400 truncate max-w-xs">
                                {member.notes}
                              </p>
                            </div>
                          </div>

                          <div className="flex items-center gap-4 shrink-0">
                            <span
                              className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-medium ${meta.pill}`}
                            >
                              <span className={`w-1.5 h-1.5 rounded-full ${meta.dot}`} />
                              {member.status}
                            </span>

                            <div className="text-right tabular-nums w-20">
                              <p className="text-xs font-semibold text-neutral-900">
                                ${member.usdPaid}
                              </p>
                              {member.zigPaid > 0 && (
                                <p className="text-[10px] text-neutral-400">
                                  ZiG {member.zigPaid}
                                </p>
                              )}
                            </div>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Selected Member Detail Strip */}
                {selectedMember && (
                  <div className="mt-4 pt-3.5 border-t border-neutral-100 flex items-start justify-between gap-3">
                    <div className="space-y-0.5">
                      <p className="text-[11px] font-medium text-neutral-400 uppercase tracking-wide">
                        Audit Note • {selectedMember.name}
                      </p>
                      <p className="text-xs text-neutral-700 leading-relaxed">
                        {selectedMember.notes}
                      </p>
                    </div>
                  </div>
                )}
              </section>

              {/* Right 5 Cols: Pastel Alerts + Ready WhatsApp Summary */}
              <div className="lg:col-span-5 flex flex-col gap-4">
                {/* Soft Pastel Alerts */}
                <section className="bg-white rounded-2xl p-5 shadow-[0_1px_2px_rgba(0,0,0,0.04)] space-y-3">
                  <div className="flex items-center justify-between">
                    <h2 className="text-sm font-semibold text-neutral-900">
                      Alerts
                    </h2>
                    <button
                      type="button"
                      onClick={() => setActiveTab('alerts')}
                      className="text-xs text-neutral-400 hover:text-neutral-700 cursor-pointer"
                    >
                      See all ({audit.flags.length})
                    </button>
                  </div>

                  <div className="space-y-2.5">
                    {audit.flags.slice(0, 3).map((flag, i) => {
                      const { bg, iconBg, Icon } = flagStyle(flag.severity);
                      return (
                        <div
                          key={i}
                          className={`${bg} rounded-xl p-3 flex items-start gap-3`}
                        >
                          <span
                            className={`w-7 h-7 rounded-full flex items-center justify-center shrink-0 mt-0.5 ${iconBg}`}
                          >
                            <Icon className="w-3.5 h-3.5" />
                          </span>
                          <div className="min-w-0">
                            <p className="text-xs font-semibold text-neutral-900 leading-snug">
                              {flag.title}
                            </p>
                            <p className="text-[11px] text-neutral-600 mt-0.5 leading-relaxed line-clamp-2">
                              {flag.detail}
                            </p>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </section>

                {/* Copyable WhatsApp Summary */}
                <section className="bg-white rounded-2xl p-5 shadow-[0_1px_2px_rgba(0,0,0,0.04)] flex-1 flex flex-col justify-between gap-3">
                  <div className="space-y-2.5">
                    <div className="flex items-center justify-between">
                      <h2 className="text-sm font-semibold text-neutral-900">
                        WhatsApp Group Update
                      </h2>
                      <button
                        type="button"
                        onClick={handleCopySummary}
                        className="inline-flex items-center gap-1.5 text-xs font-medium text-[#0F6E4A] hover:text-[#0B5A3C] cursor-pointer"
                      >
                        {copied ? (
                          <>
                            <Check className="w-3.5 h-3.5" /> Copied
                          </>
                        ) : (
                          <>
                            <Copy className="w-3.5 h-3.5" /> Copy text
                          </>
                        )}
                      </button>
                    </div>

                    <div className="bg-[#F2F4F3] rounded-xl p-3.5 text-xs text-neutral-700 whitespace-pre-wrap leading-relaxed max-h-40 overflow-y-auto">
                      {audit.whatsappSummary}
                    </div>
                  </div>

                  <p className="text-[11px] text-neutral-400 leading-relaxed">
                    {audit.safetyNotice}
                  </p>
                </section>
              </div>
            </div>
          </div>
        )}

        {/* TAB 2: WHATSAPP INPUT STUDIO */}
        {activeTab === 'input' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
            <section className="lg:col-span-7 bg-white rounded-2xl p-5 shadow-[0_1px_2px_rgba(0,0,0,0.04)] space-y-3">
              <div className="flex items-center justify-between">
                <div>
                  <h2 className="text-sm font-semibold text-neutral-900">
                    Raw WhatsApp Chat Export
                  </h2>
                  <p className="text-xs text-neutral-400">
                    Supports English, Shona, Ndebele, and mixed USD/ZiG payment messages
                  </p>
                </div>
                <button
                  type="button"
                  onClick={handleResetSample}
                  className="inline-flex items-center gap-1 text-xs text-neutral-500 hover:text-neutral-900 cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" /> Load Sample
                </button>
              </div>

              <textarea
                value={chatInput}
                onChange={(e) => setChatInput(e.target.value)}
                rows={13}
                placeholder="Paste exported WhatsApp group chat lines here..."
                className="w-full rounded-xl bg-[#F7F8F7] border border-neutral-200/80 p-4 text-[13px] leading-6 text-neutral-800 placeholder:text-neutral-400 focus:outline-none focus:bg-white focus:border-[#0F6E4A] transition"
              />

              <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                <span className="text-[11px] text-neutral-400">
                  Privacy guardrail: Use sample or anonymized member names for demos
                </span>
                <button
                  type="button"
                  onClick={handleRunAudit}
                  disabled={loading}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-[#0F6E4A] hover:bg-[#0B5A3C] disabled:opacity-60 text-white text-xs font-medium cursor-pointer"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
                  {loading ? 'Auditing via CAIMEx...' : 'Audit & Open Overview'}
                </button>
              </div>
            </section>

            {/* Clean Chat Preview */}
            <section className="lg:col-span-5 bg-white rounded-2xl p-5 shadow-[0_1px_2px_rgba(0,0,0,0.04)] space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-semibold text-neutral-900">
                  Parsed Message Feed
                </h2>
                <span className="text-[11px] text-neutral-400 tabular-nums">
                  {parsedChatLines.length} messages
                </span>
              </div>
              <div className="space-y-2 max-h-96 overflow-y-auto pr-1">
                {parsedChatLines.map((line, i) => (
                  <div
                    key={i}
                    className="bg-[#F2F4F3] rounded-xl px-3.5 py-2.5 text-xs text-neutral-700 leading-relaxed"
                  >
                    {line}
                  </div>
                ))}
              </div>
            </section>
          </div>
        )}

        {/* TAB 3: FULL AUDIT LOG */}
        {activeTab === 'alerts' && (
          <section className="bg-white rounded-2xl p-5 shadow-[0_1px_2px_rgba(0,0,0,0.04)] space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-sm font-semibold text-neutral-900 flex items-center gap-2">
                  <SlidersHorizontal className="w-4 h-4 text-neutral-400" />
                  Full Discrepancy & Risk Log
                </h2>
                <p className="text-xs text-neutral-400 mt-0.5">
                  Every anomaly, missing receipt, and currency conversion check flagged by CAIMEx
                </p>
              </div>
              <span className="inline-flex items-center gap-1.5 text-xs text-emerald-700 bg-emerald-50 px-3 py-1 rounded-full font-medium">
                <CheckCircle2 className="w-3.5 h-3.5" />
                {audit.flags.length} items logged
              </span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {audit.flags.map((flag, i) => {
                const { bg, iconBg, Icon } = flagStyle(flag.severity);
                return (
                  <div
                    key={i}
                    className={`${bg} rounded-xl p-4 flex items-start gap-3`}
                  >
                    <span
                      className={`w-8 h-8 rounded-full flex items-center justify-center shrink-0 ${iconBg}`}
                    >
                      <Icon className="w-4 h-4" />
                    </span>
                    <div>
                      <div className="flex items-center gap-2">
                        <p className="text-xs font-semibold text-neutral-900">
                          {flag.title}
                        </p>
                        <span className="text-[10px] uppercase tracking-wider font-semibold text-neutral-500">
                          {flag.severity}
                        </span>
                      </div>
                      <p className="text-xs text-neutral-600 mt-1 leading-relaxed">
                        {flag.detail}
                      </p>
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        )}
      </div>
    </div>
  );
}

export default App;