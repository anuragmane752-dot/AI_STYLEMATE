import { apiClient, unwrap } from './client.js';

export const plannerService = {
  generateWeeklyPlan: (payload = {}) =>
    unwrap(apiClient.post('/api/planner/generate', payload)),
  getWeeklyPlans: () => unwrap(apiClient.get('/api/planner')),
  updateWeeklyPlan: (planId, payload) =>
    unwrap(apiClient.put(`/api/planner/${planId}`, payload))
};
