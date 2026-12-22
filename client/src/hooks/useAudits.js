import { useState, useEffect, useCallback } from 'react';
import * as auditsApi from '../api/auditsApi.js';

function buildParams(active) {
  const params = {};
  if (active.environment) params.environment = active.environment;
  if (active.action) params.action = active.action;
  return params;
}

export function useAudits() {
  const [audits, setAudits] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [filters, setFilters] = useState({
    environment: '',
    action: '',
  });

  const refreshAudits = useCallback(async (overrideFilters) => {
    const active = overrideFilters || filters;
    setLoading(true);
    setError(null);
    try {
      const data = await auditsApi.getAudits(buildParams(active));
      setAudits(data.audits || []);
      return data;
    } catch (err) {
      setError(err.message || 'Failed to load audit logs');
      return null;
    } finally {
      setLoading(false);
    }
  }, [filters]);

  useEffect(() => {
    let active = true;
    auditsApi
      .getAudits(buildParams(filters))
      .then((data) => {
        if (active) {
          setAudits(data.audits || []);
          setError(null);
        }
      })
      .catch((err) => {
        if (active) {
          setError(err.message || 'Failed to load audit logs');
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
  }, [filters]);

  return {
    audits,
    loading,
    error,
    filters,
    setFilters,
    refreshAudits,
  };
}
