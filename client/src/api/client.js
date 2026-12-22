import axios from 'axios';

const apiClient = axios.create({
  baseURL: import.meta.env.VITE_API_URL || 'http://localhost:5000/api',
  headers: {
    'Content-Type': 'application/json',
  },
  timeout: 10000,
});

apiClient.interceptors.response.use(
  (response) => {
    const payload = response.data;
    if (payload && payload.success === false && payload.error) {
      const error = new Error(payload.error.message || 'Request failed');
      error.code = payload.error.code || 'API_ERROR';
      error.details = payload.error.details ?? null;
      error.status = response.status;
      return Promise.reject(error);
    }
    return payload?.data !== undefined ? payload.data : payload;
  },
  (err) => {
    const backendError = err.response?.data?.error;
    if (backendError) {
      const error = new Error(backendError.message || 'Request failed');
      error.code = backendError.code || 'API_ERROR';
      error.details = backendError.details ?? null;
      error.status = err.response.status;
      return Promise.reject(error);
    }

    const fallbackError = new Error(err.message || 'Network error');
    fallbackError.code = 'NETWORK_ERROR';
    fallbackError.details = null;
    fallbackError.status = err.response?.status ?? 0;
    return Promise.reject(fallbackError);
  }
);

export default apiClient;
