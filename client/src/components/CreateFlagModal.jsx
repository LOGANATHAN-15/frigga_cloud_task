import { useState } from 'react';
import { X, AlertCircle } from 'lucide-react';

const SLUG_REGEX = /^[a-z0-9-_]+$/;

function toKebabCase(value) {
  return value
    .toLowerCase()
    .replace(/\s+/g, '-')
    .replace(/[^a-z0-9-_]/g, '');
}

export default function CreateFlagModal({ isOpen, onClose, onCreate, onNotify }) {
  const [name, setName] = useState('');
  const [key, setKey] = useState('');
  const [keyTouched, setKeyTouched] = useState(false);
  const [description, setDescription] = useState('');
  const [owner, setOwner] = useState('');
  const [tagsInput, setTagsInput] = useState('');
  const [envToggles, setEnvToggles] = useState({
    development: true,
    staging: false,
    production: false,
  });
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  if (!isOpen) return null;

  const resetForm = () => {
    setName('');
    setKey('');
    setKeyTouched(false);
    setDescription('');
    setOwner('');
    setTagsInput('');
    setEnvToggles({ development: true, staging: false, production: false });
    setErrorMsg('');
  };

  const handleClose = () => {
    if (submitting) return;
    resetForm();
    onClose?.();
  };

  const handleNameChange = (e) => {
    const val = e.target.value;
    setName(val);
    if (!keyTouched) {
      setKey(toKebabCase(val));
    }
  };

  const handleKeyChange = (e) => {
    setKeyTouched(true);
    setKey(toKebabCase(e.target.value));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setErrorMsg('');

    const cleanKey = key.trim().toLowerCase();
    if (!cleanKey || !SLUG_REGEX.test(cleanKey)) {
      setErrorMsg('Flag key must be lowercase kebab-case (letters, numbers, hyphens, underscores).');
      return;
    }
    if (!name.trim()) {
      setErrorMsg('Flag name is required.');
      return;
    }
    if (!owner.trim()) {
      setErrorMsg('Owner is required.');
      return;
    }

    const tags = tagsInput
      .split(',')
      .map((t) => t.trim().toLowerCase())
      .filter(Boolean);

    const environments = {
      development: {
        enabled: envToggles.development,
        rolloutPercentage: envToggles.development ? 100 : 0,
        allowList: [],
      },
      staging: {
        enabled: envToggles.staging,
        rolloutPercentage: envToggles.staging ? 100 : 0,
        allowList: [],
      },
      production: {
        enabled: envToggles.production,
        rolloutPercentage: envToggles.production ? 100 : 0,
        allowList: [],
      },
    };

    setSubmitting(true);
    try {
      const result = await onCreate({
        key: cleanKey,
        name: name.trim(),
        description: description.trim(),
        owner: owner.trim(),
        tags,
        environments,
      });
      onNotify?.(`Created flag '${result.flag.key}'`, 'success');
      resetForm();
      onClose?.();
    } catch (err) {
      const detailMsg = err.details?.[0]?.message;
      setErrorMsg(detailMsg || err.message || 'Failed to create feature flag');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="create-flag-title"
    >
      <div className="w-full max-w-lg rounded-xl border border-[#E2E8F0] bg-[#FFFFFF] shadow-xl">
        <div className="flex items-center justify-between border-b border-[#E2E8F0] px-6 py-4">
          <div>
            <h2 id="create-flag-title" className="font-heading text-lg font-semibold text-slate-900">
              Create Feature Flag
            </h2>
            <p className="text-xs text-slate-500">
              Register a new flag key and initial environment rollout states.
            </p>
          </div>
          <button
            type="button"
            onClick={handleClose}
            aria-label="Close modal"
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4 px-6 py-5">
          {errorMsg && (
            <div className="flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 px-3 py-2.5 text-sm text-red-700">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{errorMsg}</span>
            </div>
          )}

          <div>
            <label htmlFor="flag-name" className="block text-sm font-medium text-slate-700">
              Name <span className="text-red-500">*</span>
            </label>
            <input
              id="flag-name"
              type="text"
              required
              value={name}
              onChange={handleNameChange}
              placeholder="e.g. Smart Pricing Engine"
              className="mt-1 w-full rounded-lg border border-[#E2E8F0] px-3 py-2 text-sm text-slate-900 focus:border-[#1A73E8] focus:outline-none focus:ring-2 focus:ring-[#1A73E8]/20"
            />
          </div>

          <div>
            <label htmlFor="flag-key" className="block text-sm font-medium text-slate-700">
              Flag Key (kebab-case) <span className="text-red-500">*</span>
            </label>
            <input
              id="flag-key"
              type="text"
              required
              value={key}
              onChange={handleKeyChange}
              placeholder="e.g. smart-pricing-engine"
              className="mt-1 w-full rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] px-3 py-2 font-mono text-sm text-slate-900 focus:border-[#1A73E8] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#1A73E8]/20"
            />
          </div>

          <div>
            <label htmlFor="flag-owner" className="block text-sm font-medium text-slate-700">
              Owner <span className="text-red-500">*</span>
            </label>
            <input
              id="flag-owner"
              type="text"
              required
              value={owner}
              onChange={(e) => setOwner(e.target.value)}
              placeholder="e.g. platform@flagforge.dev"
              className="mt-1 w-full rounded-lg border border-[#E2E8F0] px-3 py-2 text-sm text-slate-900 focus:border-[#1A73E8] focus:outline-none focus:ring-2 focus:ring-[#1A73E8]/20"
            />
          </div>

          <div>
            <label htmlFor="flag-description" className="block text-sm font-medium text-slate-700">
              Description
            </label>
            <textarea
              id="flag-description"
              rows={2}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Describe what this flag controls and any rollout notes..."
              className="mt-1 w-full rounded-lg border border-[#E2E8F0] px-3 py-2 text-sm text-slate-900 focus:border-[#1A73E8] focus:outline-none focus:ring-2 focus:ring-[#1A73E8]/20"
            />
          </div>

          <div>
            <label htmlFor="flag-tags" className="block text-sm font-medium text-slate-700">
              Tags (comma-separated)
            </label>
            <input
              id="flag-tags"
              type="text"
              value={tagsInput}
              onChange={(e) => setTagsInput(e.target.value)}
              placeholder="e.g. payments, experiment, q4"
              className="mt-1 w-full rounded-lg border border-[#E2E8F0] px-3 py-2 text-sm text-slate-900 focus:border-[#1A73E8] focus:outline-none focus:ring-2 focus:ring-[#1A73E8]/20"
            />
          </div>

          <div>
            <span className="block text-sm font-medium text-slate-700">
              Initial Environment Toggles
            </span>
            <div className="mt-2 grid grid-cols-3 gap-2">
              {['development', 'staging', 'production'].map((env) => (
                <label
                  key={env}
                  className="flex cursor-pointer items-center justify-between rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-100"
                >
                  <span className="capitalize">{env}</span>
                  <input
                    type="checkbox"
                    checked={envToggles[env]}
                    onChange={(e) =>
                      setEnvToggles((prev) => ({
                        ...prev,
                        [env]: e.target.checked,
                      }))
                    }
                    className="h-4 w-4 rounded border-slate-300 text-[#1A73E8] focus:ring-[#1A73E8]"
                  />
                </label>
              ))}
            </div>
          </div>

          <div className="flex items-center justify-end gap-3 border-t border-[#E2E8F0] pt-4">
            <button
              type="button"
              onClick={handleClose}
              className="rounded-lg border border-[#E2E8F0] bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="rounded-lg bg-[#1A73E8] px-4 py-2 text-sm font-semibold text-white hover:bg-[#1557B0] disabled:opacity-60"
            >
              {submitting ? 'Creating...' : 'Create Flag'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
