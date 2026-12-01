const mongoose = require('mongoose');
const Watchlist = require('../models/Watchlist');
const Collection = require('../models/Collection');
const User = require('../models/User');
const tmdbService = require('../services/tmdbService');
const { isMovieUnreleased, formatToDDMMYYYY, parseDateToYMD } = require('../utils/releaseDateUtils');

const TMDB_GENRES = {
  28: 'Action',
  12: 'Adventure',
  16: 'Animation',
  35: 'Comedy',
  80: 'Crime',
  99: 'Documentary',
  18: 'Drama',
  10751: 'Family',
  14: 'Fantasy',
  36: 'History',
  27: 'Horror',
  10402: 'Music',
  9648: 'Mystery',
  10749: 'Romance',
  878: 'Sci-Fi',
  10770: 'TV Movie',
  53: 'Thriller',
  10752: 'War',
  37: 'Western',
};

// Helper: Sanitize numeric genre IDs into readable genre names
const sanitizeGenres = (genres) => {
  if (!Array.isArray(genres)) return [];
  return genres.map((g) => {
    if (typeof g === 'number' || (!isNaN(Number(g)) && TMDB_GENRES[Number(g)])) {
      return TMDB_GENRES[Number(g)] || String(g);
    }
    return String(g);
  });
};

// @desc    Get all watchlist items for logged-in user
// @route   GET /api/watchlist
// @access  Private
const getWatchlist = async (req, res, next) => {
  try {
    const query = { userId: req.user._id };

    // Optional status filter (?status=Watched, ?status=Planned to Watch, etc.)
    if (req.query.status) {
      query.status = req.query.status;
    }

    const items = await Watchlist.find(query).sort({ createdAt: -1 });
    const hydrated = await tmdbService.hydrateMoviesWithTMDB(items);

    res.status(200).json({
      success: true,
      count: hydrated.length,
      data: hydrated,
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Add a movie to user watchlist (or update status if already present)
// @route   POST /api/watchlist
// @access  Private
const addToWatchlist = async (req, res, next) => {
  try {
    const rawId = req.body.tmdbId || req.body.movieId;
    const tmdbId = Number(rawId);

    const {
      title,
      releaseDate,
      voteAverage,
      genres,
      status,
      certification,
      adult,
      reminderDate,
      reminderTime,
      notes,
    } = req.body;

    if (!tmdbId || !title) {
      return res.status(400).json({
        success: false,
        message: 'Movie ID and title are required.',
      });
    }

    // Age restriction enforcement: Underage users (< 18) cannot add adult / 18+ content
    const parsedAge = Number(req.user.age);
    if (!Number.isNaN(parsedAge) && parsedAge > 0 && parsedAge < 18) {
      let isRestricted = false;
      let certName = certification || '';

      if (adult === true) {
        isRestricted = true;
      }

      const adultCerts = ['R', 'NC-17', '18', '18+', 'A', 'TV-MA', 'X', 'R18'];
      if (certName && adultCerts.includes(certName.toUpperCase())) {
        isRestricted = true;
      }

      if (!isRestricted) {
        try {
          const tmdbService = require('../services/tmdbService');
          const details = await tmdbService.getMovieDetails(tmdbId);
          if (details) {
            if (details.adult) {
              isRestricted = true;
              certName = '18+';
            } else if (details.certification && adultCerts.includes(details.certification.toUpperCase())) {
              isRestricted = true;
              certName = details.certification;
            }
          }
        } catch (e) {
          // ignore lookup failure
        }
      }

      if (isRestricted) {
        return res.status(403).json({
          success: false,
          message: `Content Restricted: This movie is rated ${certName || '18+'} (Adults Only). Underage users (${parsedAge} y/o) cannot add adult content to their watchlist.`,
        });
      }
    }

    // Unreleased movie rule: Movies that have not yet been released can only be added to watchlist
    // on or after their official release date.
    if (!reminderDate && isMovieUnreleased(releaseDate, title)) {
      const formattedRelease = formatToDDMMYYYY(releaseDate, title);
      return res.status(400).json({
        success: false,
        message: `"${title}" has not been released yet (Release date: ${formattedRelease}). Movies can only be added to your watchlist on or after their official release date. Please schedule a premiere reminder instead!`,
      });
    }

    // Unreleased movie reminder rule: Reminders cannot be set before the official theatrical release date
    if (reminderDate && isMovieUnreleased(releaseDate, title)) {
      const releaseYMD = parseDateToYMD(releaseDate, title);
      const cleanReminder = String(reminderDate).split('T')[0];
      if (releaseYMD && cleanReminder < releaseYMD) {
        const formattedRelease = formatToDDMMYYYY(releaseDate, title);
        return res.status(400).json({
          success: false,
          message: `Reminders for "${title}" cannot be scheduled before the official theatrical release date (${formattedRelease}). Please choose a date on or after the premiere.`,
        });
      }
    }

    // Check if already in watchlist
    const existing = await Watchlist.findOne({
      userId: req.user._id,
      tmdbId,
    });

    if (existing) {
      // Update status if provided (e.g. from CinePath or Movie Detail)
      if (status) {
        existing.status = status;
      }

      // If user is adding/updating a reminder on a movie already in their watchlist
      if (reminderDate !== undefined && reminderDate !== '') {
        const targetRelease = existing.releaseDate || releaseDate;
        const targetTitle = existing.title || title;
        if (isMovieUnreleased(targetRelease, targetTitle)) {
          const releaseYMD = parseDateToYMD(targetRelease, targetTitle);
          const cleanReminder = String(reminderDate).split('T')[0];
          if (releaseYMD && cleanReminder < releaseYMD) {
            const formattedRelease = formatToDDMMYYYY(targetRelease, targetTitle);
            return res.status(400).json({
              success: false,
              message: `Reminders for "${targetTitle}" cannot be scheduled before the official theatrical release date (${formattedRelease}). Please choose a date on or after the premiere.`,
            });
          }
        }
        existing.reminderDate = reminderDate;
        existing.reminderTime = reminderTime || '20:00';
        existing.reminderStatus = 'pending';
      }
      if (notes !== undefined) existing.notes = notes;
      await existing.save();

      // Trigger bi-directional sync to user collections
      try {
        await Collection.updateMany(
          { userId: req.user._id, 'movies.tmdbId': existing.tmdbId },
          { $set: { 'movies.$.status': existing.status } }
        );
      } catch (syncErr) {
        console.warn('[Sync Watchlist -> Collections]', syncErr.message);
      }

      const [hydratedExisting] = await tmdbService.hydrateMoviesWithTMDB([existing]);

      return res.status(200).json({
        success: true,
        message: `Watchlist updated: "${existing.title}" is now marked as ${existing.status}.`,
        data: hydratedExisting,
      });
    }

    // Determine initial reminder status if reminderDate is provided
    const reminderStatus = reminderDate ? 'pending' : 'none';

    const watchlistItem = await Watchlist.create({
      userId: req.user._id,
      tmdbId,
      title,
      releaseDate: releaseDate || '',
      voteAverage: voteAverage || 0,
      genres: sanitizeGenres(genres),
      status: status || 'Planned to Watch',
      certification: certification || '',
      adult: adult === true,
      reminderDate: reminderDate || '',
      reminderTime: reminderTime || '',
      reminderStatus,
      notes: notes || '',
    });

    // Also sync to existing user collections if present
    try {
      await Collection.updateMany(
        { userId: req.user._id, 'movies.tmdbId': watchlistItem.tmdbId },
        { $set: { 'movies.$.status': watchlistItem.status } }
      );
    } catch (syncErr) {
      console.warn('[Sync Watchlist -> Collections]', syncErr.message);
    }

    const [hydratedCreated] = await tmdbService.hydrateMoviesWithTMDB([watchlistItem]);

    res.status(201).json({
      success: true,
      message: 'Movie added to your watchlist!',
      data: hydratedCreated,
    });
  } catch (error) {
    if (error.code === 11000) {
      return res.status(400).json({
        success: false,
        message: 'This movie is already in your watchlist!',
      });
    }
    next(error);
  }
};

// @desc    Update a watchlist item (status, rating, reminder, notes)
// @route   PATCH /api/watchlist/:id
// @access  Private
const updateWatchlistItem = async (req, res, next) => {
  try {
    const { id } = req.params;

    // Verify ownership: User must only modify their own items
    const item = await Watchlist.findOne({ _id: id, userId: req.user._id });

    if (!item) {
      return res.status(404).json({
        success: false,
        message: 'Watchlist item not found or you are not authorized to edit it.',
      });
    }

    const {
      status,
      userRating,
      reminderDate,
      reminderTime,
      reminderStatus,
      notes,
    } = req.body;

    // Unreleased movie rule: Cannot mark an unreleased movie as Watched or Currently Watching
    if (status && (status === 'Watched' || status === 'Currently Watching') && isMovieUnreleased(item.releaseDate, item.title)) {
      const formattedRelease = formatToDDMMYYYY(item.releaseDate, item.title);
      return res.status(400).json({
        success: false,
        message: `Cannot mark "${item.title}" as ${status} because it has not been released yet (Release date: ${formattedRelease}).`,
      });
    }

    // Unreleased movie reminder rule: Cannot schedule a reminder before official theatrical release date
    if (reminderDate && isMovieUnreleased(item.releaseDate, item.title)) {
      const releaseYMD = parseDateToYMD(item.releaseDate, item.title);
      const cleanReminder = String(reminderDate).split('T')[0];
      if (releaseYMD && cleanReminder < releaseYMD) {
        const formattedRelease = formatToDDMMYYYY(item.releaseDate, item.title);
        return res.status(400).json({
          success: false,
          message: `Reminders for "${item.title}" cannot be scheduled before the official theatrical release date (${formattedRelease}). Please choose a date on or after the premiere.`,
        });
      }
    }

    if (status !== undefined) item.status = status;
    if (userRating !== undefined) item.userRating = userRating;
    if (reminderDate !== undefined) item.reminderDate = reminderDate;
    if (reminderTime !== undefined) item.reminderTime = reminderTime;
    if (reminderStatus !== undefined) item.reminderStatus = reminderStatus;
    if (notes !== undefined) item.notes = notes;

    // Auto-update reminder status if date was just added
    if (reminderDate && !reminderStatus) {
      item.reminderStatus = 'pending';
    }

    await item.save();

    // Bi-directionally synchronize viewing status across all user collections containing this movie
    if (status !== undefined) {
      try {
        await Collection.updateMany(
          { userId: req.user._id, 'movies.tmdbId': item.tmdbId },
          { $set: { 'movies.$.status': status } }
        );
      } catch (syncErr) {
        console.warn('[Sync Watchlist -> Collections] Error:', syncErr.message);
      }
    }

    const [hydratedItem] = await tmdbService.hydrateMoviesWithTMDB([item]);

    res.status(200).json({
      success: true,
      message: 'Watchlist updated successfully',
      data: hydratedItem,
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Delete a movie from watchlist
// @route   DELETE /api/watchlist/:id
// @access  Private
const deleteFromWatchlist = async (req, res, next) => {
  try {
    const { id } = req.params;

    const item = await Watchlist.findOneAndDelete({
      _id: id,
      userId: req.user._id,
    });

    if (!item) {
      return res.status(404).json({
        success: false,
        message: 'Watchlist item not found or not authorized.',
      });
    }

    res.status(200).json({
      success: true,
      message: 'Movie removed from your watchlist.',
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Delete a movie from watchlist by TMDB ID
// @route   DELETE /api/watchlist/movie/:tmdbId
// @access  Private
const deleteByTmdbId = async (req, res, next) => {
  try {
    const { tmdbId } = req.params;

    const item = await Watchlist.findOneAndDelete({
      tmdbId: parseInt(tmdbId, 10),
      userId: req.user._id,
    });

    if (!item) {
      return res.status(404).json({
        success: false,
        message: 'Movie not found in your watchlist.',
      });
    }

    res.status(200).json({
      success: true,
      message: 'The Movie has been removed from watchlist',
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Get user reminders (upcoming & pending)
// @route   GET /api/watchlist/reminders
// @access  Private
const getReminders = async (req, res, next) => {
  try {
    const reminders = await Watchlist.find({
      userId: req.user._id,
      reminderDate: { $ne: '' },
    }).sort({ reminderDate: 1, reminderTime: 1 });

    const hydratedReminders = await tmdbService.hydrateMoviesWithTMDB(reminders);

    res.status(200).json({
      success: true,
      count: hydratedReminders.length,
      data: hydratedReminders,
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Get summary statistics for User Dashboard
// @route   GET /api/watchlist/stats
// @access  Private
const getDashboardStats = async (req, res, next) => {
  try {
    const userId = req.user._id;

    const totalSaved = await Watchlist.countDocuments({ userId });
    const watched = await Watchlist.countDocuments({ userId, status: 'Watched' });
    const planned = await Watchlist.countDocuments({ userId, status: 'Planned to Watch' });
    const currentlyWatching = await Watchlist.countDocuments({ userId, status: 'Currently Watching' });
    const pendingReminders = await Watchlist.countDocuments({
      userId,
      reminderStatus: 'pending',
      reminderDate: { $ne: '' },
    });

    const [recentAddedRaw, upcomingRemindersRaw] = await Promise.all([
      Watchlist.find({ userId }).sort({ createdAt: -1 }).limit(4),
      Watchlist.find({
        userId,
        reminderStatus: 'pending',
        reminderDate: { $ne: '' },
      })
        .sort({ reminderDate: 1, reminderTime: 1 })
        .limit(3),
    ]);

    const [recentAdded, upcomingReminders] = await Promise.all([
      tmdbService.hydrateMoviesWithTMDB(recentAddedRaw),
      tmdbService.hydrateMoviesWithTMDB(upcomingRemindersRaw),
    ]);

    res.status(200).json({
      success: true,
      data: {
        totalSaved,
        watched,
        planned,
        currentlyWatching,
        pendingReminders,
        recentAdded,
        upcomingReminders,
      },
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Get public shared watchlist for a user
// @route   GET /api/watchlist/shared/:userId
// @access  Public
const getSharedWatchlist = async (req, res, next) => {
  try {
    const { userId } = req.params;

    if (!mongoose.Types.ObjectId.isValid(userId)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid user identifier.',
      });
    }

    const targetUser = await User.findById(userId).select('name avatar createdAt');
    if (!targetUser) {
      return res.status(404).json({
        success: false,
        message: 'Watchlist not found or user account no longer exists.',
      });
    }

    const items = await Watchlist.find({ userId }).sort({ createdAt: -1 });
    const hydratedItems = await tmdbService.hydrateMoviesWithTMDB(items);

    res.status(200).json({
      success: true,
      user: {
        id: targetUser._id,
        name: targetUser.name,
        avatar: targetUser.avatar || '',
        memberSince: targetUser.createdAt,
      },
      count: hydratedItems.length,
      data: hydratedItems,
    });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  getWatchlist,
  getSharedWatchlist,
  addToWatchlist,
  updateWatchlistItem,
  deleteFromWatchlist,
  deleteByTmdbId,
  getReminders,
  getDashboardStats,
};
