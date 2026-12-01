import { apiClient, unwrap } from './client.js';

export const weatherService = {
  getWeather: (location) =>
    unwrap(apiClient.get('/api/weather', { params: location ? { location } : {} }))
};
