import apiClient from './client.js';

export function getFlags(params = {}) {
  return apiClient.get('/flags', { params });
}

export function getFlagById(id) {
  return apiClient.get(`/flags/${id}`);
}

export function createFlag(payload) {
  return apiClient.post('/flags', payload);
}

export function updateEnvironmentRule(id, environment, payload) {
  return apiClient.patch(`/flags/${id}/environments/${environment}`, payload);
}

export function rollbackFlagAudit(id, auditId, payload = {}) {
  return apiClient.post(`/flags/${id}/rollback/${auditId}`, payload);
}

export function deleteFlag(id, payload = {}) {
  return apiClient.delete(`/flags/${id}`, { data: payload });
}

export function evaluateFlag(payload) {
  return apiClient.post('/flags/evaluate', payload);
}
