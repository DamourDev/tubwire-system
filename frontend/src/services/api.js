/**
 * API Service
 *
 * Axios client with automatic JWT injection and 401 cleanup.
 * Upload progress convention: pass `onUploadProgress: progressHandler(setPct)`
 * from utils/sizeChecker.js in the request config.
 */

import axios from 'axios';

const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:5000/api';

/** Server origin (the API URL without its trailing `/api`). */
export const getApiOrigin = () => API_URL.replace(/\/+$/, '').replace(/\/api$/, '');

const api = axios.create({
  baseURL: API_URL,
  headers: {
    'Content-Type': 'application/json'
  }
});

api.interceptors.request.use(
  (config) => {
    const token = localStorage.getItem('tubwire_token');

    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }

    return config;
  },
  (error) => Promise.reject(error)
);

api.interceptors.response.use(
  (response) => response,
  (error) => {
    const onAuthPage = ['/login', '/register'].includes(window.location.pathname);
    if (error.response?.status === 401 && !onAuthPage) {
      localStorage.removeItem('tubwire_token');
      localStorage.removeItem('tubwire_user');
      window.location.href = '/login';
    }

    return Promise.reject(error);
  }
);

export default api;
