const crypto = require('crypto');
const MovieDependency = require('../models/MovieDependency');
const Collection = require('../models/Collection');
const Watchlist = require('../models/Watchlist');
const tmdbService = require('../services/tmdbService');
const { seedCinePathDependencies } = require('../services/cinepathSeedData');

// Helper to resolve prerequisites from curated DB or dynamic TMDB collection
const resolvePrerequisitesForMovie = async (movieId) => {
  const numericId = Number(movieId);

  // 1. Check curated database first (auto-seed if empty for Vercel serverless resiliency)
  let curated = await MovieDependency.findOne({ tmdbId: numericId }).lean();
  if (!curated) {
    const totalCount = await MovieDependency.countDocuments();
    if (totalCount === 0) {
      await seedCinePathDependencies();
      curated = await MovieDependency.findOne({ tmdbId: numericId }).lean();
    }
  }
  if (curated && curated.prerequisites && curated.prerequisites.length > 0) {
    return {
      tmdbId: curated.tmdbId,
      title: curated.title,
      tagline: curated.tagline || 'Get familiar with the story before watching this movie.',
      franchise: curated.franchise || '',
      prerequisites: curated.prerequisites
        .map((p) => ({
          tmdbId: p.tmdbId,
          title: p.title || '',
          year: p.year || '',
          posterPath: p.posterPath || '',
          backdropPath: p.backdropPath || '',
          runtime: p.runtime || 120,
          releaseDate: p.releaseDate || '',
          type: p.type || 'recommended',
          relationshipLabel: p.relationshipLabel || '',
          note: p.note || '',
          order: p.order || 1,
        }))
        .sort((a, b) => a.order - b.order),
      source: 'curated',
    };
  }

  // 2. Fallback: Query TMDB movie details to inspect belongs_to_collection
  try {
    const movieDetails = await tmdbService.getMovieDetails(numericId);
    if (!movieDetails) return null;

    if (movieDetails.belongs_to_collection && movieDetails.belongs_to_collection.id) {
      const collectionId = movieDetails.belongs_to_collection.id;
      const tmdbCollection = await tmdbService.getTMDBCollection(collectionId);

      if (tmdbCollection && Array.isArray(tmdbCollection.parts)) {
        // Filter out movies released after or equal to the target movie
        const targetDate = movieDetails.release_date || '9999-99-99';
        const earlierParts = tmdbCollection.parts
          .filter((part) => part.id !== numericId && part.release_date && part.release_date < targetDate)
          .sort((a, b) => new Date(a.release_date) - new Date(b.release_date));

        if (earlierParts.length > 0) {
          const synthesized = earlierParts.map((part, index) => {
            const isImmediatePredecessor = index === earlierParts.length - 1;
            const year = part.release_date ? part.release_date.split('-')[0] : '';
            return {
              tmdbId: part.id,
              title: part.title,
              year,
              posterPath: part.poster_path || '',
              backdropPath: part.backdrop_path || '',
              runtime: 120, // estimated
              releaseDate: part.release_date,
              type: isImmediatePredecessor ? 'essential' : 'recommended',
              relationshipLabel: isImmediatePredecessor ? 'Direct predecessor' : 'Earlier installment',
              note: isImmediatePredecessor
                ? `Direct preceding chapter in the ${tmdbCollection.name} timeline.`
                : `Foundational chapter establishing characters and lore in ${tmdbCollection.name}.`,
              order: index + 1,
            };
          });

          return {
            tmdbId: numericId,
            title: movieDetails.title,
            tagline: `Get familiar with ${tmdbCollection.name} before watching this installment.`,
            franchise: tmdbCollection.name,
            prerequisites: synthesized,
            source: 'tmdb_collection',
          };
        }
      }
    }

    return {
      tmdbId: numericId,
      title: movieDetails.title,
      tagline: 'Stand-alone experience or no direct story prerequisites identified.',
      franchise: '',
      prerequisites: [],
      source: 'none',
    };
  } catch (err) {
    console.error('[CinePath Controller] Error resolving TMDB prerequisites:', err.message);
    return null;
  }
};

// @desc    Get intelligent movie story prerequisites with live viewing progress
// @route   GET /api/cinepath/:tmdbId
// @access  Public (Optionally authenticated to enrich with personal watch progress)
const getMoviePrerequisites = async (req, res, next) => {
  try {
    const { tmdbId } = req.params;
    const dependencyData = await resolvePrerequisitesForMovie(tmdbId);

    if (!dependencyData) {
      return res.status(200).json({
        success: true,
        data: {
          hasPrerequisites: false,
          tmdbId: Number(tmdbId),
          prerequisites: [],
          progress: { watchedCount: 0, totalCount: 0, percentage: 100, progressSummary: 'No prerequisites required', isComplete: true },
        },
      });
    }

    const prerequisites = dependencyData.prerequisites || [];
    let progress = {
      watchedCount: 0,
      totalCount: prerequisites.length,
      percentage: 0,
      progressSummary: 'Log in to track your viewing progress',
      isComplete: false,
    };

    // Enrich with user's personal watchlist and collection statuses if authenticated
    if (req.user) {
      const prerequisiteIds = prerequisites.map((p) => p.tmdbId);
      const userWatchlist = await Watchlist.find({
        userId: req.user._id,
        tmdbId: { $in: prerequisiteIds },
      });

      const watchlistMap = new Map();
      userWatchlist.forEach((item) => {
        watchlistMap.set(item.tmdbId, item.status);
      });

      const enrichedPrerequisites = prerequisites.map((p) => {
        const itemObj = p.toObject ? p.toObject() : (p._doc || p);
        const rawStatus = watchlistMap.get(itemObj.tmdbId);
        const userStatus = rawStatus === 'Watched'
          ? 'Watched'
          : rawStatus === 'Currently Watching'
          ? 'Currently Watching'
          : 'Unwatched';
        const isWatched = userStatus === 'Watched';

        return {
          ...itemObj,
          tmdbId: itemObj.tmdbId,
          title: itemObj.title || '',
          year: itemObj.year || '',
          posterPath: itemObj.posterPath || '',
          backdropPath: itemObj.backdropPath || '',
          runtime: itemObj.runtime || 120,
          releaseDate: itemObj.releaseDate || '',
          type: itemObj.type || 'recommended',
          relationshipLabel: itemObj.relationshipLabel || '',
          note: itemObj.note || '',
          order: itemObj.order || 1,
          userStatus,
          isWatched,
        };
      });

      const watchedCount = enrichedPrerequisites.filter((p) => p.isWatched).length;
      const totalCount = enrichedPrerequisites.length;
      const percentage = totalCount === 0 ? 100 : Math.round((watchedCount / totalCount) * 100);
      const isComplete = totalCount > 0 && watchedCount === totalCount;

      progress = {
        watchedCount,
        totalCount,
        percentage,
        percent: percentage,
        progressSummary: `${watchedCount} of ${totalCount} recommended movies watched`,
        isComplete,
      };

      return res.status(200).json({
        success: true,
        data: {
          hasPrerequisites: prerequisites.length > 0,
          ...dependencyData,
          prerequisites: enrichedPrerequisites,
          progress,
          userProgress: progress,
        },
      });
    }

    // Public / unauthenticated return
    const publicPrerequisites = prerequisites.map((p) => {
      const itemObj = p.toObject ? p.toObject() : (p._doc || p);
      return {
        ...itemObj,
        tmdbId: itemObj.tmdbId,
        title: itemObj.title || '',
        year: itemObj.year || '',
        posterPath: itemObj.posterPath || '',
        backdropPath: itemObj.backdropPath || '',
        runtime: itemObj.runtime || 120,
        releaseDate: itemObj.releaseDate || '',
        type: itemObj.type || 'recommended',
        relationshipLabel: itemObj.relationshipLabel || '',
        note: itemObj.note || '',
        order: itemObj.order || 1,
        userStatus: 'Unwatched',
        isWatched: false,
      };
    });

    res.status(200).json({
      success: true,
      data: {
        hasPrerequisites: prerequisites.length > 0,
        ...dependencyData,
        prerequisites: publicPrerequisites,
        progress,
        userProgress: progress,
      },
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Create Watch Journey collection from CinePath recommendations
// @route   POST /api/cinepath/journey
// @access  Private
const createWatchJourney = async (req, res, next) => {
  try {
    const { targetMovieId, customTitle, customDescription } = req.body;

    if (!targetMovieId) {
      return res.status(400).json({ success: false, message: 'targetMovieId is required' });
    }

    const numericTargetId = Number(targetMovieId);
    const dependencyData = await resolvePrerequisitesForMovie(numericTargetId);

    if (!dependencyData || !dependencyData.prerequisites || dependencyData.prerequisites.length === 0) {
      return res.status(400).json({
        success: false,
        message: 'No prerequisite movies found to create a journey for this title',
      });
    }

    // Fetch target movie details from TMDB to ensure full metadata
    let targetMovieDetails = null;
    try {
      targetMovieDetails = await tmdbService.getMovieDetails(numericTargetId);
    } catch (e) {
      console.warn('[CinePath Journey] Could not fetch target movie details:', e.message);
    }

    const targetTitle = targetMovieDetails?.title || dependencyData.title || 'Movie';
    const allMovieIds = [...dependencyData.prerequisites.map((p) => p.tmdbId), numericTargetId];

    // Check user's watchlist to inherit watch statuses
    const userWatchlist = await Watchlist.find({
      userId: req.user._id,
      tmdbId: { $in: allMovieIds },
    });

    const statusMap = new Map();
    userWatchlist.forEach((w) => statusMap.set(w.tmdbId, w.status));

    // Formulate ordered list: Prerequisites in order + Target Movie at the end
    const journeyMovies = [];

    // 1. Prerequisites
    dependencyData.prerequisites.forEach((p, index) => {
      journeyMovies.push({
        tmdbId: p.tmdbId,
        title: p.title,
        posterPath: p.posterPath || '',
        backdropPath: p.backdropPath || '',
        releaseDate: p.releaseDate || '',
        runtime: p.runtime || 120,
        voteAverage: 8.0,
        genres: [],
        order: index,
        status: statusMap.get(p.tmdbId) || 'Planned to Watch',
        prerequisiteType: p.type,
        addedAt: new Date(),
      });
    });

    // 2. Target Movie
    journeyMovies.push({
      tmdbId: numericTargetId,
      title: targetTitle,
      posterPath: targetMovieDetails?.poster_path || '',
      backdropPath: targetMovieDetails?.backdrop_path || '',
      releaseDate: targetMovieDetails?.release_date || '',
      runtime: targetMovieDetails?.runtime || 130,
      voteAverage: targetMovieDetails?.vote_average || 0,
      genres: targetMovieDetails?.genres ? targetMovieDetails.genres.map((g) => g.name) : [],
      order: dependencyData.prerequisites.length,
      status: statusMap.get(numericTargetId) || 'Planned to Watch',
      prerequisiteType: 'target',
      addedAt: new Date(),
    });

    const shareCode = crypto.randomBytes(6).toString('hex');
    const journeyTitle = customTitle && customTitle.trim()
      ? customTitle.trim()
      : `${targetTitle} Watch Journey`;

    const journeyDesc = customDescription && customDescription.trim()
      ? customDescription.trim()
      : `Recommended chronological viewing path to get fully prepared for ${targetTitle}.`;

    // Leave custom cover empty by default so CinePath journeys dynamically showcase the 4-movie Instagram collage
    const coverImage = '';

    const newCollection = await Collection.create({
      userId: req.user._id,
      title: journeyTitle,
      description: journeyDesc,
      coverImage,
      isPublic: false,
      shareCode,
      isJourney: true,
      targetMovieId: numericTargetId,
      movies: journeyMovies,
    });

    res.status(201).json({
      success: true,
      message: `Created "${journeyTitle}" with ${journeyMovies.length} movies!`,
      data: newCollection,
    });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  getMoviePrerequisites,
  createWatchJourney,
};
