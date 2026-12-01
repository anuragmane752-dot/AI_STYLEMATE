const TOKEN_STORAGE_KEY = 'stylemate_jwt_token_v1';

const isSeparateDevFrontend = ['5173', '3000', '4173'].includes(window.location.port);
export const API_BASE =
  window.__ENV__ && window.__ENV__.VITE_API_BASE_URL !== undefined
    ? window.__ENV__.VITE_API_BASE_URL
    : isSeparateDevFrontend
      ? 'http://127.0.0.1:8000'
      : '';

export function resolveMediaUrl(path) {
  if (!path) return '';
  if (path.startsWith('http://') || path.startsWith('https://') || path.startsWith('data:')) {
    return path;
  }
  return `${API_BASE}${path.startsWith('/') ? path : `/${path}`}`;
}

export function getStoredToken() {
  try {
    return localStorage.getItem(TOKEN_STORAGE_KEY) || '';
  } catch {
    return '';
  }
}

export function setStoredToken(token) {
  try {
    if (token) {
      localStorage.setItem(TOKEN_STORAGE_KEY, token);
    } else {
      localStorage.removeItem(TOKEN_STORAGE_KEY);
    }
  } catch {
    // Ignore storage errors
  }
}

let onUnauthorizedCallback = null;
export function setUnauthorizedHandler(fn) {
  onUnauthorizedCallback = fn;
}

function extractFriendlyError(error) {
  if (!error.response) {
    return 'Backend server is unavailable. Please ensure FastAPI is running on port 8000.';
  }
  const status = error.response.status;
  const data = error.response.data;
  const rawDetail = data?.detail || data?.error;

  if (status === 401) {
    return typeof rawDetail === 'string'
      ? rawDetail
      : 'Session expired or invalid credentials. Please log in again.';
  }
  if (status === 413) {
    return 'Image exceeds the 5 MB upload size limit.';
  }
  if (status === 422 && Array.isArray(data?.details)) {
    const first = data.details[0];
    const field = first?.loc?.[first.loc.length - 1] || 'input';
    return `Validation error on ${field}: ${first?.msg || 'invalid value'}`;
  }
  if (status >= 500) {
    return 'Server or database error occurred. Please try again shortly.';
  }
  return typeof rawDetail === 'string'
    ? rawDetail
    : `Request failed with status ${status}.`;
}

export const apiClient = window.axios.create({
  baseURL: API_BASE,
  timeout: 15000
});

apiClient.interceptors.request.use(
  (config) => {
    const token = getStoredToken();
    if (token && config.headers && !config.skipAuth) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => Promise.reject(error)
);

apiClient.interceptors.response.use(
  (response) => response,
  (error) => {
    const status = error.response?.status;
    if (status === 401 && !error.config?.skipAuth && onUnauthorizedCallback) {
      onUnauthorizedCallback();
    }
    return Promise.reject(new Error(extractFriendlyError(error)));
  }
);

export async function unwrap(promise) {
  const res = await promise;
  return res.data;
}
