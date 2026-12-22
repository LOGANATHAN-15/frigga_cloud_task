import { useState, useCallback } from 'react';
import { CheckCircle2, AlertCircle, X } from 'lucide-react';
import Navbar from './components/Navbar.jsx';
import CreateFlagModal from './components/CreateFlagModal.jsx';
import RuleDrawerModal from './components/RuleDrawerModal.jsx';
import FlagsDashboardPage from './pages/FlagsDashboardPage.jsx';
import SandboxPage from './pages/SandboxPage.jsx';
import AuditLogPage from './pages/AuditLogPage.jsx';
import { useFlags } from './hooks/useFlags.js';
import { useAudits } from './hooks/useAudits.js';

export default function App() {
  const [activeTab, setActiveTab] = useState('flags');
  const [createOpen, setCreateOpen] = useState(false);
  const [drawerFlagId, setDrawerFlagId] = useState(null);
  const [sandboxFlagKey, setSandboxFlagKey] = useState('');
  const [toasts, setToasts] = useState([]);

  const {
    flags,
    summary,
    loading: flagsLoading,
    error: flagsError,
    filters: flagFilters,
    setFilters: setFlagFilters,
    createFlag,
    updateEnvironmentRule,
    rollbackFlagAudit,
    deleteFlag,
    evaluateFlag,
    getFlagById,
  } = useFlags();

  const {
    audits,
    loading: auditsLoading,
    error: auditsError,
    filters: auditFilters,
    setFilters: setAuditFilters,
    refreshAudits,
  } = useAudits();

  const notify = useCallback((message, type = 'success') => {
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    setToasts((prev) => [...prev, { id, message, type }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 3500);
  }, []);

  const handleTabChange = (tab) => {
    setActiveTab(tab);
    if (tab === 'audits') {
      refreshAudits();
    }
  };

  const handleQuickToggleProd = async (id, environment, payload) => {
    try {
      const data = await updateEnvironmentRule(id, environment, payload);
      notify(
        `Production ${payload.enabled ? 'enabled' : 'disabled'} for '${data.flag.key}'`,
        'success'
      );
      refreshAudits();
    } catch (err) {
      notify(err.message || 'Failed to toggle production rule', 'error');
    }
  };

  const handleArchiveFlag = async (id) => {
    try {
      const data = await deleteFlag(id);
      notify(`Archived flag '${data.flag.key}'`, 'success');
      refreshAudits();
    } catch (err) {
      notify(err.message || 'Failed to archive flag', 'error');
    }
  };

  const handleTestInSandbox = (flagKey) => {
    setSandboxFlagKey(flagKey);
    setActiveTab('sandbox');
  };

  const handleCreateFlag = async (payload) => {
    const res = await createFlag(payload);
    refreshAudits();
    return res;
  };

  const handleUpdateRuleFromDrawer = async (id, env, payload) => {
    const res = await updateEnvironmentRule(id, env, payload);
    refreshAudits();
    return res;
  };

  const handleRollbackFromDrawer = async (id, auditId, payload) => {
    const res = await rollbackFlagAudit(id, auditId, payload);
    refreshAudits();
    return res;
  };

  return (
    <div className="min-h-screen bg-[#F8FAFC] text-slate-900">
      <Navbar
        activeTab={activeTab}
        onTabChange={handleTabChange}
        onCreateClick={() => setCreateOpen(true)}
      />

      <main className="mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:px-8">
        {activeTab === 'flags' && (
          <FlagsDashboardPage
            flags={flags}
            summary={summary}
            loading={flagsLoading}
            error={flagsError}
            filters={flagFilters}
            setFilters={setFlagFilters}
            onConfigureRules={(flag) => setDrawerFlagId(flag._id)}
            onTestInSandbox={handleTestInSandbox}
            onQuickToggleProd={handleQuickToggleProd}
            onArchiveFlag={handleArchiveFlag}
            onOpenCreate={() => setCreateOpen(true)}
          />
        )}

        {activeTab === 'sandbox' && (
          <SandboxPage
            flags={flags}
            initialFlagKey={sandboxFlagKey}
            onEvaluate={evaluateFlag}
          />
        )}

        {activeTab === 'audits' && (
          <AuditLogPage
            audits={audits}
            loading={auditsLoading}
            error={auditsError}
            filters={auditFilters}
            setFilters={setAuditFilters}
          />
        )}
      </main>

      <CreateFlagModal
        isOpen={createOpen}
        onClose={() => setCreateOpen(false)}
        onCreate={handleCreateFlag}
        onNotify={notify}
      />

      <RuleDrawerModal
        flagId={drawerFlagId}
        onClose={() => setDrawerFlagId(null)}
        getFlagById={getFlagById}
        onUpdateRule={handleUpdateRuleFromDrawer}
        onRollback={handleRollbackFromDrawer}
        onNotify={notify}
      />

      {/* Toast Stack */}
      {toasts.length > 0 && (
        <div
          aria-live="polite"
          className="fixed bottom-4 right-4 z-50 flex flex-col gap-2"
        >
          {toasts.map((toast) => (
            <div
              key={toast.id}
              className={`flex items-center gap-2.5 rounded-lg border px-4 py-3 text-sm font-medium shadow-lg ${
                toast.type === 'error'
                  ? 'border-red-200 bg-red-50 text-red-800'
                  : 'border-emerald-200 bg-emerald-50 text-emerald-800'
              }`}
            >
              {toast.type === 'error' ? (
                <AlertCircle className="h-4 w-4 shrink-0 text-red-600" />
              ) : (
                <CheckCircle2 className="h-4 w-4 shrink-0 text-[#16A34A]" />
              )}
              <span>{toast.message}</span>
              <button
                type="button"
                onClick={() =>
                  setToasts((prev) => prev.filter((t) => t.id !== toast.id))
                }
                aria-label="Dismiss notification"
                className="ml-1 rounded p-0.5 opacity-60 hover:opacity-100"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
