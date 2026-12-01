export {
  API_BASE,
  apiClient,
  getStoredToken,
  resolveMediaUrl,
  setStoredToken,
  setUnauthorizedHandler
} from './services/client.js';

import { authService } from './services/authService.js';
import { chatService } from './services/chatService.js';
import { favouritesService } from './services/favouritesService.js';
import { feedbackService } from './services/feedbackService.js';
import { plannerService } from './services/plannerService.js';
import { profileService } from './services/profileService.js';
import { recommendationService } from './services/recommendationService.js';
import { wardrobeService } from './services/wardrobeService.js';
import { weatherService } from './services/weatherService.js';

export const api = {
  ...authService,
  ...profileService,
  ...wardrobeService,
  ...recommendationService,
  ...favouritesService,
  ...feedbackService,
  ...plannerService,
  ...chatService,
  ...weatherService
};
