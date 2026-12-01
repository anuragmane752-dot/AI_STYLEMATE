import { apiClient, unwrap } from './client.js';

export const authService = {
  register: (payload) =>
    unwrap(apiClient.post('/api/auth/register', payload, { skipAuth: true })),
  login: (payload) =>
    unwrap(apiClient.post('/api/auth/login', payload, { skipAuth: true })),
  logout: () => unwrap(apiClient.post('/api/auth/logout')),
  me: () => unwrap(apiClient.get('/api/auth/me'))
};
