const crypto = require('crypto');
const Collection = require('../models/Collection');
const Watchlist = require('../models/Watchlist');
const tmdbService = require('../services/tmdbService');

// Helper to compute runtime formatting and completion metrics for a collection
const computeCollectionStats = (collection) => {
  const movies = collection.movies || [];
  const totalMovies = movies.length;
  const watchedCount = movies.filter((m) => m.status === 'Watched').length;
  const watchingCount = movies.filter((m) => m.status === 'Currently Watching').length;
  const plannedCount = movies.filter((m) => m.status === 'Planned to Watch').length;
  const completionPercentage = totalMovies === 0 ? 0 : Math.round((watchedCount / totalMovies) * 100);

  const totalRuntimeMinutes = movies.reduce((acc, m) => acc + (Number(m.runtime) || 0), 0);
  const remainingRuntimeMinutes = movies
    .filter((m) => m.status !== 'Watched')
    .reduce((acc, m) => acc + (Number(m.runtime) || 0), 0);

  const formatRuntime = (mins) => {
    if (!mins || mins <= 0) return '0m';
    const h = Math.floor(mins / 60);
    const m = mins % 60;
    if (h > 0 && m > 0) return `${h}h ${m}m`;
    if (h > 0) return `${h}h`;
    return `${m}m`;
  };

  // Find next unwatched movie sorted by order
  const sortedMovies = [...movies].sort((a, b) => a.order - b.order);
  const nextUnwatchedMovie = sortedMovies.find((m) => m.status !== 'Watched') || null;

  return {
    totalMovies,
    watchedCount,
    watchedMovies: watchedCount,
    watchingCount,
    plannedCount,
    completionPercentage,
    percentComplete: completionPercentage,
    totalRuntimeMinutes,
    remainingRuntimeMinutes,
    remainingMinutes: remainingRuntimeMinutes,
    formattedTotalRuntime: formatRuntime(totalRuntimeMinutes),
    formattedRemainingRuntime: formatRuntime(remainingRuntimeMinutes),
    nextUnwatchedMovie,
    nextMovie: nextUnwatchedMovie,
  };
};

// @desc    Get all collections owned by authenticated user
// @route   GET /api/collections
// @access  Private
const getCollections = async (req, res, next) => {
  try {
    const collections = await Collection.find({ userId: req.user._id }).sort({ createdAt: -1 });

    const enriched = collections.map((col) => {
      const stats = computeCollectionStats(col);
      return {
        ...col.toObject(),
        stats,
      };
    });

    res.status(200).json({
      success: true,
      count: enriched.length,
      data: enriched,
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Get single collection by ID
// @route   GET /api/collections/:id
// @access  Private / Public if isPublic is true
const getCollectionById = async (req, res, next) => {
  try {
    const { id } = req.params;
    const collection = await Collection.findById(id);

    if (!collection) {
      return res.status(404).json({ success: false, message: 'Collection not found' });
    }

    // Check authorization: Owner or Public collection
    const isOwner = req.user && collection.userId.toString() === req.user._id.toString();
    if (!isOwner && !collection.isPublic) {
      return res.status(403).json({ success: false, message: 'You do not have permission to view this collection' });
    }

    // Sort movies by order ascending
    collection.movies.sort((a, b) => a.order - b.order);
    const stats = computeCollectionStats(collection);

    res.status(200).json({
      success: true,
      data: {
        ...collection.toObject(),
        stats,
        isOwner,
      },
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Get public shared collection by shareCode
// @route   GET /api/collections/shared/:shareCode
// @access  Public
const getSharedCollection = async (req, res, next) => {
  try {
    const { shareCode } = req.params;
    const collection = await Collection.findOne({ shareCode, isPublic: true }).populate('userId', 'name avatar');

    if (!collection) {
      return res.status(404).json({
        success: false,
        message: 'Shared collection not found or has been set to private',
      });
    }

    collection.movies.sort((a, b) => a.order - b.order);
    const stats = computeCollectionStats(collection);

    res.status(200).json({
      success: true,
      data: {
        ...collection.toObject(),
        stats,
        ownerName: collection.userId?.name || 'CineVerse Member',
        ownerAvatar: collection.userId?.avatar || '',
      },
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Create a new movie collection
// @route   POST /api/collections
// @access  Private
const createCollection = async (req, res, next) => {
  try {
    const { title, description, coverImage, isPublic, isJourney, targetMovieId, movies } = req.body;

    if (!title || !title.trim()) {
      return res.status(400).json({ success: false, message: 'Collection title is required' });
    }

    const shareCode = crypto.randomBytes(6).toString('hex');

    const formattedMovies = Array.isArray(movies)
      ? movies.map((m, idx) => ({
          ...m,
          order: typeof m.order === 'number' ? m.order : idx,
          status: m.status || 'Planned to Watch',
        }))
      : [];

    const collection = await Collection.create({
      userId: req.user._id,
      title: title.trim(),
      description: description ? description.trim() : '',
      coverImage: coverImage || '',
      isPublic: isPublic === true,
      shareCode,
      isJourney: isJourney === true,
      targetMovieId: targetMovieId || null,
      movies: formattedMovies,
    });

    const stats = computeCollectionStats(collection);

    res.status(201).json({
      success: true,
      message: 'Collection created successfully',
      data: {
        ...collection.toObject(),
        stats,
      },
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Update collection details
// @route   PUT /api/collections/:id
// @access  Private
const updateCollection = async (req, res, next) => {
  try {
    const { id } = req.params;
    const { title, description, coverImage, isPublic } = req.body;

    const collection = await Collection.findOne({ _id: id, userId: req.user._id });
    if (!collection) {
      return res.status(404).json({ success: false, message: 'Collection not found or unauthorized' });
    }

    if (title && title.trim()) collection.title = title.trim();
    if (typeof description === 'string') collection.description = description.trim();
    if (typeof coverImage === 'string') collection.coverImage = coverImage;
    if (typeof isPublic === 'boolean') {
      collection.isPublic = isPublic;
      if (isPublic && !collection.shareCode) {
        collection.shareCode = crypto.randomBytes(6).toString('hex');
      }
    }

    await collection.save();
    const stats = computeCollectionStats(collection);

    res.status(200).json({
      success: true,
      message: 'Collection updated successfully',
      data: {
        ...collection.toObject(),
        stats,
      },
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Delete collection
// @route   DELETE /api/collections/:id
// @access  Private
const deleteCollection = async (req, res, next) => {
  try {
    const { id } = req.params;
    const collection = await Collection.findOneAndDelete({ _id: id, userId: req.user._id });

    if (!collection) {
      return res.status(404).json({ success: false, message: 'Collection not found or unauthorized' });
    }

    res.status(200).json({
      success: true,
      message: `Collection "${collection.title}" deleted successfully`,
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Add a movie to collection
// @route   POST /api/collections/:id/movies
// @access  Private
const addMovieToCollection = async (req, res, next) => {
  try {
    const { id } = req.params;
    const movieData = req.body;

    if (!movieData.tmdbId || !movieData.title) {
      return res.status(400).json({ success: false, message: 'Movie TMDB ID and Title are required' });
    }

    const collection = await Collection.findOne({ _id: id, userId: req.user._id });
    if (!collection) {
      return res.status(404).json({ success: false, message: 'Collection not found or unauthorized' });
    }

    const numericTmdbId = Number(movieData.tmdbId);
    const existingIndex = collection.movies.findIndex((m) => m.tmdbId === numericTmdbId);
    if (existingIndex !== -1) {
      return res.status(400).json({ success: false, message: `"${movieData.title}" is already in this collection` });
    }

    // Check user's global watchlist to inherit status if already tracked
    const watchlistItem = await Watchlist.findOne({ userId: req.user._id, tmdbId: numericTmdbId });
    const initialStatus = watchlistItem ? watchlistItem.status : movieData.status || 'Planned to Watch';

    const nextOrder = collection.movies.length > 0
      ? Math.max(...collection.movies.map((m) => m.order)) + 1
      : 0;

    let movieRuntime = Number(movieData.runtime) || 0;
    let moviePoster = movieData.posterPath || movieData.poster_path || '';
    let movieBackdrop = movieData.backdropPath || movieData.backdrop_path || '';
    let movieReleaseDate = movieData.releaseDate || movieData.release_date || '';
    let movieVoteAvg = Number(movieData.voteAverage || movieData.vote_average) || 0;
    let movieGenres = Array.isArray(movieData.genres)
      ? movieData.genres.map((g) => (typeof g === 'string' ? g : g.name))
      : [];

    if (movieRuntime <= 0 || !moviePoster || !movieBackdrop) {
      try {
        const details = await tmdbService.getMovieDetails(numericTmdbId);
        if (details) {
          if (details.runtime && movieRuntime <= 0) movieRuntime = details.runtime;
          if (details.poster_path && !moviePoster) moviePoster = details.poster_path;
          if (details.backdrop_path && !movieBackdrop) movieBackdrop = details.backdrop_path;
          if (details.release_date && !movieReleaseDate) movieReleaseDate = details.release_date;
          if (details.vote_average && movieVoteAvg <= 0) movieVoteAvg = details.vote_average;
          if (details.genres && movieGenres.length === 0) movieGenres = details.genres.map((g) => g.name);
        }
      } catch (tmdbErr) {
        if (movieRuntime <= 0) movieRuntime = 120;
      }
    }

    const newMovie = {
      tmdbId: numericTmdbId,
      title: movieData.title,
      posterPath: moviePoster,
      backdropPath: movieBackdrop,
      releaseDate: movieReleaseDate,
      runtime: movieRuntime || 120,
      voteAverage: movieVoteAvg,
      genres: movieGenres,
      order: nextOrder,
      status: initialStatus,
      prerequisiteType: movieData.prerequisiteType || 'none',
      addedAt: new Date(),
    };

    collection.movies.push(newMovie);
    await collection.save();
    collection.movies.sort((a, b) => a.order - b.order);
    const stats = computeCollectionStats(collection);

    res.status(200).json({
      success: true,
      message: `Added "${newMovie.title}" to "${collection.title}"`,
      data: {
        ...collection.toObject(),
        stats,
      },
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Remove a movie from collection
// @route   DELETE /api/collections/:id/movies/:tmdbId
// @access  Private
const removeMovieFromCollection = async (req, res, next) => {
  try {
    const { id, tmdbId } = req.params;
    const numericTmdbId = Number(tmdbId);

    const collection = await Collection.findOne({ _id: id, userId: req.user._id });
    if (!collection) {
      return res.status(404).json({ success: false, message: 'Collection not found or unauthorized' });
    }

    const removedMovie = collection.movies.find((m) => m.tmdbId === numericTmdbId);
    collection.movies = collection.movies.filter((m) => m.tmdbId !== numericTmdbId);

    // Re-index remaining movies contiguously
    collection.movies.sort((a, b) => a.order - b.order);
    collection.movies.forEach((m, idx) => {
      m.order = idx;
    });

    await collection.save();
    const stats = computeCollectionStats(collection);

    res.status(200).json({
      success: true,
      message: `Removed "${removedMovie?.title || 'Movie'}" from collection`,
      data: {
        ...collection.toObject(),
        stats,
      },
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Reorder movies in collection (Drag and Drop sequence)
// @route   PATCH /api/collections/:id/movies/reorder
// @access  Private
const reorderMovies = async (req, res, next) => {
  try {
    const { id } = req.params;
    const { orderedTmdbIds } = req.body; // Array of tmdbId numbers in new desired sequence

    if (!Array.isArray(orderedTmdbIds)) {
      return res.status(400).json({ success: false, message: 'orderedTmdbIds array is required' });
    }

    const collection = await Collection.findOne({ _id: id, userId: req.user._id });
    if (!collection) {
      return res.status(404).json({ success: false, message: 'Collection not found or unauthorized' });
    }

    const idToOrderMap = new Map();
    orderedTmdbIds.forEach((tmdbId, index) => {
      idToOrderMap.set(Number(tmdbId), index);
    });

    collection.movies.forEach((movie) => {
      if (idToOrderMap.has(movie.tmdbId)) {
        movie.order = idToOrderMap.get(movie.tmdbId);
      }
    });

    collection.movies.sort((a, b) => a.order - b.order);
    await collection.save();
    const stats = computeCollectionStats(collection);

    res.status(200).json({
      success: true,
      message: 'Collection sequence updated successfully',
      data: {
        ...collection.toObject(),
        stats,
      },
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Update movie viewing status within collection & synchronize with global Watchlist
// @route   PATCH /api/collections/:id/movies/:tmdbId/status
// @access  Private
const updateMovieStatusInCollection = async (req, res, next) => {
  try {
    const { id, tmdbId } = req.params;
    const { status } = req.body;
    const numericTmdbId = Number(tmdbId);

    const validStatuses = ['Planned to Watch', 'Currently Watching', 'Watched'];
    if (!validStatuses.includes(status)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid status. Must be Planned to Watch, Currently Watching, or Watched',
      });
    }

    const collection = await Collection.findOne({ _id: id, userId: req.user._id });
    if (!collection) {
      return res.status(404).json({ success: false, message: 'Collection not found or unauthorized' });
    }

    const targetMovie = collection.movies.find((m) => m.tmdbId === numericTmdbId);
    if (!targetMovie) {
      return res.status(404).json({ success: false, message: 'Movie not found in this collection' });
    }

    targetMovie.status = status;
    await collection.save();

    // 1. Synchronize across all other collections owned by this user
    await Collection.updateMany(
      { userId: req.user._id, 'movies.tmdbId': numericTmdbId },
      { $set: { 'movies.$.status': status } }
    );

    // 2. Synchronize with global Watchlist (upsert if marking as Watched)
    const existingWatchlist = await Watchlist.findOne({ userId: req.user._id, tmdbId: numericTmdbId });
    if (existingWatchlist) {
      existingWatchlist.status = status;
      await existingWatchlist.save();
    } else if (status === 'Watched' || status === 'Currently Watching') {
      await Watchlist.create({
        userId: req.user._id,
        tmdbId: numericTmdbId,
        title: targetMovie.title,
        posterPath: targetMovie.posterPath,
        backdropPath: targetMovie.backdropPath,
        releaseDate: targetMovie.releaseDate,
        voteAverage: targetMovie.voteAverage,
        genres: targetMovie.genres,
        status,
      });
    }

    collection.movies.sort((a, b) => a.order - b.order);
    const stats = computeCollectionStats(collection);

    res.status(200).json({
      success: true,
      message: `Updated "${targetMovie.title}" to ${status} (synchronized across watchlist and collections)`,
      data: {
        ...collection.toObject(),
        stats,
      },
    });
  } catch (error) {
    next(error);
  }
};

module.exports = {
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
  computeCollectionStats,
};
