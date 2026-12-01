import { apiClient, unwrap } from './client.js';

export const chatService = {
  sendChat: (payload) => unwrap(apiClient.post('/api/chat', payload))
};
