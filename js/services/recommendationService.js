import { apiClient, unwrap } from './client.js';

export const recommendationService = {
  generateRecommendations: (payload) =>
    unwrap(apiClient.post('/api/recommendations/generate', payload)),
  getRecommendationHistory: () => unwrap(apiClient.get('/api/recommendations/history')),
  getRecommendationDetail: (outfitId) =>
    unwrap(apiClient.get(`/api/recommendations/${outfitId}`))
};
