import { useState, useEffect, useCallback } from 'react';
import { X, RotateCcw, Plus, Save, Clock, AlertCircle } from 'lucide-react';
import RolloutBadge from './RolloutBadge.jsx';

const ENVIRONMENTS = ['development', 'staging', 'production'];

export default function RuleDrawerModal({
  flagId,
  initialEnvironment = 'production',
  onClose,
  getFlagById,
  onUpdateRule,
  onRollback,
  onNotify,
}) {
  const [flag, setFlag] = useState(null);
  const [auditLogs, setAuditLogs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [activeEnv, setActiveEnv] = useState(initialEnvironment);

  const [enabled, setEnabled] = useState(false);
  const [rolloutPercentage, setRolloutPercentage] = useState(0);
  const [allowList, setAllowList] = useState([]);
  const [newUserId, setNewUserId] = useState('');
  const [actor, setActor] = useState('admin@flagforge.dev');

  const [saving, setSaving] = useState(false);
  const [rollingBackId, setRollingBackId] = useState(null);
  const [errorMsg, setErrorMsg] = useState('');

  const syncEnvForm = useCallback((flagData, env) => {
    const rule = flagData?.environments?.[env] || {
      enabled: false,
      rolloutPercentage: 0,
      allowList: [],
    };
    setEnabled(Boolean(rule.enabled));
    setRolloutPercentage(Number(rule.rolloutPercentage ?? 0));
    setAllowList(Array.isArray(rule.allowList) ? [...rule.allowList] : []);
  }, []);

  const loadDetails = useCallback(
    async (envToSync = activeEnv) => {
      if (!flagId) return;
      setLoading(true);
      setErrorMsg('');
      try {
        const data = await getFlagById(flagId);
        setFlag(data.flag);
        setAuditLogs(data.auditLogs || []);
        syncEnvForm(data.flag, envToSync);
      } catch (err) {
        setErrorMsg(err.message || 'Failed to load flag details');
      } finally {
        setLoading(false);
      }
    },
    [flagId, getFlagById, activeEnv, syncEnvForm]
  );

  useEffect(() => {
    if (!flagId) return;
    let active = true;
    getFlagById(flagId)
      .then((data) => {
        if (!active) return;
        setFlag(data.flag);
        setAuditLogs(data.auditLogs || []);
        setActiveEnv(initialEnvironment);
        syncEnvForm(data.flag, initialEnvironment);
        setErrorMsg('');
      })
      .catch((err) => {
        if (active) {
          setErrorMsg(err.message || 'Failed to load flag details');
        }
      })
      .finally(() => {
        if (active) {
          setLoading(false);
        }
      });

    return () => {
      active = false;
    };
  }, [flagId, initialEnvironment, getFlagById, syncEnvForm]);

  if (!flagId) return null;

  const handleEnvSwitch = (env) => {
    setActiveEnv(env);
    setErrorMsg('');
    if (flag) {
      syncEnvForm(flag, env);
    }
  };

  const handleAddAllowListUser = () => {
    const trimmed = newUserId.trim();
    if (!trimmed) return;
    if (!allowList.includes(trimmed)) {
      setAllowList((prev) => [...prev, trimmed]);
    }
    setNewUserId('');
  };

  const handleRemoveAllowListUser = (userId) => {
    setAllowList((prev) => prev.filter((id) => id !== userId));
  };

  const handleSaveRule = async (e) => {
    e.preventDefault();
    setErrorMsg('');
    setSaving(true);
    try {
      const pct = Math.min(100, Math.max(0, Number(rolloutPercentage) || 0));
      const data = await onUpdateRule(flag._id, activeEnv, {
        enabled,
        rolloutPercentage: pct,
        allowList,
        actor: actor.trim() || 'admin@flagforge.dev',
      });
      setFlag(data.flag);
      await loadDetails();
      onNotify?.(`Updated ${activeEnv} rule for '${flag.key}'`, 'success');
    } catch (err) {
      setErrorMsg(err.message || 'Failed to update environment rule');
    } finally {
      setSaving(false);
    }
  };

  const handleRollback = async (auditId) => {
    setErrorMsg('');
    setRollingBackId(auditId);
    try {
      const data = await onRollback(flag._id, auditId, {
        actor: actor.trim() || 'admin@flagforge.dev',
      });
      setFlag(data.flag);
      await loadDetails();
      onNotify?.(`Rolled back '${flag.key}' successfully`, 'success');
    } catch (err) {
      setErrorMsg(err.message || 'Failed to roll back');
    } finally {
      setRollingBackId(null);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-slate-900/40 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-label="Configure Flag Rules"
    >
      <div className="flex h-full w-full max-w-2xl flex-col border-l border-[#E2E8F0] bg-[#FFFFFF] shadow-2xl">
        <div className="flex items-start justify-between border-b border-[#E2E8F0] px-6 py-4">
          <div>
            <div className="flex items-center gap-2.5">
              <h2 className="font-heading text-lg font-semibold text-slate-900">
                {flag ? flag.name : 'Loading flag...'}
              </h2>
              {flag && (
                <RolloutBadge
                  enabled={enabled}
                  rolloutPercentage={rolloutPercentage}
                />
              )}
            </div>
            {flag && (
              <p className="mt-0.5 font-mono text-xs text-slate-500">{flag.key}</p>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close drawer"
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-6 py-5">
          {loading && !flag ? (
            <div className="space-y-4 animate-pulse">
              <div className="h-10 rounded-lg bg-slate-100" />
              <div className="h-44 rounded-xl bg-slate-100" />
              <div className="h-48 rounded-xl bg-slate-100" />
            </div>
          ) : (
            <div className="space-y-6">
              {errorMsg && (
                <div className="flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 px-3 py-2.5 text-sm text-red-700">
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                  <span>{errorMsg}</span>
                </div>
              )}

              {/* Environment Tabs */}
              <div className="flex gap-1 rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] p-1">
                {ENVIRONMENTS.map((env) => {
                  const isActive = activeEnv === env;
                  return (
                    <button
                      key={env}
                      type="button"
                      onClick={() => handleEnvSwitch(env)}
                      className={`flex-1 rounded-md px-3 py-2 text-xs font-semibold uppercase tracking-wider transition-colors ${
                        isActive
                          ? 'bg-[#FFFFFF] text-[#1A73E8] shadow-xs ring-1 ring-[#E2E8F0]'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      {env}
                    </button>
                  );
                })}
              </div>

              {/* Rule Editor Form */}
              <form
                onSubmit={handleSaveRule}
                className="space-y-5 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-5"
              >
                <div className="flex items-center justify-between">
                  <div>
                    <h3 className="text-sm font-semibold text-slate-900 capitalize">
                      {activeEnv} Environment Toggle
                    </h3>
                    <p className="text-xs text-slate-500">
                      Master kill-switch for {activeEnv} evaluations.
                    </p>
                  </div>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={enabled}
                    aria-label={`Toggle ${activeEnv} enabled`}
                    onClick={() => setEnabled((v) => !v)}
                    className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors ${
                      enabled ? 'bg-[#16A34A]' : 'bg-slate-300'
                    }`}
                  >
                    <span
                      className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow-sm transition-transform ${
                        enabled ? 'translate-x-5' : 'translate-x-0'
                      }`}
                    />
                  </button>
                </div>

                <div>
                  <div className="flex items-center justify-between">
                    <label
                      htmlFor="rollout-range"
                      className="text-sm font-medium text-slate-700"
                    >
                      Rollout Percentage
                    </label>
                    <div className="flex items-center gap-1.5">
                      <input
                        id="rollout-number"
                        type="number"
                        min={0}
                        max={100}
                        value={rolloutPercentage}
                        onChange={(e) =>
                          setRolloutPercentage(
                            Math.min(100, Math.max(0, Number(e.target.value) || 0))
                          )
                        }
                        className="w-18 rounded-md border border-[#E2E8F0] bg-white px-2 py-1 text-right font-mono text-sm text-slate-900 focus:border-[#1A73E8] focus:outline-none"
                      />
                      <span className="font-mono text-sm text-slate-500">%</span>
                    </div>
                  </div>
                  <input
                    id="rollout-range"
                    type="range"
                    min={0}
                    max={100}
                    value={rolloutPercentage}
                    onChange={(e) => setRolloutPercentage(Number(e.target.value))}
                    className="mt-2 w-full accent-[#1A73E8]"
                  />
                </div>

                <div>
                  <label
                    htmlFor="allowlist-input"
                    className="block text-sm font-medium text-slate-700"
                  >
                    Target User Allowlist
                  </label>
                  <div className="mt-1.5 flex gap-2">
                    <input
                      id="allowlist-input"
                      type="text"
                      value={newUserId}
                      onChange={(e) => setNewUserId(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          e.preventDefault();
                          handleAddAllowListUser();
                        }
                      }}
                      placeholder="Add user ID (e.g. user_canary_001)"
                      className="flex-1 rounded-lg border border-[#E2E8F0] bg-white px-3 py-1.5 font-mono text-sm text-slate-900 focus:border-[#1A73E8] focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={handleAddAllowListUser}
                      className="inline-flex items-center gap-1 rounded-lg border border-[#E2E8F0] bg-white px-3 py-1.5 text-sm font-medium text-slate-700 hover:bg-slate-50"
                    >
                      <Plus className="h-4 w-4" />
                      Add
                    </button>
                  </div>

                  {allowList.length > 0 && (
                    <div className="mt-2.5 flex flex-wrap gap-1.5">
                      {allowList.map((userId) => (
                        <span
                          key={userId}
                          className="inline-flex items-center gap-1.5 rounded-full border border-blue-200 bg-blue-50 px-2.5 py-0.5 font-mono text-xs text-[#1A73E8]"
                        >
                          {userId}
                          <button
                            type="button"
                            onClick={() => handleRemoveAllowListUser(userId)}
                            aria-label={`Remove ${userId}`}
                            className="rounded-full p-0.5 hover:bg-blue-100"
                          >
                            <X className="h-3 w-3" />
                          </button>
                        </span>
                      ))}
                    </div>
                  )}
                </div>

                <div className="flex flex-wrap items-end justify-between gap-3 border-t border-[#E2E8F0] pt-4">
                  <div className="min-w-[200px] flex-1">
                    <label
                      htmlFor="rule-actor"
                      className="block text-xs font-medium text-slate-600"
                    >
                      Actor
                    </label>
                    <input
                      id="rule-actor"
                      type="text"
                      value={actor}
                      onChange={(e) => setActor(e.target.value)}
                      className="mt-1 w-full rounded-lg border border-[#E2E8F0] bg-white px-3 py-1.5 text-sm text-slate-900 focus:border-[#1A73E8] focus:outline-none"
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={saving}
                    className="inline-flex items-center gap-2 rounded-lg bg-[#1A73E8] px-4 py-2 text-sm font-semibold text-white hover:bg-[#1557B0] disabled:opacity-60"
                  >
                    <Save className="h-4 w-4" />
                    {saving ? 'Saving...' : `Save ${activeEnv} Rule`}
                  </button>
                </div>
              </form>

              {/* Audit History + Rollback */}
              <div>
                <div className="mb-3 flex items-center gap-2">
                  <Clock className="h-4 w-4 text-slate-500" />
                  <h3 className="font-heading text-sm font-semibold text-slate-900">
                    Audit History ({auditLogs.length})
                  </h3>
                </div>

                {auditLogs.length === 0 ? (
                  <p className="rounded-lg border border-dashed border-[#E2E8F0] p-4 text-center text-sm text-slate-500">
                    No audit events recorded for this flag yet.
                  </p>
                ) : (
                  <div className="space-y-2.5">
                    {auditLogs.map((entry) => (
                      <div
                        key={entry._id}
                        className="rounded-lg border border-[#E2E8F0] bg-white p-3.5"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex items-center gap-2">
                            <span className="rounded bg-slate-100 px-2 py-0.5 font-mono text-[11px] font-semibold text-slate-700">
                              {entry.action}
                            </span>
                            <span className="rounded bg-blue-50 px-2 py-0.5 font-mono text-[11px] font-medium text-[#1A73E8]">
                              {entry.environment}
                            </span>
                            <span className="text-xs text-slate-500">
                              by {entry.actor}
                            </span>
                          </div>
                          <span className="font-mono text-[11px] text-slate-400">
                            {new Date(entry.createdAt).toLocaleString()}
                          </span>
                        </div>

                        <p className="mt-1.5 text-sm text-slate-700">{entry.summary}</p>

                        {entry.action === 'RULE_UPDATED' && entry.previousState && (
                          <div className="mt-2.5 flex justify-end">
                            <button
                              type="button"
                              disabled={rollingBackId === entry._id}
                              onClick={() => handleRollback(entry._id)}
                              className="inline-flex items-center gap-1.5 rounded-md border border-amber-300 bg-amber-50 px-2.5 py-1 text-xs font-medium text-amber-800 hover:bg-amber-100 disabled:opacity-60"
                            >
                              <RotateCcw className="h-3.5 w-3.5" />
                              {rollingBackId === entry._id
                                ? 'Rolling back...'
                                : 'Rollback to Prior State'}
                            </button>
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
