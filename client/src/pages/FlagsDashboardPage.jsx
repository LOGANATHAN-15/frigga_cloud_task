import { useState } from 'react';
import {
  Search,
  SlidersHorizontal,
  FlaskConical,
  Archive,
  Tag,
  User,
  Flag,
} from 'lucide-react';
import StatsBar from '../components/StatsBar.jsx';
import RolloutBadge from '../components/RolloutBadge.jsx';

export default function FlagsDashboardPage({
  flags,
  summary,
  loading,
  error,
  filters,
  setFilters,
  onConfigureRules,
  onTestInSandbox,
  onQuickToggleProd,
  onArchiveFlag,
  onOpenCreate,
}) {
  const [confirmArchiveId, setConfirmArchiveId] = useState(null);
  const [togglingId, setTogglingId] = useState(null);

  const handleProdToggle = async (flag) => {
    const prod = flag.environments?.production || {
      enabled: false,
      rolloutPercentage: 0,
      allowList: [],
    };
    setTogglingId(flag._id);
    try {
      await onQuickToggleProd(flag._id, 'production', {
        enabled: !prod.enabled,
        rolloutPercentage: prod.rolloutPercentage ?? 0,
        allowList: prod.allowList ?? [],
      });
    } finally {
      setTogglingId(null);
    }
  };

  const handleConfirmArchive = async (flag) => {
    await onArchiveFlag(flag._id);
    setConfirmArchiveId(null);
  };

  return (
    <div className="space-y-6">
      <StatsBar summary={summary} loading={loading && flags.length === 0} />

      {/* Search & Filter Toolbar */}
      <div className="flex flex-wrap items-center gap-3 rounded-xl border border-[#E2E8F0] bg-[#FFFFFF] p-4 shadow-2xs">
        <div className="relative min-w-[240px] flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={filters.search}
            onChange={(e) =>
              setFilters((prev) => ({ ...prev, search: e.target.value }))
            }
            placeholder="Search by flag key, name, or tag..."
            className="w-full rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] py-2 pl-9 pr-3 text-sm text-slate-900 focus:border-[#1A73E8] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#1A73E8]/20"
          />
        </div>

        <select
          aria-label="Filter by environment"
          value={filters.environment}
          onChange={(e) =>
            setFilters((prev) => ({ ...prev, environment: e.target.value }))
          }
          className="rounded-lg border border-[#E2E8F0] bg-white px-3 py-2 text-sm text-slate-700 focus:border-[#1A73E8] focus:outline-none"
        >
          <option value="">All Environments</option>
          <option value="development">Development</option>
          <option value="staging">Staging</option>
          <option value="production">Production</option>
        </select>

        <select
          aria-label="Filter by status"
          value={filters.enabled}
          onChange={(e) =>
            setFilters((prev) => ({ ...prev, enabled: e.target.value }))
          }
          className="rounded-lg border border-[#E2E8F0] bg-white px-3 py-2 text-sm text-slate-700 focus:border-[#1A73E8] focus:outline-none"
        >
          <option value="">All Statuses</option>
          <option value="true">Enabled</option>
          <option value="false">Disabled</option>
        </select>
      </div>

      {error && (
        <div className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
          {error}
        </div>
      )}

      {/* Loading Skeletons */}
      {loading && flags.length === 0 ? (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          {[1, 2, 3, 4].map((n) => (
            <div
              key={n}
              className="h-48 animate-pulse rounded-xl border border-[#E2E8F0] bg-[#FFFFFF] p-5"
            >
              <div className="h-5 w-1/3 rounded bg-slate-200" />
              <div className="mt-2 h-4 w-1/2 rounded bg-slate-100" />
              <div className="mt-6 flex gap-3">
                <div className="h-6 w-24 rounded-full bg-slate-100" />
                <div className="h-6 w-24 rounded-full bg-slate-100" />
                <div className="h-6 w-24 rounded-full bg-slate-100" />
              </div>
            </div>
          ))}
        </div>
      ) : flags.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-[#E2E8F0] bg-[#FFFFFF] px-6 py-14 text-center">
          <div className="flex h-12 w-12 items-center justify-center rounded-full bg-slate-100 text-slate-500">
            <Flag className="h-6 w-6" />
          </div>
          <h3 className="mt-4 font-heading text-base font-semibold text-slate-900">
            No feature flags found
          </h3>
          <p className="mt-1 max-w-sm text-sm text-slate-500">
            Adjust your search or environment filters, or create a new feature flag to start rolling out safely.
          </p>
          <button
            type="button"
            onClick={onOpenCreate}
            className="mt-4 rounded-lg bg-[#1A73E8] px-4 py-2 text-sm font-semibold text-white hover:bg-[#1557B0]"
          >
            Create Flag
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          {flags.map((flag) => {
            const dev = flag.environments?.development || {};
            const stg = flag.environments?.staging || {};
            const prod = flag.environments?.production || {};

            return (
              <article
                key={flag._id}
                className="flex flex-col justify-between rounded-xl border border-[#E2E8F0] bg-[#FFFFFF] p-5 shadow-2xs transition-shadow hover:shadow-sm"
              >
                <div>
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <h2 className="font-heading text-base font-semibold text-slate-900">
                        {flag.name}
                      </h2>
                      <p className="mt-0.5 font-mono text-xs text-[#1A73E8]">
                        {flag.key}
                      </p>
                    </div>

                    <div className="flex items-center gap-2">
                      <span className="text-xs font-medium text-slate-500">
                        PROD
                      </span>
                      <button
                        type="button"
                        role="switch"
                        aria-checked={Boolean(prod.enabled)}
                        aria-label={`Quick toggle production for ${flag.key}`}
                        disabled={togglingId === flag._id}
                        onClick={() => handleProdToggle(flag)}
                        className={`relative inline-flex h-5 w-9 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors disabled:opacity-50 ${
                          prod.enabled ? 'bg-[#16A34A]' : 'bg-slate-300'
                        }`}
                      >
                        <span
                          className={`pointer-events-none inline-block h-4 w-4 transform rounded-full bg-white shadow-xs transition-transform ${
                            prod.enabled ? 'translate-x-4' : 'translate-x-0'
                          }`}
                        />
                      </button>
                    </div>
                  </div>

                  {flag.description && (
                    <p className="mt-2 line-clamp-2 text-sm text-slate-600">
                      {flag.description}
                    </p>
                  )}

                  <div className="mt-3 flex flex-wrap items-center gap-3 text-xs text-slate-500">
                    <span className="inline-flex items-center gap-1">
                      <User className="h-3.5 w-3.5" />
                      {flag.owner}
                    </span>
                    {flag.tags?.length > 0 && (
                      <div className="flex flex-wrap items-center gap-1">
                        <Tag className="h-3.5 w-3.5 text-slate-400" />
                        {flag.tags.map((tag) => (
                          <span
                            key={tag}
                            className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[11px] text-slate-600"
                          >
                            {tag}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>

                  {/* Side-by-side Environment Pills */}
                  <div className="mt-4 grid grid-cols-3 gap-2 rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] p-2.5">
                    <div className="flex flex-col items-start gap-1">
                      <span className="font-mono text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                        DEV
                      </span>
                      <RolloutBadge
                        enabled={dev.enabled}
                        rolloutPercentage={dev.rolloutPercentage}
                      />
                    </div>
                    <div className="flex flex-col items-start gap-1">
                      <span className="font-mono text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                        STG
                      </span>
                      <RolloutBadge
                        enabled={stg.enabled}
                        rolloutPercentage={stg.rolloutPercentage}
                      />
                    </div>
                    <div className="flex flex-col items-start gap-1">
                      <span className="font-mono text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                        PROD
                      </span>
                      <RolloutBadge
                        enabled={prod.enabled}
                        rolloutPercentage={prod.rolloutPercentage}
                      />
                    </div>
                  </div>
                </div>

                {/* Card Actions */}
                <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-[#E2E8F0] pt-3">
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => onConfigureRules(flag)}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-[#E2E8F0] bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                    >
                      <SlidersHorizontal className="h-3.5 w-3.5 text-[#1A73E8]" />
                      Configure Rules
                    </button>

                    <button
                      type="button"
                      onClick={() => onTestInSandbox(flag.key)}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-[#E2E8F0] bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                    >
                      <FlaskConical className="h-3.5 w-3.5 text-slate-500" />
                      Test in Sandbox
                    </button>
                  </div>

                  {confirmArchiveId === flag._id ? (
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => handleConfirmArchive(flag)}
                        className="rounded-md bg-red-600 px-2.5 py-1 text-xs font-semibold text-white hover:bg-red-700"
                      >
                        Confirm Archive
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmArchiveId(null)}
                        className="rounded-md border border-[#E2E8F0] px-2 py-1 text-xs text-slate-600 hover:bg-slate-50"
                      >
                        Cancel
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setConfirmArchiveId(flag._id)}
                      className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-medium text-slate-500 hover:bg-red-50 hover:text-red-600"
                    >
                      <Archive className="h-3.5 w-3.5" />
                      Archive
                    </button>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
