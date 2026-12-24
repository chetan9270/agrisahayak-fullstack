import axios from 'axios';
import { clearToken, getToken } from './token';

export const api = axios.create({
  baseURL: `${import.meta.env.VITE_API_BASE_URL || 'http://localhost:5000'}/api`,
  timeout: 100000, // voice requests can chain three AI calls
});

api.interceptors.request.use((config) => {
  const token = getToken();
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

api.interceptors.response.use(
  // Unwraps { success, message, data }
  (response) => response.data.data,
  (error) => {
    const status = error.response?.status;
    // A 401 on a signed-in request means the session ended (a wrong OTP is also 401).
    if (status === 401 && error.config?.headers?.Authorization) {
      clearToken();
      window.dispatchEvent(new Event('agri:session-expired'));
    }
    return Promise.reject({
      status,
      message: error.response?.data?.message || 'Cannot reach the server. Check your connection.',
      errors: error.response?.data?.errors || [], // [{ field, message }]
    });
  },
);
