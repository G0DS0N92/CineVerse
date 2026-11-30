import API from './api';

// Retrieve intelligent CinePath prerequisites for a given TMDB movie ID
export const getMoviePrerequisites = async (tmdbId) => {
  const response = await API.get(`/cinepath/${tmdbId}`);
  return response.data;
};

// Automatically build a CinePath Watch Journey collection for a target movie
export const createWatchJourney = async (targetMovieId, customTitle) => {
  const payload = { targetMovieId };
  if (customTitle) {
    payload.title = customTitle;
  }
  const response = await API.post('/cinepath/journey', payload);
  return response.data;
};

const cinepathService = {
  getMoviePrerequisites,
  createWatchJourney,
};

export default cinepathService;
