const mongoose = require('mongoose');

const collectionMovieSchema = new mongoose.Schema(
  {
    tmdbId: {
      type: Number,
      required: [true, 'TMDB Movie ID is required'],
    },
    title: {
      type: String,
      required: [true, 'Movie title is required'],
      trim: true,
    },
    posterPath: {
      type: String,
      default: '',
    },
    backdropPath: {
      type: String,
      default: '',
    },
    releaseDate: {
      type: String,
      default: '',
    },
    runtime: {
      type: Number,
      default: 0,
    },
    voteAverage: {
      type: Number,
      default: 0,
    },
    genres: {
      type: [String],
      default: [],
    },
    order: {
      type: Number,
      required: true,
      default: 0,
    },
    status: {
      type: String,
      enum: ['Planned to Watch', 'Currently Watching', 'Watched'],
      default: 'Planned to Watch',
    },
    prerequisiteType: {
      type: String,
      enum: ['target', 'essential', 'recommended', 'optional', 'none'],
      default: 'none',
    },
    addedAt: {
      type: Date,
      default: Date.now,
    },
  },
  { _id: true }
);

const collectionSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    title: {
      type: String,
      required: [true, 'Collection title is required'],
      trim: true,
      maxlength: [100, 'Title cannot exceed 100 characters'],
    },
    description: {
      type: String,
      default: '',
      maxlength: [600, 'Description cannot exceed 600 characters'],
    },
    coverImage: {
      type: String,
      default: '',
    },
    isPublic: {
      type: Boolean,
      default: false,
      index: true,
    },
    shareCode: {
      type: String,
      unique: true,
      sparse: true,
    },
    isJourney: {
      type: Boolean,
      default: false,
    },
    targetMovieId: {
      type: Number,
      default: null,
    },
    movies: {
      type: [collectionMovieSchema],
      default: [],
    },
  },
  {
    timestamps: true,
  }
);

// Indexes for fast lookup
collectionSchema.index({ userId: 1, createdAt: -1 });

module.exports = mongoose.model('Collection', collectionSchema);
