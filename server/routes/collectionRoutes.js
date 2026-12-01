const express = require('express');
const router = express.Router();
const {
  getCollections,
  getCollectionById,
  getSharedCollection,
  createCollection,
  updateCollection,
  deleteCollection,
  addMovieToCollection,
  removeMovieFromCollection,
  reorderMovies,
  updateMovieStatusInCollection,
} = require('../controllers/collectionController');
const { protect, optionalProtect } = require('../middleware/authMiddleware');
const { createRateLimiter } = require('../middleware/rateLimitMiddleware');

const sharedCollectionLimiter = createRateLimiter({
  windowMs: 60 * 1000,
  maxRequests: 60,
  message: 'Too many requests for shared collections. Please try again in a minute.',
});

// Public shared collection link
router.get('/shared/:shareCode', sharedCollectionLimiter, getSharedCollection);

// Single collection details (Accessible if public or if authenticated owner)
router.get('/:id', optionalProtect, getCollectionById);

// All collection management operations require authentication
router.use(protect);

router.get('/', getCollections);
router.post('/', createCollection);
router.put('/:id', updateCollection);
router.delete('/:id', deleteCollection);

router.post('/:id/movies', addMovieToCollection);
router.delete('/:id/movies/:tmdbId', removeMovieFromCollection);
router.patch('/:id/movies/reorder', reorderMovies);
router.put('/:id/reorder', reorderMovies);
router.patch('/:id/movies/:tmdbId/status', updateMovieStatusInCollection);

module.exports = router;
