import { useState } from 'react';
import { FlaskConical, Shuffle, CheckCircle2, XCircle, AlertCircle } from 'lucide-react';

const ENVIRONMENTS = ['development', 'staging', 'production'];

export default function SandboxPage({ flags, initialFlagKey = '', onEvaluate }) {
  const [selectedFlagKey, setSelectedFlagKey] = useState('');
  const [environment, setEnvironment] = useState('production');
  const [userId, setUserId] = useState('user_canary_001');
  const [evaluating, setEvaluating] = useState(false);
  const [result, setResult] = useState(null);
  const [errorMsg, setErrorMsg] = useState('');

  const flagKey = selectedFlagKey || initialFlagKey || flags[0]?.key || '';

  const handleRandomUser = () => {
    const randomId = `user_${Math.random().toString(36).slice(2, 8)}`;
    setUserId(randomId);
  };

  const handleEvaluate = async (e) => {
    e.preventDefault();
    setErrorMsg('');
    if (!flagKey.trim() || !userId.trim()) {
      setErrorMsg('Please select a flag key and enter a user ID.');
      return;
    }

    setEvaluating(true);
    try {
      const data = await onEvaluate({
        flagKey: flagKey.trim(),
        environment,
        userId: userId.trim(),
      });
      setResult(data);
    } catch (err) {
      setErrorMsg(err.message || 'Evaluation failed');
      setResult(null);
    } finally {
      setEvaluating(false);
    }
  };

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
      {/* Simulator Form */}
      <section className="rounded-xl border border-[#E2E8F0] bg-[#FFFFFF] p-6 shadow-2xs lg:col-span-5">
        <div className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-blue-50 text-[#1A73E8]">
            <FlaskConical className="h-5 w-5" />
          </div>
          <div>
            <h1 className="font-heading text-lg font-semibold text-slate-900">
              Evaluation Sandbox
            </h1>
            <p className="text-xs text-slate-500">
              Test deterministic SHA-256 user bucketing and allowlist overrides.
            </p>
          </div>
        </div>

        <form onSubmit={handleEvaluate} className="mt-5 space-y-4">
          {errorMsg && (
            <div className="flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{errorMsg}</span>
            </div>
          )}

          <div>
            <label htmlFor="sandbox-flag" className="block text-sm font-medium text-slate-700">
              Feature Flag
            </label>
            <select
              id="sandbox-flag"
              value={flagKey}
              onChange={(e) => setSelectedFlagKey(e.target.value)}
              className="mt-1 w-full rounded-lg border border-[#E2E8F0] bg-white px-3 py-2 font-mono text-sm text-slate-900 focus:border-[#1A73E8] focus:outline-none"
            >
              {flags.length === 0 && <option value="">No flags available</option>}
              {flags.map((f) => (
                <option key={f._id} value={f.key}>
                  {f.key} — {f.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <span className="block text-sm font-medium text-slate-700">
              Environment
            </span>
            <div className="mt-1.5 grid grid-cols-3 gap-2">
              {ENVIRONMENTS.map((env) => (
                <button
                  key={env}
                  type="button"
                  onClick={() => setEnvironment(env)}
                  className={`rounded-lg border px-3 py-2 text-xs font-semibold uppercase tracking-wider transition-colors ${
                    environment === env
                      ? 'border-[#1A73E8] bg-blue-50 text-[#1A73E8]'
                      : 'border-[#E2E8F0] bg-[#F8FAFC] text-slate-600 hover:bg-slate-100'
                  }`}
                >
                  {env}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label htmlFor="sandbox-userid" className="block text-sm font-medium text-slate-700">
              User ID
            </label>
            <div className="mt-1 flex gap-2">
              <input
                id="sandbox-userid"
                type="text"
                value={userId}
                onChange={(e) => setUserId(e.target.value)}
                placeholder="e.g. user_12345"
                className="flex-1 rounded-lg border border-[#E2E8F0] px-3 py-2 font-mono text-sm text-slate-900 focus:border-[#1A73E8] focus:outline-none"
              />
              <button
                type="button"
                onClick={handleRandomUser}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100"
              >
                <Shuffle className="h-3.5 w-3.5" />
                Random User ID
              </button>
            </div>
          </div>

          <button
            type="submit"
            disabled={evaluating || !flagKey}
            className="w-full rounded-lg bg-[#1A73E8] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#1557B0] disabled:opacity-60"
          >
            {evaluating ? 'Evaluating...' : 'Evaluate Flag'}
          </button>
        </form>
      </section>

      {/* Evaluation Result Card */}
      <section className="rounded-xl border border-[#E2E8F0] bg-[#FFFFFF] p-6 shadow-2xs lg:col-span-7">
        <h2 className="font-heading text-base font-semibold text-slate-900">
          Evaluation Result
        </h2>

        {!result ? (
          <div className="mt-6 flex flex-col items-center justify-center rounded-xl border border-dashed border-[#E2E8F0] bg-[#F8FAFC] px-6 py-14 text-center">
            <FlaskConical className="h-8 w-8 text-slate-400" />
            <p className="mt-3 text-sm font-medium text-slate-700">
              Run an evaluation to inspect deterministic bucketing
            </p>
            <p className="mt-1 text-xs text-slate-500">
              Same flagKey + environment + userId will always map to the same 0–99 bucket.
            </p>
          </div>
        ) : (
          <div className="mt-4 space-y-5">
            <div
              className={`flex items-center justify-between rounded-xl border p-5 ${
                result.enabled
                  ? 'border-emerald-200 bg-emerald-50'
                  : 'border-slate-200 bg-slate-50'
              }`}
            >
              <div className="flex items-center gap-3">
                {result.enabled ? (
                  <CheckCircle2 className="h-8 w-8 text-[#16A34A]" />
                ) : (
                  <XCircle className="h-8 w-8 text-[#64748B]" />
                )}
                <div>
                  <p className="font-heading text-xl font-bold text-slate-900">
                    {result.enabled ? 'ENABLED' : 'DISABLED'}
                  </p>
                  <p className="font-mono text-xs text-slate-600">
                    Reason: {result.reason}
                  </p>
                </div>
              </div>

              <span
                className={`rounded-full px-3 py-1 font-mono text-xs font-semibold ${
                  result.enabled
                    ? 'bg-emerald-100 text-[#16A34A]'
                    : 'bg-slate-200 text-[#64748B]'
                }`}
              >
                {result.environment.toUpperCase()}
              </span>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              <div className="rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] p-3.5">
                <p className="text-xs font-medium text-slate-500">Flag Key</p>
                <p className="mt-1 font-mono text-sm font-semibold text-slate-900">
                  {result.flagKey}
                </p>
              </div>
              <div className="rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] p-3.5">
                <p className="text-xs font-medium text-slate-500">User ID</p>
                <p className="mt-1 font-mono text-sm font-semibold text-slate-900">
                  {result.userId}
                </p>
              </div>
              <div className="rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] p-3.5">
                <p className="text-xs font-medium text-slate-500">
                  Hash Bucket vs Target
                </p>
                <p className="mt-1 font-mono text-sm font-semibold text-slate-900">
                  {result.bucket !== null ? result.bucket : '—'} / {result.rolloutPercentage}%
                </p>
              </div>
            </div>

            {result.bucket !== null && (
              <div className="rounded-lg border border-[#E2E8F0] bg-[#FFFFFF] p-4">
                <div className="mb-2 flex justify-between text-xs text-slate-600">
                  <span>Bucket Position (0–99)</span>
                  <span className="font-mono font-semibold">
                    Bucket {result.bucket} (Rollout threshold: {result.rolloutPercentage}%)
                  </span>
                </div>
                <div className="relative h-3 w-full overflow-hidden rounded-full bg-slate-100">
                  <div
                    className="h-full bg-[#1A73E8]/25"
                    style={{ width: `${result.rolloutPercentage}%` }}
                  />
                  <div
                    className={`absolute top-0 h-full w-1.5 ${
                      result.enabled ? 'bg-[#16A34A]' : 'bg-[#64748B]'
                    }`}
                    style={{ left: `${result.bucket}%` }}
                  />
                </div>
              </div>
            )}
          </div>
        )}
      </section>
    </div>
  );
}
