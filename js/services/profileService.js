import { apiClient, unwrap } from './client.js';

export const profileService = {
  getProfile: () => unwrap(apiClient.get('/api/profile')),
  updateProfile: (payload) => unwrap(apiClient.put('/api/profile', payload))
};
