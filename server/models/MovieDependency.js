const mongoose = require('mongoose');

const prerequisiteItemSchema = new mongoose.Schema(
  {
    tmdbId: {
      type: Number,
      required: true,
    },
    title: {
      type: String,
      required: true,
    },
    year: {
      type: String,
      default: '',
    },
    posterPath: {
      type: String,
      default: '',
    },
    backdropPath: {
      type: String,
      default: '',
    },
    runtime: {
      type: Number,
      default: 0,
    },
    releaseDate: {
      type: String,
      default: '',
    },
    type: {
      type: String,
      enum: ['essential', 'recommended', 'optional'],
      required: true,
    },
    relationshipLabel: {
      type: String,
      default: 'Recommended viewing',
    },
    note: {
      type: String,
      required: true,
    },
    order: {
      type: Number,
      default: 0,
    },
  },
  { _id: true }
);

const movieDependencySchema = new mongoose.Schema(
  {
    tmdbId: {
      type: Number,
      required: true,
      unique: true,
      index: true,
    },
    title: {
      type: String,
      required: true,
      trim: true,
    },
    tagline: {
      type: String,
      default: 'Get familiar with the story before watching this movie.',
    },
    franchise: {
      type: String,
      default: '',
    },
    prerequisites: {
      type: [prerequisiteItemSchema],
      default: [],
    },
  },
  {
    timestamps: true,
  }
);

module.exports = mongoose.model('MovieDependency', movieDependencySchema);
