import { useState, useEffect, useCallback } from 'react';
import * as flagsApi from '../api/flagsApi.js';

const DEFAULT_SUMMARY = {
  totalFlags: 0,
  prodEnabled: 0,
  gradualRollouts: 0,
  totalAuditEvents: 0,
};

export function useFlags() {
  const [flags, setFlags] = useState([]);
  const [summary, setSummary] = useState(DEFAULT_SUMMARY);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [filters, setFilters] = useState({
    search: '',
    environment: '',
    enabled: '',
    includeArchived: false,
  });

  const refreshFlags = useCallback(async (overrideFilters) => {
    const active = overrideFilters || filters;
    setLoading(true);
    setError(null);
    try {
      const params = {};
      if (active.search.trim()) params.search = active.search.trim();
      if (active.environment) params.environment = active.environment;
      if (active.enabled !== '') params.enabled = active.enabled;
      if (active.includeArchived) params.includeArchived = 'true';

      const data = await flagsApi.getFlags(params);
      setFlags(data.flags || []);
      setSummary(data.summary || DEFAULT_SUMMARY);
      return data;
    } catch (err) {
      setError(err.message || 'Failed to load feature flags');
      return null;
    } finally {
      setLoading(false);
    }
  }, [filters]);

  useEffect(() => {
    const timer = setTimeout(() => {
      refreshFlags(filters);
    }, 150);
    return () => clearTimeout(timer);
  }, [filters, refreshFlags]);

  const createFlag = useCallback(
    async (payload) => {
      const data = await flagsApi.createFlag(payload);
      await refreshFlags();
      return data;
    },
    [refreshFlags]
  );

  const updateEnvironmentRule = useCallback(
    async (id, environment, payload) => {
      const data = await flagsApi.updateEnvironmentRule(id, environment, payload);
      await refreshFlags();
      return data;
    },
    [refreshFlags]
  );

  const rollbackFlagAudit = useCallback(
    async (id, auditId, payload = {}) => {
      const data = await flagsApi.rollbackFlagAudit(id, auditId, payload);
      await refreshFlags();
      return data;
    },
    [refreshFlags]
  );

  const deleteFlag = useCallback(
    async (id, payload = {}) => {
      const data = await flagsApi.deleteFlag(id, payload);
      await refreshFlags();
      return data;
    },
    [refreshFlags]
  );

  const evaluateFlag = useCallback((payload) => {
    return flagsApi.evaluateFlag(payload);
  }, []);

  const getFlagById = useCallback((id) => {
    return flagsApi.getFlagById(id);
  }, []);

  return {
    flags,
    summary,
    loading,
    error,
    filters,
    setFilters,
    refreshFlags,
    createFlag,
    updateEnvironmentRule,
    rollbackFlagAudit,
    deleteFlag,
    evaluateFlag,
    getFlagById,
  };
}
