import apiClient from './client.js';

export function getAudits(params = {}) {
  return apiClient.get('/audits', { params });
}
