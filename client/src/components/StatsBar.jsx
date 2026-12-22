import { Flag, Rocket, SlidersHorizontal, History } from 'lucide-react';

const METRICS = [
  {
    key: 'totalFlags',
    label: 'Total Flags',
    icon: Flag,
    iconBg: 'bg-blue-50 text-[#1A73E8]',
  },
  {
    key: 'prodEnabled',
    label: 'Active in Production',
    icon: Rocket,
    iconBg: 'bg-emerald-50 text-[#16A34A]',
  },
  {
    key: 'gradualRollouts',
    label: 'Gradual Rollouts',
    icon: SlidersHorizontal,
    iconBg: 'bg-amber-50 text-[#D97706]',
  },
  {
    key: 'totalAuditEvents',
    label: 'Audit Events',
    icon: History,
    iconBg: 'bg-slate-100 text-[#64748B]',
  },
];

export default function StatsBar({ summary = {}, loading = false }) {
  return (
    <section
      aria-label="Flag summary metrics"
      className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4"
    >
      {METRICS.map(({ key, label, icon: Icon, iconBg }) => (
        <div
          key={key}
          className="flex items-center justify-between rounded-xl border border-[#E2E8F0] bg-[#FFFFFF] p-4 shadow-2xs"
        >
          <div>
            <p className="text-xs font-medium uppercase tracking-wider text-slate-500">
              {label}
            </p>
            <p className="mt-1 font-heading text-2xl font-bold text-slate-900">
              {loading ? '—' : summary?.[key] ?? 0}
            </p>
          </div>
          <div
            className={`flex h-10 w-10 items-center justify-center rounded-lg ${iconBg}`}
          >
            <Icon className="h-5 w-5" />
          </div>
        </div>
      ))}
    </section>
  );
}
