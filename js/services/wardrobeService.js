import { apiClient, unwrap } from './client.js';

export const wardrobeService = {
  listWardrobe: (params = {}) => unwrap(apiClient.get('/api/wardrobe', { params })),
  getWardrobeItem: (itemId) => unwrap(apiClient.get(`/api/wardrobe/${itemId}`)),
  uploadWardrobeItem: (formData) =>
    unwrap(
      apiClient.post('/api/wardrobe/upload', formData, {
        headers: { 'Content-Type': 'multipart/form-data' }
      })
    ),
  updateWardrobeItem: (itemId, payload) =>
    unwrap(apiClient.put(`/api/wardrobe/${itemId}`, payload)),
  deleteWardrobeItem: (itemId) => unwrap(apiClient.delete(`/api/wardrobe/${itemId}`)),
  auditWardrobe: () => unwrap(apiClient.get('/api/wardrobe/audit'))
};
