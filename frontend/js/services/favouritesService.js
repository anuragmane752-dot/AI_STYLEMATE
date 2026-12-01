import { apiClient, unwrap } from './client.js';

export const favouritesService = {
  addFavourite: (outfitId) => unwrap(apiClient.post(`/api/favourites/${outfitId}`)),
  listFavourites: () => unwrap(apiClient.get('/api/favourites')),
  removeFavourite: (outfitId) => unwrap(apiClient.delete(`/api/favourites/${outfitId}`))
};
