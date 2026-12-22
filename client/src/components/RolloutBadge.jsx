export default function RolloutBadge({ enabled, rolloutPercentage = 0 }) {
  const pct = Number(rolloutPercentage) || 0;

  if (!enabled || pct === 0) {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-slate-100 px-2.5 py-0.5 font-mono text-xs font-medium text-[#64748B]">
        <span className="h-1.5 w-1.5 rounded-full bg-[#64748B]" />
        OFF
      </span>
    );
  }

  if (pct === 100) {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 font-mono text-xs font-medium text-[#16A34A]">
        <span className="h-1.5 w-1.5 rounded-full bg-[#16A34A]" />
        100% ON
      </span>
    );
  }

  return (
    <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-200 bg-amber-50 px-2.5 py-0.5 font-mono text-xs font-medium text-[#D97706]">
      <span className="h-1.5 w-1.5 rounded-full bg-[#D97706]" />
      {pct}% ROLLOUT
    </span>
  );
}
