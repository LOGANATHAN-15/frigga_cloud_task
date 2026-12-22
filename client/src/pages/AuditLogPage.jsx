import { useState } from 'react';
import { History, ChevronDown, ChevronRight } from 'lucide-react';

export default function AuditLogPage({
  audits,
  loading,
  error,
  filters,
  setFilters,
}) {
  const [expandedId, setExpandedId] = useState(null);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#E2E8F0] bg-[#FFFFFF] p-4 shadow-2xs">
        <div className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-slate-100 text-slate-700">
            <History className="h-5 w-5" />
          </div>
          <div>
            <h1 className="font-heading text-lg font-semibold text-slate-900">
              Global Audit Log
            </h1>
            <p className="text-xs text-slate-500">
              Immutable append-only history of every flag mutation and rollback.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            aria-label="Filter audit logs by environment"
            value={filters.environment}
            onChange={(e) =>
              setFilters((prev) => ({ ...prev, environment: e.target.value }))
            }
            className="rounded-lg border border-[#E2E8F0] bg-white px-3 py-2 text-sm text-slate-700 focus:border-[#1A73E8] focus:outline-none"
          >
            <option value="">All Environments</option>
            <option value="development">development</option>
            <option value="staging">staging</option>
            <option value="production">production</option>
            <option value="all">all</option>
          </select>

          <select
            aria-label="Filter audit logs by action"
            value={filters.action}
            onChange={(e) =>
              setFilters((prev) => ({ ...prev, action: e.target.value }))
            }
            className="rounded-lg border border-[#E2E8F0] bg-white px-3 py-2 text-sm text-slate-700 focus:border-[#1A73E8] focus:outline-none"
          >
            <option value="">All Actions</option>
            <option value="CREATED">CREATED</option>
            <option value="RULE_UPDATED">RULE_UPDATED</option>
            <option value="ROLLED_BACK">ROLLED_BACK</option>
            <option value="ARCHIVED">ARCHIVED</option>
          </select>
        </div>
      </div>

      {error && (
        <div className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
          {error}
        </div>
      )}

      <div className="overflow-hidden rounded-xl border border-[#E2E8F0] bg-[#FFFFFF] shadow-2xs">
        {loading && audits.length === 0 ? (
          <div className="space-y-3 p-5 animate-pulse">
            {[1, 2, 3, 4].map((n) => (
              <div key={n} className="h-12 rounded-lg bg-slate-100" />
            ))}
          </div>
        ) : audits.length === 0 ? (
          <div className="p-10 text-center text-sm text-slate-500">
            No audit events match the selected filters.
          </div>
        ) : (
          <div className="divide-y divide-[#E2E8F0]">
            {audits.map((entry) => {
              const isExpanded = expandedId === entry._id;
              return (
                <div key={entry._id} className="p-4 hover:bg-[#F8FAFC]/70">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="flex flex-wrap items-center gap-2.5">
                      <button
                        type="button"
                        onClick={() =>
                          setExpandedId(isExpanded ? null : entry._id)
                        }
                        aria-label={`Toggle JSON diff for ${entry.flagKey}`}
                        className="rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                      >
                        {isExpanded ? (
                          <ChevronDown className="h-4 w-4" />
                        ) : (
                          <ChevronRight className="h-4 w-4" />
                        )}
                      </button>

                      <span className="font-mono text-xs font-semibold text-[#1A73E8]">
                        {entry.flagKey}
                      </span>

                      <span className="rounded bg-slate-100 px-2 py-0.5 font-mono text-[11px] font-semibold text-slate-700">
                        {entry.action}
                      </span>

                      <span className="rounded bg-blue-50 px-2 py-0.5 font-mono text-[11px] font-medium text-[#1A73E8]">
                        {entry.environment}
                      </span>

                      <span className="text-sm text-slate-700">{entry.summary}</span>
                    </div>

                    <div className="flex items-center gap-3 text-xs text-slate-500">
                      <span>{entry.actor}</span>
                      <span className="font-mono text-[11px] text-slate-400">
                        {new Date(entry.createdAt).toLocaleString()}
                      </span>
                    </div>
                  </div>

                  {isExpanded && (
                    <div className="mt-3 grid grid-cols-1 gap-3 pl-7 md:grid-cols-2">
                      <div className="rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] p-3">
                        <p className="mb-1.5 font-mono text-[11px] font-semibold uppercase text-slate-500">
                          Previous State
                        </p>
                        <pre className="overflow-x-auto font-mono text-xs text-slate-700">
                          {JSON.stringify(entry.previousState, null, 2)}
                        </pre>
                      </div>
                      <div className="rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] p-3">
                        <p className="mb-1.5 font-mono text-[11px] font-semibold uppercase text-slate-500">
                          New State
                        </p>
                        <pre className="overflow-x-auto font-mono text-xs text-slate-700">
                          {JSON.stringify(entry.newState, null, 2)}
                        </pre>
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
