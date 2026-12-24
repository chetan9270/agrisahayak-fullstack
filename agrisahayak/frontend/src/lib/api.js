import axios from 'axios';
import { api } from './apiClient';

export const auth = {
  register: (body) => api.post('/auth/register', body),
  requestOtp: (mobile) => api.post('/auth/otp/request', { mobile }),
  verify: (body) => api.post('/auth/otp/verify', body),
  me: () => api.get('/auth/me'),
  logout: () => api.post('/auth/logout'),
};
export const farms = {
  list: () => api.get('/farms'),
  get: (id) => api.get(`/farms/${id}`),
  leafList: (id) => api.get(`/farms/${id}/leaf-analyses`),
  leafGet: (id, analysisId) => api.get(`/farms/${id}/leaf-analyses/${analysisId}`),
  voice: (id, form) => api.post(`/farms/${id}/voice-advisory`, form),
  create: (body) => api.post('/farms', body),
  update: (id, body) => api.patch(`/farms/${id}`, body),
  remove: (id) => api.delete(`/farms/${id}`),
  advise: (id, body) => api.post(`/farms/${id}/advisory`, body),
  checkSchemes: (id, schemeId) => api.post(`/farms/${id}/schemes/check`, schemeId ? { schemeId } : {}),
  analyzeLeaf: (id, form) => api.post(`/farms/${id}/leaf-analysis`, form),
};
export const schemes = {
  list: () => api.get('/schemes'),
  get: (id) => api.get(`/schemes/${id}`),
  create: (body) => api.post('/admin/schemes', body),
  update: (id, body) => api.patch(`/admin/schemes/${id}`, body),
  deactivate: (id) => api.post(`/admin/schemes/${id}/deactivate`),
};
// Health routes are outside /api
export const readiness = () => axios.get(`${api.defaults.baseURL.replace(/\/api$/, '')}/health/ready`);
