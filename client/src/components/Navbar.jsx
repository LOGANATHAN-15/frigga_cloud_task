import { Flag, FlaskConical, History, Plus } from 'lucide-react';

const TABS = [
  { id: 'flags', label: 'Feature Flags', icon: Flag },
  { id: 'sandbox', label: 'Evaluation Sandbox', icon: FlaskConical },
  { id: 'audits', label: 'Audit Log', icon: History },
];

export default function Navbar({ activeTab, onTabChange, onCreateClick }) {
  return (
    <header className="sticky top-0 z-30 border-b border-[#E2E8F0] bg-[#FFFFFF]/95 backdrop-blur">
      <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-4 px-4 py-3 sm:px-6 lg:px-8">
        <div className="flex items-center gap-3">
          <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#1A73E8] text-white shadow-xs">
            <Flag className="h-5 w-5" />
          </div>
          <div>
            <span className="font-heading text-lg font-bold tracking-tight text-slate-900">
              FlagForge
            </span>
            <p className="text-xs text-slate-500">Progressive Rollout Manager</p>
          </div>
        </div>

        <nav
          aria-label="Primary navigation"
          className="flex items-center gap-1 rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] p-1"
        >
          {TABS.map(({ id, label, icon: Icon }) => {
            const isActive = activeTab === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => onTabChange?.(id)}
                className={`inline-flex items-center gap-2 rounded-md px-3 py-1.5 text-sm font-medium transition-colors ${
                  isActive
                    ? 'bg-[#FFFFFF] text-[#1A73E8] shadow-xs ring-1 ring-[#E2E8F0]'
                    : 'text-slate-600 hover:bg-white/60 hover:text-slate-900'
                }`}
              >
                <Icon className="h-4 w-4" />
                <span>{label}</span>
              </button>
            );
          })}
        </nav>

        <button
          type="button"
          onClick={() => onCreateClick?.()}
          className="inline-flex items-center gap-2 rounded-lg bg-[#1A73E8] px-4 py-2 text-sm font-semibold text-white shadow-xs transition-colors hover:bg-[#1557B0] focus:outline-none focus:ring-2 focus:ring-[#1A73E8]/40"
        >
          <Plus className="h-4 w-4" />
          <span>Create Flag</span>
        </button>
      </div>
    </header>
  );
}
