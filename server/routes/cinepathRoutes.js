const express = require('express');
const router = express.Router();
const {
  getMoviePrerequisites,
  createWatchJourney,
} = require('../controllers/cinepathController');
const { protect, optionalProtect } = require('../middleware/authMiddleware');

// Get prerequisite recommendations (enriched with user viewing progress if authenticated)
router.get('/:tmdbId', optionalProtect, getMoviePrerequisites);

// Create Watch Journey collection (requires authentication)
router.post('/journey', protect, createWatchJourney);

module.exports = router;
