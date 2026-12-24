// The backend returns a JWT in the response body and expects a Bearer header.
const KEY = 'agri.token';

export const getToken = () => localStorage.getItem(KEY);
export const setToken = (token) => localStorage.setItem(KEY, token);
export const clearToken = () => localStorage.removeItem(KEY);
