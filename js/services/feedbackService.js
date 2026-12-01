import { apiClient, unwrap } from './client.js';

export const feedbackService = {
  submitFeedback: (payload) => unwrap(apiClient.post('/api/feedback', payload))
};
