import API from './api';

// Retrieve all collections for the authenticated user
export const getCollections = async () => {
  const response = await API.get('/collections');
  return response.data;
};

// Retrieve a single collection with detailed statistics and next movie recommendation
export const getCollectionById = async (id) => {
  const response = await API.get(`/collections/${id}`);
  return response.data;
};

// Retrieve a publicly shared collection by its unique share code
export const getSharedCollection = async (shareCode) => {
  const response = await API.get(`/collections/shared/${shareCode}`);
  return response.data;
};

// Create a new personalized movie collection
export const createCollection = async (collectionData) => {
  const response = await API.post('/collections', collectionData);
  return response.data;
};

// Update collection details (title, description, coverImage, isPublic)
export const updateCollection = async (id, updateData) => {
  const response = await API.put(`/collections/${id}`, updateData);
  return response.data;
};

// Delete a collection
export const deleteCollection = async (id) => {
  const response = await API.delete(`/collections/${id}`);
  return response.data;
};

// Add a movie to a collection
export const addMovieToCollection = async (id, movieData) => {
  const response = await API.post(`/collections/${id}/movies`, movieData);
  return response.data;
};

// Remove a movie from a collection
export const removeMovieFromCollection = async (id, movieId) => {
  const response = await API.delete(`/collections/${id}/movies/${movieId}`);
  return response.data;
};

// Reorder movies in a collection (drag-and-drop or rank update)
export const reorderMovies = async (id, moviesOrIds) => {
  const orderedTmdbIds = Array.isArray(moviesOrIds)
    ? moviesOrIds.map((item) => (typeof item === 'object' ? Number(item.tmdbId) : Number(item)))
    : [];
  const response = await API.patch(`/collections/${id}/movies/reorder`, { orderedTmdbIds });
  return response.data;
};

// Update a movie viewing status inside a collection
export const updateMovieStatus = async (id, movieId, status) => {
  const response = await API.patch(`/collections/${id}/movies/${movieId}/status`, { status });
  return response.data;
};

const collectionService = {
  getCollections,
  getCollectionById,
  getSharedCollection,
  createCollection,
  updateCollection,
  deleteCollection,
  addMovieToCollection,
  removeMovieFromCollection,
  reorderMovies,
  updateMovieStatus,
};

export default collectionService;
